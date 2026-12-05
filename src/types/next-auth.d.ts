import type { DefaultSession } from "next-auth";
import type { PlatformRole } from "@/shared/types/tenant";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      platformRole: PlatformRole | null;
      sessionVersion?: number;
      mfaEnrollmentRequired: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    platformRole: PlatformRole | null;
    sessionVersion: number;
    mfaEnrollmentRequired: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    platformRole?: PlatformRole | null;
    sessionVersion?: number;
    mfaEnrollmentRequired?: boolean;
  }
}
