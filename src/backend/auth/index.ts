import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getServerEnv } from "@/config/env";
import { connectDatabase } from "@/backend/database/mongoose";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { User } from "@/backend/modules/users/models/user";
import { createLoginCompletionService } from "@/backend/auth/pre-auth";
import { preAuthRepository } from "@/backend/auth/pre-auth-repository";
import { preAuthCredentialsSchema } from "@/shared/validations/auth";
import { VERIFICATION_LOGIN_COOKIE } from "@/backend/auth/registration";

const env = getServerEnv();

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        preAuthToken: { label: "Pre-authentication ticket", type: "text" },
        totpCode: { label: "Authenticator code", type: "text" },
        recoveryCode: { label: "Recovery code", type: "text" },
        verification: { label: "Verification", type: "text" },
      },
      async authorize(credentials) {
        try {
          await connectDatabase();
          let user;
          if (credentials?.verification === "1" && env.NODE_ENV !== "production") {
            const token = (await cookies()).get(VERIFICATION_LOGIN_COOKIE)?.value;
            if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
            user = await User.findOneAndUpdate(
              {
                verificationLoginHash: createHash("sha256").update(token).digest("hex"),
                verificationLoginExpiresAt: { $gt: new Date() },
                status: "active",
              },
              { $unset: { verificationLoginHash: 1, verificationLoginExpiresAt: 1 } },
            )
              .select("+mfaSecret.iv +mfaSecret.ciphertext +mfaSecret.authTag +mfaEnabledAt")
              .exec();
            if (user?.mfaEnabledAt && user.mfaSecret?.ciphertext) return null;
          } else {
            const parsed = preAuthCredentialsSchema.safeParse(credentials);
            if (!parsed.success) return null;
            const completion = createLoginCompletionService(preAuthRepository);
            const authenticated = await completion.complete(parsed.data.preAuthToken, {
              totpCode: parsed.data.totpCode,
              recoveryCode: parsed.data.recoveryCode,
            });
            if (!authenticated) return null;
            return {
              ...authenticated,
              platformRole: authenticated.platformRole,
              sessionVersion: authenticated.sessionVersion,
              mfaEnrollmentRequired: authenticated.mfaEnrollmentRequired,
            };
          }

          if (!user || user.status !== "active") return null;

          if (user.platformRole !== "platform_super_admin") {
            const activeMembership = await OrganizationMembership.exists({
              userId: user._id,
              status: "active",
            });
            if (!activeMembership) return null;
          }

          return {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            platformRole: user.platformRole ?? null,
            sessionVersion: user.sessionVersion ?? 0,
            mfaEnrollmentRequired: Boolean(user.mfaEnrollmentRequired),
          };
        } catch {
          throw new Error("Authentication is temporarily unavailable.");
        }
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 60 * 60 * 8, updateAge: 60 * 15 },
  secret: env.AUTH_SECRET,
  useSecureCookies: env.NODE_ENV === "production",
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.platformRole = user.platformRole;
        token.sessionVersion = user.sessionVersion;
        token.mfaEnrollmentRequired = user.mfaEnrollmentRequired;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.platformRole = token.platformRole ?? null;
        session.user.sessionVersion = token.sessionVersion;
        session.user.mfaEnrollmentRequired = Boolean(token.mfaEnrollmentRequired);
      }
      return session;
    },
  },
};
