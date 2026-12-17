import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hashPassword, MAX_PASSWORD_BYTES, verifyPassword } from '@/lib/password';

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES),
  confirmNewPassword: z.string().min(1),
});

const passwordChangeCooldownMs = 60_000;

function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');

  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function getSessionUserId(session: Awaited<ReturnType<typeof getServerSession>>) {
  return (session as { user?: { id?: string } } | null)?.user?.id;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonError('Request origin could not be verified.', 403);
  }

  const session = await getServerSession(authOptions);
  const userId = getSessionUserId(session);

  if (!userId) {
    return jsonError('Unauthorized.', 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = passwordChangeSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError('Provide your current password and a valid new password.', 400);
  }

  const { currentPassword, newPassword, confirmNewPassword } = parsed.data;

  if (newPassword !== confirmNewPassword) {
    return jsonError('New password and confirmation do not match.', 400);
  }

  if (currentPassword === newPassword) {
    return jsonError('Choose a new password different from your current password.', 400);
  }

  const now = new Date();
  const rateLimit = await prisma.user.updateMany({
    where: {
      id: userId,
      OR: [
        { passwordChangeNextAllowedAt: null },
        { passwordChangeNextAllowedAt: { lte: now } },
      ],
    },
    data: {
      passwordChangeNextAllowedAt: new Date(now.getTime() + passwordChangeCooldownMs),
    },
  });

  if (rateLimit.count === 0) {
    return jsonError('Please wait before trying to change your password again.', 429);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });

  if (!user?.passwordHash) {
    return jsonError('Password change is unavailable for this account.', 400);
  }

  const currentPasswordIsValid = await verifyPassword(currentPassword, user.passwordHash);

  if (!currentPasswordIsValid) {
    return jsonError('Current password is incorrect.', 400);
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash,
      sessionVersion: { increment: 1 },
      passwordChangeNextAllowedAt: null,
    },
    select: { id: true },
  });

  return NextResponse.json({ success: true });
}
