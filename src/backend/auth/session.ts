import "server-only";

import { getServerSession } from "next-auth";
import { connectDatabase } from "@/backend/database/mongoose";
import { User } from "@/backend/modules/users/models/user";
import { authOptions } from "@/backend/auth";
import { canAccessMfaEnrollmentSession } from "@/backend/auth/pre-auth";

export async function getCurrentSession() {
  return getServerSession(authOptions);
}

export async function requireSession(options: { allowMfaSetup?: boolean } = {}) {
  const session = await getCurrentSession();
  if (!session?.user?.id) return { authenticated: false as const, session: null };

  await connectDatabase();
  const user = await User.findOne({ _id: session.user.id, status: "active" })
    .select("_id name email platformRole sessionVersion mfaEnrollmentRequired")
    .lean()
    .exec();
  if (!user || session.user.sessionVersion !== (user.sessionVersion ?? 0)) {
    return { authenticated: false as const, session: null };
  }
  if (!canAccessMfaEnrollmentSession(Boolean(user.mfaEnrollmentRequired), options.allowMfaSetup)) {
    return { authenticated: false as const, session: null };
  }

  return {
    authenticated: true as const,
    session,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      platformRole: user.platformRole ?? null,
      mfaEnrollmentRequired: Boolean(user.mfaEnrollmentRequired),
    },
  };
}
