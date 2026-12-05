export const businessTimeZone = "Europe/Dublin";

export function businessToday(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: businessTimeZone });
}
