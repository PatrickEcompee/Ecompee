import { z } from "zod";

export const industryOptions = [
  { value: "construction", label: "Construction", custom: false, status: "active" },
  { value: "manufacturing", label: "Manufacturing", custom: false, status: "active" },
  { value: "healthcare", label: "Healthcare", custom: false, status: "active" },
] as const;

export const industrySchema = z.string().trim().min(1).max(80);
export const builtInIndustrySchema = z.enum(["construction", "manufacturing", "healthcare"]);

export type Industry = z.infer<typeof industrySchema>;
export type BuiltInIndustry = z.infer<typeof builtInIndustrySchema>;
export type IndustryOption = {
  value: Industry;
  label: string;
  id?: string;
  custom?: boolean;
  status?: "active" | "archived";
};
