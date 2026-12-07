import { z } from "zod";
import { billingIntervals, planKeys } from "@/shared/constants/plans";

export const checkoutInputSchema = z.object({
  plan: z.enum(planKeys),
  interval: z.enum(billingIntervals),
});

export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

export const planPricingInputSchema = z.object({
  prices: z
    .array(
      z.object({
        plan: z.enum(planKeys),
        interval: z.enum(billingIntervals),
        amount: z
          .number("Enter a valid price.")
          .min(1, "A price must be at least €1.")
          .max(100000, "A price cannot be more than €100,000.")
          .multipleOf(0.01, "Use no more than two decimal places."),
      }),
    )
    .min(1, "Enter at least one price.")
    .max(planKeys.length * billingIntervals.length)
    .refine(
      (prices) =>
        new Set(prices.map((price) => `${price.plan}:${price.interval}`)).size === prices.length,
      "Each price can only be listed once.",
    ),
});

export type PlanPricingInput = z.infer<typeof planPricingInputSchema>;
