"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const steps = [
  {
    title: "Select the subcontractor and workers",
    description:
      "Choose the company you are onboarding, then pick the operatives whose evidence you need. Worker records stay linked to the right subcontractor.",
    image: "/images/feature-project-status.png",
    alt: "Workers on a construction site",
  },
  {
    title: "Choose or edit the document requirements",
    description:
      "Open the trade checklist as a starting point. Add, rename or remove requirements so the request matches the package you are letting.",
    image: "/images/feature-company-evidence.png",
    alt: "Construction documents and safety helmet",
  },
  {
    title: "Send a secure upload link",
    description:
      "The link is time-limited and shows only the requested documents. It expires automatically and can be reissued whenever you need it.",
    image: "/images/feature-document-review.png",
    alt: "A construction team member using a tablet",
  },
  {
    title: "The subcontractor uploads without an account",
    description:
      "A mobile-first upload page opens from the link. No ECOMPEE account, no password and no app install for the subcontractor or the worker.",
    image: "/images/feature-worker-certificate.png",
    alt: "A worker using a phone on site",
  },
  {
    title: "A reviewer accepts or requests a replacement",
    description:
      "Every upload arrives as Awaiting Review. A reviewer accepts it or requests a replacement with a reason, and the reviewer and timestamp are recorded.",
    image: "/images/feature-construction-team.png",
    alt: "Construction plans being reviewed",
  },
  {
    title: "Track history and expiry reminders",
    description:
      "Dated evidence schedules reminders at 60, 30 and 15 days and on the expiry date. Every submission, decision and replacement stays in the history.",
    image: "/images/feature-site-dusk.png",
    alt: "A construction site at dusk",
  },
] as const;

export function HowTimeline() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let next = 0;
      list.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((step, index) => {
        if (step.getBoundingClientRect().top <= window.innerHeight * 0.55) next = index;
      });
      setActive(next);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <ol
      ref={list}
      className="mx-auto w-[calc(100%-40px)] max-w-[1052px] pb-16 sm:w-[calc(100%-80px)]"
    >
      {steps.map((step, index) => (
        <li
          key={step.title}
          data-step
          aria-current={active === index ? "step" : undefined}
          className="relative grid min-h-[370px] grid-cols-[44px_1fr] items-start gap-5 pb-16 md:min-h-[416px] md:grid-cols-[1fr_88px_1fr] md:gap-0"
        >
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-[21px] w-px bg-[var(--accent)] md:left-1/2"
          />
          <div
            className={`text-body-small z-10 col-start-1 row-start-1 mt-32 grid h-11 w-11 place-items-center rounded-full border border-[var(--border)] font-semibold md:col-start-2 md:justify-self-center ${active === index ? "bg-[var(--accent)] text-[#061626]" : "bg-[var(--surface)] text-[var(--muted)]"}`}
          >
            {String(index + 1).padStart(2, "0")}
          </div>
          <article
            className={`col-start-2 row-start-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-opacity duration-200 motion-reduce:transition-none ${index % 2 === 0 ? "md:col-start-1" : "md:col-start-3"} ${active === index ? "opacity-100" : "opacity-70"}`}
          >
            <h2 className="text-subheading font-[family-name:var(--font-display)] leading-snug font-semibold tracking-[-0.03em]">
              {step.title}
            </h2>
            <p className="text-body-small mt-3 leading-5 text-[var(--muted)]">{step.description}</p>
            <Image
              src={step.image}
              alt={step.alt}
              width={840}
              height={380}
              sizes="(max-width: 768px) 80vw, 420px"
              className="mt-4 aspect-[2.2] w-full rounded-lg object-cover"
            />
          </article>
        </li>
      ))}
    </ol>
  );
}
