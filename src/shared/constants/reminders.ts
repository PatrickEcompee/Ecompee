export const reminderStageOptions = [60, 30, 15, 0] as const;

export type ReminderStage = (typeof reminderStageOptions)[number];

export const defaultReminderStages: ReminderStage[] = [...reminderStageOptions];

export const reminderStageLabels: Record<ReminderStage, string> = {
  60: "60 days before expiry",
  30: "30 days before expiry",
  15: "15 days before expiry",
  0: "On the expiry date",
};
