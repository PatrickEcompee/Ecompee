export function GET(): Response {
  return Response.json({ status: "ok", service: "ecompee", timestamp: new Date().toISOString() });
}
