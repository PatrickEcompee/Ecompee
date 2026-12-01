type LogLevel = "info" | "error";

export function log(
  level: LogLevel,
  event: string,
  details: Record<string, string | number | boolean> = {},
): void {
  const entry = { timestamp: new Date().toISOString(), level, event, ...details };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else console.info(line);
}
