import { apiRequest } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type { ProfileUpdate } from "@/shared/validations/profile";

export type UserProfile = ProfileUpdate & { email: string };

export async function getMyProfile(): Promise<UserProfile> {
  return apiRequest<UserProfile>(apiRoutes.user.me);
}

export async function updateMyProfile(input: ProfileUpdate): Promise<UserProfile> {
  return apiRequest<UserProfile>(apiRoutes.user.me, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function changeMyPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(apiRoutes.user.password, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
