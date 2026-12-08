"use client";
import { CircleCheck, CircleX, ClipboardCheck, FileWarning } from "lucide-react";
import { useState } from "react";
import { PortalDocuments } from "@/frontend/features/portal/portal-documents";
import { AcceptedRing, StatusChart } from "@/frontend/features/workspace/company-overview";
import { PageHeading, StatCard } from "@/frontend/features/workspace/documents-overview";
import { pageRoutes } from "@/shared/routes/pages";

type ItemStatus = "outstanding" | "awaiting_review" | "accepted" | "rejected";

type Portal = {
  id: string;
  organizationName: string;
  subcontractor: {
    name: string;
    contact: string;
    email: string;
    phone: string;
    address: string;
  };
  requests: {
    id: string;
    status: "sent" | "viewed" | "submitted" | "revoked" | "expired";
    sentAt: string | null;
    expiresAt: string;
    items: {
      id: string;
      documentId: string | null;
      requirementName: string;
      workerName: string | null;
      status: ItemStatus;
      rejectionReason: string | null;
      expiryDate: string | null;
    }[];
  }[];
};

const pageCopy = {
  overview: { title: "", description: "Here’s what needs your attention today." },
  documents: {
    title: "Documents",
    description: "Upload the requested documents and check the review results.",
  },
};

export function PortalHome({
  view = "overview",
  search,
  userName,
  portals,
}: {
  view?: keyof typeof pageCopy;
  search?: string;
  userName: string;
  portals: Portal[];
}) {
  const openItems = portals.flatMap((portal) =>
    portal.requests.flatMap((request) =>
      request.items.map((item) => ({ ...item, expired: request.status === "expired" })),
    ),
  );
  const count = (status: ItemStatus) =>
    openItems.filter(
      (item) => item.status === status && !(item.expired && status === "outstanding"),
    ).length;
  const [now] = useState(() => Date.now());
  const daysLeft = (value: string | null) =>
    value ? (new Date(value).getTime() - now) / 86_400_000 : Infinity;
  const accepted = openItems.filter((item) => item.status === "accepted");
  const expired = accepted.filter((item) => daysLeft(item.expiryDate) < 0).length;
  const expiring = accepted.filter((item) => {
    const days = daysLeft(item.expiryDate);
    return days >= 0 && days <= 60;
  }).length;
  const flow = {
    requested: count("outstanding"),
    awaitingReview: count("awaiting_review"),
    accepted: accepted.length,
    rejected: count("rejected"),
  };
  const received = flow.awaitingReview + flow.accepted + flow.rejected;

  return (
    <>
      <PageHeading
        eyebrow={view === "documents" ? "" : "Subcontractor portal"}
        title={view === "overview" ? `Welcome, ${userName}` : pageCopy[view].title}
        description={pageCopy[view].description}
      />
      {view === "overview" && (
        <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            highlight
            label="To upload"
            value={count("outstanding")}
            note="Documents waiting for you"
            icon={FileWarning}
          />
          <StatCard
            label="Awaiting review"
            value={count("awaiting_review")}
            note="Waiting for a decision"
            icon={ClipboardCheck}
          />
          <StatCard label="Accepted" value={count("accepted")} note="Approved" icon={CircleCheck} />
          <StatCard
            label="Rejected"
            value={count("rejected")}
            note="Upload these again"
            icon={CircleX}
          />
        </div>
      )}
      {view === "overview" && (
        <div className="grid gap-3 pt-4 lg:grid-cols-2">
          <StatusChart
            data={{
              statusCounts: {
                missing: 0,
                requested: flow.requested,
                awaiting_review: flow.awaitingReview,
                accepted: flow.accepted - expired - expiring,
                rejected: flow.rejected,
                expiring,
                expired,
              },
            }}
          />
          <AcceptedRing
            data={{ flow: { ...flow, received, required: received + flow.requested } }}
          />
        </div>
      )}
      {view === "documents" && (
        <PortalDocuments
          key={search}
          search={search}
          rows={portals.flatMap((portal) =>
            portal.requests.flatMap((request) =>
              request.items.map((item) => ({
                requestId: request.id,
                itemId: item.id,
                requirementName: item.requirementName,
                owner: item.workerName ?? portal.subcontractor.name,
                ownerType: item.workerName ? ("worker" as const) : ("company" as const),
                status: item.status,
                rejectionReason: item.rejectionReason,
                expiryDate: item.expiryDate,
                uploadBy: request.expiresAt,
                requestExpired: request.status === "expired",
                reviewHref:
                  item.workerName && item.documentId
                    ? pageRoutes.portalDocumentReview(portal.id, item.documentId)
                    : null,
              })),
            ),
          )}
        />
      )}
    </>
  );
}
