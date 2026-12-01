import type { DefaultSession } from "next-auth";
import type { PlatformRole } from "@/shared/types/tenant";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      platformRole: PlatformRole | null;
      sessionVersion?: number;
    } & DefaultSession["user"];
  }

  interface User {
    platformRole: PlatformRole | null;
    sessionVersion: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    platformRole?: PlatformRole | null;
    sessionVersion?: number;
  }
}
