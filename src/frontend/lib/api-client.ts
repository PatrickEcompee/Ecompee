type ApiEnvelope<T> = { success: true; data: T } | { success: false; error?: { message?: string } };

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await apiFetch(path, { ...init, headers });
  const envelope = await readEnvelope<T>(response);
  if (!response.ok || !envelope?.success) {
    throw new ApiClientError(
      envelope && !envelope.success
        ? (envelope.error?.message ?? "The request could not be completed.")
        : "The server returned an invalid response.",
      response.status,
    );
  }
  return envelope.data;
}

export async function apiDownload(path: string): Promise<Blob> {
  const response = await apiFetch(path);
  if (!response.ok) {
    const envelope = await readEnvelope<never>(response);
    throw new ApiClientError(
      envelope && !envelope.success
        ? (envelope.error?.message ?? "The download could not be completed.")
        : "The download could not be completed.",
      response.status,
    );
  }
  return response.blob();
}

async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T> | null> {
  if (!response.headers.get("content-type")?.includes("application/json")) return null;
  try {
    return (await response.json()) as ApiEnvelope<T>;
  } catch {
    return null;
  }
}

export const jsonBody = (value: unknown) => JSON.stringify(value);

export function apiFetch(path: string, init?: RequestInit) {
  return fetch(path, init);
}
