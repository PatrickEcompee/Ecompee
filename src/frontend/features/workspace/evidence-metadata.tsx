"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createEvidenceMetadata,
  listEvidenceMetadata,
  listRequirementTemplates,
  type EvidenceMetadata,
  type RequirementItem,
} from "@/frontend/services/requirements";
import { EmptyState } from "@/frontend/components/shared/empty-state";

const field =
  "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";

export function EvidenceMetadataPanel({
  organizationId,
  ownerType,
  ownerId,
  subcontractorId,
  trade,
  editable,
}: {
  organizationId: string;
  ownerType: "company" | "worker";
  ownerId: string;
  subcontractorId: string;
  trade: string;
  editable: boolean;
}) {
  const [items, setItems] = useState<EvidenceMetadata[]>([]);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [requirementId, setRequirementId] = useState("");
  const [issuer, setIssuer] = useState("");
  const [certificateNumber, setCertificateNumber] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const eligibleRequirements = useMemo(
    () => requirements.filter((item) => item.scope === ownerType),
    [ownerType, requirements],
  );
  const selectedRequirement = eligibleRequirements.find((item) => item.id === requirementId);

  useEffect(() => {
    let active = true;
    Promise.all([
      listEvidenceMetadata(organizationId, ownerType, ownerId),
      listRequirementTemplates(organizationId),
    ])
      .then(([evidence, checklist]) => {
        if (!active) return;
        setItems(evidence.records);
        const template = checklist.templates.find(
          (item) => item.trade.trim().toLowerCase() === trade.trim().toLowerCase(),
        );
        setRequirements(template?.requirements ?? []);
        setRequirementId(template?.requirements.find((item) => item.scope === ownerType)?.id ?? "");
      })
      .catch((error: unknown) => {
        if (active)
          setNotice(error instanceof Error ? error.message : "Evidence could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, ownerId, ownerType, trade]);

  async function save() {
    if (!selectedRequirement) return;
    setSaving(true);
    setNotice("");
    try {
      const { record } = await createEvidenceMetadata(organizationId, {
        ownerType,
        subcontractorId,
        ...(ownerType === "worker" ? { workerId: ownerId } : {}),
        requirementId,
        issuer,
        certificateNumber,
        issueDate,
        expiryDate: selectedRequirement.noExpiry ? "" : expiryDate,
      });
      setItems((current) => [record, ...current]);
      setIssuer("");
      setCertificateNumber("");
      setIssueDate("");
      setExpiryDate("");
      setNotice("Evidence details saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Evidence details could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-card-title font-semibold">
        {ownerType === "company" ? "Company evidence" : "Worker evidence"}
      </h2>
      <p className="text-body-small mt-2 text-[var(--muted)]">
        Record issuer and certificate dates. File uploads and review are a later workflow.
      </p>
      {notice && (
        <p role="status" className="text-body-small mt-3 text-[var(--muted)]">
          {notice}
        </p>
      )}
      {loading ? (
        <EmptyState className="mt-4" title="Loading evidence details" />
      ) : items.length ? (
        <div className="mt-4 space-y-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
            >
              <strong className="text-body-small">{item.requirementName}</strong>
              <p className="text-metadata mt-1 text-[var(--muted)]">
                {[item.issuer, item.certificateNumber && `Certificate ${item.certificateNumber}`]
                  .filter(Boolean)
                  .join(" · ") || "Issuer and certificate details not provided"}
              </p>
              <p className="text-metadata mt-1 text-[var(--muted)]">
                Issued: {item.issueDate || "—"} · Expires:{" "}
                {item.expiryDate || "No expiry / not provided"}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState className="mt-4" title="No evidence details recorded" />
      )}
      {editable && (
        <div className="mt-4 grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="text-metadata mb-1 block text-[var(--muted)]">Requirement</span>
            <select
              className={field}
              value={requirementId}
              onChange={(event) => setRequirementId(event.target.value)}
            >
              {eligibleRequirements.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="text-metadata mb-1 block text-[var(--muted)]">Issuer</span>
            <input
              className={field}
              value={issuer}
              maxLength={160}
              onChange={(event) => setIssuer(event.target.value)}
            />
          </label>
          <label>
            <span className="text-metadata mb-1 block text-[var(--muted)]">Certificate number</span>
            <input
              className={field}
              value={certificateNumber}
              maxLength={120}
              onChange={(event) => setCertificateNumber(event.target.value)}
            />
          </label>
          <label>
            <span className="text-metadata mb-1 block text-[var(--muted)]">Issue date</span>
            <input
              className={field}
              type="date"
              value={issueDate}
              onChange={(event) => setIssueDate(event.target.value)}
            />
          </label>
          {!selectedRequirement?.noExpiry && (
            <label>
              <span className="text-metadata mb-1 block text-[var(--muted)]">Expiry date</span>
              <input
                className={field}
                type="date"
                min={issueDate || undefined}
                value={expiryDate}
                onChange={(event) => setExpiryDate(event.target.value)}
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !selectedRequirement}
            className="text-body-small rounded-xl bg-[var(--accent)] px-4 py-2 font-semibold text-[#061626] disabled:opacity-50 sm:col-span-2"
          >
            {saving ? "Saving…" : "Save evidence details"}
          </button>
        </div>
      )}
    </section>
  );
}
