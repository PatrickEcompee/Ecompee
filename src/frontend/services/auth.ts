import { apiFetch } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export async function postAuth<T>(action: string, body?: unknown) {
  const response = await apiFetch(apiRoutes.auth.authAction(action), {
    method: "POST",
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  return {
    ok: response.ok,
    status: response.status,
    payload: (await response.json().catch(() => null)) as T | null,
  };
}
