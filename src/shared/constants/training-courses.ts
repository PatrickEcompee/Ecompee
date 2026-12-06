export const otherTrainingCourse = "Other";

export const trainingCourses = [
  "Safe Pass",
  "Manual Handling",
  "Working at Height",
  "Asbestos Awareness",
  "First Aid Responder",
  "Fire Safety Awareness",
  "Abrasive Wheels",
  "Mobile Elevating Work Platform (MEWP)",
  "Confined Space Entry",
  "Construction Skills Certification Scheme (CSCS)",
  otherTrainingCourse,
] as const;

export type TrainingCourse = (typeof trainingCourses)[number];
