import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createTrainingEnquiryEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { getServerEnv } from "@/config/env";
import { otherTrainingCourse } from "@/shared/constants/training-courses";
import type { TrainingEnquiryInput } from "@/shared/validations/training";
import * as repository from "./repository";

export async function submitTrainingEnquiry(
  organizationId: string,
  input: TrainingEnquiryInput,
  now = new Date(),
) {
  if (input.consent !== true)
    return { allowed: false as const, reason: "consent_required" as const };
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };

  const recipient = getServerEnv().ALL_ACTION_SAFETY_EMAIL;
  if (!recipient) return { allowed: false as const, reason: "not_configured" as const };

  const subcontractor = input.subcontractorId
    ? await repository.findActiveSubcontractor(access.organizationId, input.subcontractorId)
    : null;
  if (input.subcontractorId && !subcontractor)
    return { allowed: false as const, reason: "not_found" as const };
  const worker =
    input.workerId && input.subcontractorId
      ? await repository.findActiveWorker(
          access.organizationId,
          input.subcontractorId,
          input.workerId,
        )
      : null;
  if (input.workerId && !worker) return { allowed: false as const, reason: "not_found" as const };

  const course = input.course === otherTrainingCourse ? input.otherCourse : input.course;
  const created = await repository.createTrainingEnquiry({
    organizationId: new Types.ObjectId(access.organizationId),
    ...(subcontractor ? { subcontractorId: subcontractor._id } : {}),
    ...(worker ? { workerId: worker._id } : {}),
    course: input.course,
    otherCourse: input.course === otherTrainingCourse ? input.otherCourse : "",
    company: input.company,
    contactName: input.contactName,
    email: input.email,
    phone: input.phone,
    location: input.location,
    traineeCount: input.traineeCount,
    consentAt: now,
    status: "pending",
    events: [{ action: "submitted", actorId: new Types.ObjectId(auth.user.id), at: now }],
    createdBy: new Types.ObjectId(auth.user.id),
  });

  const organization = await repository.findOrganizationName(access.organizationId);
  const content = createTrainingEnquiryEmailTemplate({
    organizationName: organization?.name ?? "An ECOMPEE workspace",
    course,
    company: input.company,
    contactName: input.contactName,
    email: input.email,
    phone: input.phone,
    location: input.location,
    traineeCount: input.traineeCount,
    subject: worker
      ? `${worker.name} (${subcontractor!.name})`
      : (subcontractor?.name ?? "Not linked to a subcontractor"),
  });
  let sent = false;
  try {
    await sendTransactionalEmail({
      to: recipient,
      subject: `Training enquiry: ${course} for ${input.company}`,
      ...content,
    });
    sent = true;
  } catch {
    sent = false;
  }
  await repository.recordDelivery(access.organizationId, created._id, sent, new Date());
  await recordAuditEvent({
    action: sent ? "training.enquiry_sent" : "training.enquiry_failed",
    actorType: "user",
    actorUserId: auth.user.id,
    organizationId: access.organizationId,
    targetType: "training_enquiry",
    targetId: created._id,
  });
  if (!sent) return { allowed: false as const, reason: "email_failed" as const };

  return {
    allowed: true as const,
    enquiry: {
      id: created._id.toString(),
      course,
      company: input.company,
      traineeCount: input.traineeCount,
    },
  };
}
