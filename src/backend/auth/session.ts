import "server-only";

import { getServerSession } from "next-auth";
import { connectDatabase } from "@/backend/database/mongoose";
import { User } from "@/backend/modules/users/models/user";
import { authOptions } from "@/backend/auth";

export async function getCurrentSession() {
  return getServerSession(authOptions);
}

export async function requireSession() {
  const session = await getCurrentSession();
  if (!session?.user?.id) return { authenticated: false as const, session: null };

  await connectDatabase();
  const user = await User.findOne({ _id: session.user.id, status: "active" })
    .select("_id platformRole sessionVersion")
    .lean()
    .exec();
  if (!user || session.user.sessionVersion !== (user.sessionVersion ?? 0)) {
    return { authenticated: false as const, session: null };
  }

  return {
    authenticated: true as const,
    session,
    user: { id: user._id.toString(), platformRole: user.platformRole ?? null },
  };
}
