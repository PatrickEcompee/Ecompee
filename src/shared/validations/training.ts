import { z } from "zod";
import { otherTrainingCourse, trainingCourses } from "@/shared/constants/training-courses";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const text = (max: number) => z.string().trim().max(max);

export const trainingEnquiryInputSchema = z
  .object({
    course: z.enum(trainingCourses, { message: "Choose a course." }),
    otherCourse: text(120).optional().default(""),
    company: text(160).min(1, "Enter the company name."),
    contactName: text(120).min(1, "Enter a contact name."),
    email: z.email("Enter a valid email address.").trim().toLowerCase().max(254),
    phone: text(40)
      .refine((value) => !value || /^[+()\d\s-]{6,40}$/.test(value), "Enter a valid phone number.")
      .optional()
      .default(""),
    location: text(200).min(1, "Enter the site or training location."),
    traineeCount: z.coerce
      .number({ message: "Enter the number of trainees." })
      .int("Enter a whole number of trainees.")
      .min(1, "Enter at least 1 trainee.")
      .max(500, "Enter 500 trainees or fewer."),
    consent: z.literal(true, { message: "Tick the consent box to send this enquiry." }),
    subcontractorId: objectId.optional(),
    workerId: objectId.optional(),
  })
  .superRefine((input, context) => {
    if (input.course === otherTrainingCourse && !input.otherCourse)
      context.addIssue({
        code: "custom",
        path: ["otherCourse"],
        message: "Enter the course name.",
      });
    if (input.workerId && !input.subcontractorId)
      context.addIssue({
        code: "custom",
        path: ["subcontractorId"],
        message: "Choose the worker's subcontractor.",
      });
  });

export type TrainingEnquiryInput = z.infer<typeof trainingEnquiryInputSchema>;
