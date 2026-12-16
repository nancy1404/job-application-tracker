import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { updateApplicationSchema } from '@/lib/validations';

type RouteContext = {
  params: {
    id: string;
  };
};

function jsonError(message: string, status: number, details?: unknown) {
  return NextResponse.json(details ? { error: message, details } : { error: message }, { status });
}

function parseDate(value: Date | string | undefined) {
  if (!value) {
    return undefined;
  }

  return value instanceof Date ? value : new Date(value);
}

function hasOwnProperty(object: unknown, key: string) {
  return Boolean(object && typeof object === 'object' && Object.prototype.hasOwnProperty.call(object, key));
}

function getSessionUserId(session: Awaited<ReturnType<typeof getServerSession>>) {
  return (session as { user?: { id?: string } } | null)?.user?.id;
}

async function validateResumeOwnership(resumeId: string, userId: string) {
  const resume = await prisma.resume.findFirst({
    where: {
      id: resumeId,
      userId,
    },
  });

  return resume;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await getServerSession(authOptions);
  const userId = getSessionUserId(session);

  if (!userId) {
    return jsonError('Unauthorized', 401);
  }

  const application = await prisma.jobApplication.findFirst({
    where: {
      id: params.id,
      userId,
    },
    include: {
      company: true,
      usedResume: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  });

  if (!application) {
    return jsonError('Application not found', 404);
  }

  return NextResponse.json({ application });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await getServerSession(authOptions);
  const userId = getSessionUserId(session);

  if (!userId) {
    return jsonError('Unauthorized', 401);
  }

  const body = await request.json().catch(() => null);
  const payload = body && typeof body === 'object' ? { ...(body as Record<string, unknown>) } : body;

  if (hasOwnProperty(payload, 'usedResumeId') && (payload as Record<string, unknown>).usedResumeId === null) {
    (payload as Record<string, unknown>).usedResumeId = '';
  }

  const parsed = updateApplicationSchema.safeParse(payload);

  if (!parsed.success) {
    return jsonError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  const existingApplication = await prisma.jobApplication.findFirst({
    where: {
      id: params.id,
      userId,
    },
  });

  if (!existingApplication) {
    return jsonError('Application not found', 404);
  }

  const data = parsed.data;
  const companyId = data.companyId ?? existingApplication.companyId;
  const usedResumeId = data.usedResumeId;
  const appliedDateValue = data.appliedDate;
  const outcomeDateValue = data.outcomeDate;
  const applicationDeadlineValue = data.applicationDeadline;
  const expectedStartDateValue = data.expectedStartDate;
  const compensationMin = data.compensationMin === undefined ? existingApplication.compensationMin : data.compensationMin;
  const compensationMax = data.compensationMax === undefined ? existingApplication.compensationMax : data.compensationMax;
  const opportunityType = data.opportunityType ?? existingApplication.opportunityType;
  const outreachStage = data.outreachStage === undefined ? existingApplication.outreachStage : data.outreachStage;

  if (outreachStage != null && opportunityType !== 'GRADUATE_PROFESSOR_OUTREACH') {
    return jsonError('Outreach stage is only available for graduate professor outreach opportunities.', 400);
  }

  if (
    compensationMin !== null &&
    compensationMax !== null &&
    Number(compensationMin) > Number(compensationMax)
  ) {
    return jsonError('Maximum compensation must be greater than or equal to minimum compensation.', 400);
  }

  if (companyId) {
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId,
      },
    });

    if (!company) {
      return jsonError('Company not found', 404);
    }
  }

  if (hasOwnProperty(payload, 'usedResumeId') && typeof usedResumeId === 'string') {
    const resume = await validateResumeOwnership(usedResumeId, userId);

    if (!resume) {
      return jsonError('Resume not found', 404);
    }
  }

  const application = await prisma.jobApplication.update({
    where: {
      id: params.id,
    },
    data: {
      title: data.title,
      companyId: data.companyId === undefined ? undefined : data.companyId ?? null,
      usedResumeId: !hasOwnProperty(payload, 'usedResumeId') ? undefined : data.usedResumeId ?? null,
      jobUrl: data.jobUrl === undefined ? undefined : data.jobUrl ?? null,
      description: data.description === undefined ? undefined : data.description ?? null,
      status: data.status,
      opportunityType: data.opportunityType,
      contactName: data.contactName === undefined ? undefined : data.contactName ?? null,
      contactEmail: data.contactEmail === undefined ? undefined : data.contactEmail ?? null,
      outcome: data.outcome,
      outcomeDate:
        outcomeDateValue === undefined
          ? undefined
          : outcomeDateValue === null
            ? null
            : outcomeDateValue instanceof Date || typeof outcomeDateValue === 'string'
              ? parseDate(outcomeDateValue)
              : undefined,
      outcomeNotes: data.outcomeNotes === undefined ? undefined : data.outcomeNotes ?? null,
      appliedDate:
        appliedDateValue === undefined
          ? undefined
          : appliedDateValue === null
            ? null
            : appliedDateValue instanceof Date || typeof appliedDateValue === 'string'
              ? parseDate(appliedDateValue)
              : undefined,
      employmentArrangement: data.employmentArrangement,
      compensationStatus: data.compensationStatus,
      compensationMin: data.compensationMin,
      compensationMax: data.compensationMax,
      compensationCurrency: data.compensationCurrency,
      compensationPeriod: data.compensationPeriod,
      applicationDeadline:
        applicationDeadlineValue === undefined
          ? undefined
          : applicationDeadlineValue === null
            ? null
            : parseDate(applicationDeadlineValue),
      expectedStartDate:
        expectedStartDateValue === undefined
          ? undefined
          : expectedStartDateValue === null
            ? null
            : parseDate(expectedStartDateValue),
      degreeType: data.degreeType,
      entryTerm: data.entryTerm,
      entryYear: data.entryYear,
      outreachStage: data.outreachStage,
      notes: data.notes === undefined ? undefined : data.notes ?? null,
    },
    include: {
      company: true,
      usedResume: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  });

  return NextResponse.json({ application });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await getServerSession(authOptions);
  const userId = getSessionUserId(session);

  if (!userId) {
    return jsonError('Unauthorized', 401);
  }

  const application = await prisma.jobApplication.findFirst({
    where: {
      id: params.id,
      userId,
    },
  });

  if (!application) {
    return jsonError('Application not found', 404);
  }

  await prisma.jobApplication.delete({
    where: {
      id: params.id,
    },
  });

  return NextResponse.json({ success: true });
}