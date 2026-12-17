import NextAuth, { type NextAuthOptions } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getUserByEmail, prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';

declare module 'next-auth' {
  interface User {
    sessionVersion?: number;
  }
}

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, user }) {
      const userId = user?.id ?? (typeof token.id === 'string' ? token.id : undefined);

      if (!userId || (!user && token.revoked === true)) {
        delete token.id;
        delete token.sub;
        token.revoked = true;
        return token;
      }

      const storedUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { sessionVersion: true },
      });

      if (!storedUser) {
        delete token.id;
        delete token.sub;
        token.revoked = true;
        return token;
      }

      // Tokens predating this claim belong to version zero until a password change increments it.
      const tokenVersion = user?.id
        ? user.sessionVersion
        : typeof token.sessionVersion === 'number'
          ? token.sessionVersion
          : 0;

      if (typeof tokenVersion !== 'number' || tokenVersion !== storedUser.sessionVersion) {
        delete token.id;
        delete token.sub;
        token.revoked = true;
        return token;
      }

      token.id = userId;
      token.sessionVersion = tokenVersion;
      delete token.revoked;
      return token;
    },
    async session({ session, token }) {
      if (token.revoked === true) {
        return { expires: session.expires };
      }

      if (session.user) {
        const typedSession = session as typeof session & { user: { id?: string } };
        typedSession.user.id = token.id as string | undefined;
      }
      return session;
    },
  },
  providers: [
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toString().trim();
        const password = credentials?.password?.toString();

        if (!email || !password) {
          return null;
        }

        const user = await getUserByEmail(email);
        if (!user?.passwordHash) {
          return null;
        }

        const isValidPassword = await verifyPassword(password, user.passwordHash);
        if (!isValidPassword) {
          return null;
        }

        return {
          id: user.id,
          name: user.name ?? user.email,
          email: user.email,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  pages: {
    signIn: '/auth/signin',
  },
};

export default NextAuth(authOptions);
