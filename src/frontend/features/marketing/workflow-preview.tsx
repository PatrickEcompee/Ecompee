"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

const steps = [
  {
    title: "Select the subcontractor and workers",
    description: "Choose the company and the people who need to provide evidence.",
    label: "New request",
    group: "Workers",
    rows: ["Marcus Halton · Roofer", "Ella Nwosu · Roofer", "Sam Okafor · Labourer"],
  },
  {
    title: "Choose or edit the document requirements",
    description: "Select company and worker evidence using the agreed checklist.",
    label: "Document requirements",
    group: "Required evidence",
    rows: ["Public liability insurance", "Safe Pass · Marcus Halton", "Safe Pass · Ella Nwosu"],
  },
  {
    title: "Send a secure upload link",
    description: "The subcontractor receives a scoped link that expires after the request window.",
    label: "Send request",
    group: "Upload link",
    rows: ["Secure, time-limited link", "Requested documents only", "Ready to send"],
  },
  {
    title: "The subcontractor uploads without an account",
    description: "Submitted files move to the review queue for a manual check.",
    label: "Upload documents",
    group: "Requested evidence",
    rows: [
      "Public liability insurance · Uploaded",
      "Safe Pass · Marcus Halton",
      "Safe Pass · Ella Nwosu",
    ],
  },
  {
    title: "A reviewer accepts or requests a replacement",
    description: "The decision and any rejection reason stay with the document.",
    label: "Review evidence",
    group: "Awaiting review",
    rows: ["Public liability insurance", "Review the document", "Accept or request a replacement"],
  },
  {
    title: "Track history and expiry reminders",
    description: "Follow the evidence status and prepare for upcoming expiry dates.",
    label: "Evidence history",
    group: "Activity",
    rows: ["Request sent", "Evidence reviewed", "Expiry reminders scheduled"],
  },
] as const;

export function WorkflowPreview() {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const items = listRef.current?.querySelectorAll<HTMLElement>("[data-workflow-step]");
      if (!items?.length) return;
      const threshold = window.innerHeight * 0.45;
      let next = 0;
      items.forEach((item, index) => {
        if (item.getBoundingClientRect().top <= threshold) next = index;
      });
      setActive(next);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const step = steps[active];
  return (
    <div className="workflow-preview">
      <div className="workflow-card-wrap">
        <div className="workflow-card" aria-label={`Workflow illustration: ${step.title}`}>
          <div className="workflow-card-top">
            <span>{step.label}</span>
            <span className="mini-badge">Subcontractor</span>
          </div>
          <strong>Company</strong>
          <div className="select-mock">
            Redwood Roofing <span>Selected</span>
          </div>
          <strong>{step.group}</strong>
          {step.rows.map((row, index) => (
            <div
              className={`worker-line${active === 0 && index === 2 ? "is-unselected" : ""}`}
              key={row}
            >
              {active === 0 && index === 2 ? (
                <span aria-hidden="true" />
              ) : (
                <Check size={13} aria-hidden="true" />
              )}
              {row}
            </div>
          ))}
        </div>
        <div className="step-label">
          <span>Step {String(active + 1).padStart(2, "0")} of 06</span>
          <span>{step.title}</span>
        </div>
      </div>
      <ol className="workflow-steps" ref={listRef}>
        {steps.map((item, index) => (
          <li
            key={item.title}
            data-workflow-step
            className={index === active ? "is-active" : undefined}
            aria-current={index === active ? "step" : undefined}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
