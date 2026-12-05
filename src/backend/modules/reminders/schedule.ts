export const reminderStages = [60, 30, 15, 0] as const;
export type ReminderStage = (typeof reminderStages)[number];

export const reminderPolicy = {
  recipientRoles: ["contractor_admin"] as const,
  expiredCatchUpDays: 7,
  maxAttempts: 3,
  retryDelayMinutes: 60,
  staleSendingMinutes: 15,
};

const dayMs = 24 * 60 * 60 * 1000;

export function dateInTimezone(value: Date, timeZone: string): string {
  return value.toLocaleDateString("en-CA", { timeZone });
}

function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / dayMs;
}

export function addDays(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * dayMs).toISOString().slice(0, 10);
}

export function daysUntil(expiryDate: string, today: string): number {
  return dayNumber(expiryDate) - dayNumber(today);
}

export function dueReminderStage(daysLeft: number): ReminderStage | null {
  if (daysLeft < 0) return daysLeft >= -reminderPolicy.expiredCatchUpDays ? 0 : null;
  const due = reminderStages.filter((stage) => daysLeft <= stage);
  return due.length ? due[due.length - 1] : null;
}

export function reminderWindow(today: string) {
  return {
    from: addDays(today, -reminderPolicy.expiredCatchUpDays),
    to: addDays(today, reminderStages[0]),
  };
}
