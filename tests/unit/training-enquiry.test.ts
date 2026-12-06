import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { trainingEnquiryInputSchema } from "@/shared/validations/training";

const {
  authorizeCurrentTenantAccess,
  requireSession,
  sendTransactionalEmail,
  recordAuditEvent,
  env,
  repository,
} = vi.hoisted(() => ({
  authorizeCurrentTenantAccess: vi.fn(),
  requireSession: vi.fn(),
  sendTransactionalEmail: vi.fn(),
  recordAuditEvent: vi.fn(),
  env: { ALL_ACTION_SAFETY_EMAIL: "enquiries@example.test" as string | undefined },
  repository: {
    findOrganizationName: vi.fn(),
    findActiveSubcontractor: vi.fn(),
    findActiveWorker: vi.fn(),
    createTrainingEnquiry: vi.fn(),
    recordDelivery: vi.fn(),
  },
}));

vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/integrations/email/mailer", () => ({ sendTransactionalEmail }));
vi.mock("@/backend/modules/audit/service", () => ({ recordAuditEvent }));
vi.mock("@/config/env", () => ({ getServerEnv: () => env }));
vi.mock("@/backend/modules/training/repository", () => repository);

import { submitTrainingEnquiry } from "@/backend/modules/training/service";

const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const userId = new Types.ObjectId().toString();
const subcontractorId = new Types.ObjectId();
const workerId = new Types.ObjectId();
const enquiryId = new Types.ObjectId();

const valid = {
  course: "Asbestos Awareness",
  company: "Halton Electrical Ltd",
  contactName: "Marcus Halton",
  email: "Marcus@Example.test",
  phone: "+353 1 234 5678",
  location: "Dublin site",
  traineeCount: "3",
  consent: true,
};

function parse(values: Record<string, unknown>) {
  return trainingEnquiryInputSchema.parse(values);
}

beforeEach(() => {
  vi.clearAllMocks();
  env.ALL_ACTION_SAFETY_EMAIL = "enquiries@example.test";
  authorizeCurrentTenantAccess.mockResolvedValue({
    allowed: true,
    organizationId,
    role: "contractor_admin",
  });
  requireSession.mockResolvedValue({ authenticated: true, user: { id: userId } });
  repository.findOrganizationName.mockResolvedValue({ name: "Greenfield Construction" });
  repository.findActiveSubcontractor.mockResolvedValue({
    _id: subcontractorId,
    name: "Halton Electrical Ltd",
  });
  repository.findActiveWorker.mockResolvedValue({ _id: workerId, name: "Sean Byrne" });
  repository.createTrainingEnquiry.mockResolvedValue({ _id: enquiryId });
  sendTransactionalEmail.mockResolvedValue(undefined);
});

describe("training enquiry validation", () => {
  it("requires explicit consent", () => {
    for (const consent of [false, undefined, "true"]) {
      const result = trainingEnquiryInputSchema.safeParse({ ...valid, consent });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual(["consent"]);
    }
  });

  it("accepts listed courses only and needs a course name for Other", () => {
    expect(trainingEnquiryInputSchema.safeParse({ ...valid, course: "Booking" }).success).toBe(
      false,
    );
    const missing = trainingEnquiryInputSchema.safeParse({ ...valid, course: "Other" });
    expect(missing.error?.issues[0]).toMatchObject({
      path: ["otherCourse"],
      message: "Enter the course name.",
    });
    expect(
      trainingEnquiryInputSchema.safeParse({
        ...valid,
        course: "Other",
        otherCourse: "Scaffolding",
      }).success,
    ).toBe(true);
  });

  it("checks contact details and trainee count", () => {
    const fieldOf = (values: Record<string, unknown>) =>
      trainingEnquiryInputSchema.safeParse({ ...valid, ...values }).error?.issues[0].path[0];
    expect(fieldOf({ email: "not-an-email" })).toBe("email");
    expect(fieldOf({ contactName: "  " })).toBe("contactName");
    expect(fieldOf({ location: "" })).toBe("location");
    expect(fieldOf({ phone: "call me" })).toBe("phone");
    expect(fieldOf({ traineeCount: "0" })).toBe("traineeCount");
    expect(fieldOf({ traineeCount: "2.5" })).toBe("traineeCount");
    expect(fieldOf({ workerId: workerId.toString() })).toBe("subcontractorId");
    expect(parse({ ...valid, phone: "" })).toMatchObject({
      email: "marcus@example.test",
      phone: "",
      traineeCount: 3,
    });
  });
});

describe("submitTrainingEnquiry", () => {
  it("stores the consented enquiry and emails All Action Safety", async () => {
    const now = new Date("2027-03-01T10:00:00Z");
    const result = await submitTrainingEnquiry(
      organizationId,
      parse({
        ...valid,
        subcontractorId: subcontractorId.toString(),
        workerId: workerId.toString(),
      }),
      now,
    );

    expect(result).toEqual({
      allowed: true,
      enquiry: {
        id: enquiryId.toString(),
        course: "Asbestos Awareness",
        company: "Halton Electrical Ltd",
        traineeCount: 3,
      },
    });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(organizationId, "compliance:manage");
    expect(repository.findActiveSubcontractor).toHaveBeenCalledWith(
      organizationId,
      subcontractorId.toString(),
    );
    const stored = repository.createTrainingEnquiry.mock.calls[0][0];
    expect(stored.organizationId.toString()).toBe(organizationId);
    expect(stored).toMatchObject({ consentAt: now, status: "pending", traineeCount: 3 });
    expect(stored.events[0]).toMatchObject({ action: "submitted", at: now });
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(sendTransactionalEmail.mock.calls[0][0]).toMatchObject({
      to: "enquiries@example.test",
      subject: "Training enquiry: Asbestos Awareness for Halton Electrical Ltd",
    });
    expect(sendTransactionalEmail.mock.calls[0][0].text).toContain(
      "Training for: Sean Byrne (Halton Electrical Ltd)",
    );
    expect(repository.recordDelivery.mock.calls[0].slice(0, 3)).toEqual([
      organizationId,
      enquiryId,
      true,
    ]);
    expect(recordAuditEvent).toHaveBeenCalledWith({
      action: "training.enquiry_sent",
      actorType: "user",
      actorUserId: userId,
      organizationId,
      targetType: "training_enquiry",
      targetId: enquiryId,
    });
  });

  it("puts every consented field in the email to All Action Safety", async () => {
    await submitTrainingEnquiry(organizationId, parse(valid));

    const { text, html } = sendTransactionalEmail.mock.calls[0][0];
    for (const line of [
      "Course: Asbestos Awareness",
      "Company: Halton Electrical Ltd",
      "Trainees: 3",
      "Location: Dublin site",
      "Contact name: Marcus Halton",
      "Email: marcus@example.test",
      "Phone: +353 1 234 5678",
      "Sent from workspace: Greenfield Construction",
      "consented",
    ])
      expect(text).toContain(line);
    for (const value of [
      "Asbestos Awareness",
      "Halton Electrical Ltd",
      "Marcus Halton",
      "Dublin site",
    ])
      expect(html).toContain(value);
  });

  it("sends nothing and records nothing when consent is missing", async () => {
    const result = await submitTrainingEnquiry(organizationId, {
      ...parse(valid),
      consent: undefined as unknown as true,
    });

    expect(result).toEqual({ allowed: false, reason: "consent_required" });
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(repository.createTrainingEnquiry).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("sends the Other course name instead of Other", async () => {
    await submitTrainingEnquiry(
      organizationId,
      parse({ ...valid, course: "Other", otherCourse: "Scaffolding Inspection" }),
    );
    expect(sendTransactionalEmail.mock.calls[0][0].subject).toBe(
      "Training enquiry: Scaffolding Inspection for Halton Electrical Ltd",
    );
  });

  it("never stores or sends without consent", async () => {
    const result = await submitTrainingEnquiry(organizationId, {
      ...parse(valid),
      consent: false as unknown as true,
    });
    expect(result).toEqual({ allowed: false, reason: "consent_required" });
    expect(repository.createTrainingEnquiry).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("denies staff reviewers and other workspaces without storing anything", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    const denied = await submitTrainingEnquiry(otherOrganizationId, parse(valid));
    expect(denied).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.createTrainingEnquiry).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("rejects a subcontractor from another workspace", async () => {
    repository.findActiveSubcontractor.mockResolvedValue(null);
    const result = await submitTrainingEnquiry(
      organizationId,
      parse({ ...valid, subcontractorId: new Types.ObjectId().toString() }),
    );
    expect(result).toEqual({ allowed: false, reason: "not_found" });
    expect(repository.createTrainingEnquiry).not.toHaveBeenCalled();
  });

  it("records a failed email and reports it", async () => {
    sendTransactionalEmail.mockRejectedValue(new Error("SMTP down"));
    const result = await submitTrainingEnquiry(organizationId, parse(valid));
    expect(result).toEqual({ allowed: false, reason: "email_failed" });
    expect(repository.recordDelivery.mock.calls[0][2]).toBe(false);
    expect(recordAuditEvent.mock.calls[0][0].action).toBe("training.enquiry_failed");
  });

  it("does nothing when the All Action Safety address is not configured", async () => {
    env.ALL_ACTION_SAFETY_EMAIL = undefined;
    const result = await submitTrainingEnquiry(organizationId, parse(valid));
    expect(result).toEqual({ allowed: false, reason: "not_configured" });
    expect(repository.createTrainingEnquiry).not.toHaveBeenCalled();
  });
});
