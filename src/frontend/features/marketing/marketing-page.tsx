"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  FileUp,
  Building2,
  LockKeyhole,
  Mail,
  MessageCircle,
  Menu,
  ShieldCheck,
  Send,
  CalendarClock,
  Plus,
  HardHat,
  FileChartColumn,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/frontend/components/shared/theme-toggle";
import { WorkflowPreview } from "@/frontend/features/marketing/workflow-preview";
import { HowTimeline } from "@/frontend/features/marketing/how-timeline";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { cn } from "@/shared/utils/cn";

const links = [
  ["Home", "/"],
  ["Features", "/features"],
  ["How it works", "/how-it-works"],
  ["Pricing", "/pricing"],
  ["Contact", "/contact"],
] as const;

const featureRows = [
  {
    number: "01",
    title: "Secure document requests",
    description:
      "Choose a subcontractor and workers, edit the requirement list and send a time-limited link. The upload page needs no ECOMPEE account.",
    icon: Send,
    image: "/images/feature-document-review.png",
    alt: "Construction team member reviewing documents on a tablet",
  },
  {
    number: "02",
    title: "Review queue with real decisions",
    description:
      "Every upload arrives as Awaiting Review. Accept or reject with a reason, reviewer and timestamp. Replacements go back through review.",
    icon: ClipboardCheck,
    image: "/images/feature-construction-team.png",
    alt: "A construction plan being checked at a desk",
  },
  {
    number: "03",
    title: "Expiry control",
    description:
      "Track dated evidence with reminders at 60, 30 and 15 days and on the expiry date. Mark documents No expiry when reminders do not apply.",
    icon: CalendarClock,
    image: "/images/feature-site-dusk.png",
    alt: "A construction site and crane at dusk",
  },
  {
    number: "04",
    title: "Company evidence",
    description:
      "Keep insurance, company certifications and method statements at company level, separate from individual worker records.",
    icon: Building2,
    image: "/images/feature-company-evidence.png",
    alt: "Construction paperwork and a hard hat",
  },
  {
    number: "05",
    title: "Worker evidence",
    description:
      "Link each worker to the correct subcontractor. Training cards and qualifications stay with the worker, not the company insurance file.",
    icon: HardHat,
    image: "/images/feature-worker-certificate.png",
    alt: "A site worker capturing a certificate on a phone",
  },
  {
    number: "06",
    title: "Reports and audit history",
    description:
      "Filter by subcontractor, worker, trade, status and date. Export the rows you see. Awaiting Review is never counted as Accepted.",
    icon: FileChartColumn,
    image: "/images/feature-project-status.png",
    alt: "Construction workers coordinating on a project",
  },
];

function PublicHeader({ active }: { active: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link href="/" aria-label="ECOMPEE home" className="brand-lockup">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE — Let’s Make It Easy"
            width={1700}
            height={400}
            priority
          />
        </Link>
        <button
          type="button"
          className="mobile-menu-button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav aria-label="Main navigation" className={cn("public-nav", menuOpen && "is-open")}>
          {links.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={active === href ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="public-actions">
          <ThemeToggle />
          <Link href="/login" className="public-login">
            Log in
          </Link>
          <Link href="/contact#demo" className="brand-button brand-button-small">
            Request a demo
          </Link>
        </div>
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-top">
        <div className="footer-brand">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE — Let’s Make It Easy"
            width={1700}
            height={400}
          />
          <p>
            Document control for construction teams. Track requirements, request evidence and record
            every review decision.
          </p>
          <div className="footer-socials" aria-hidden="true">
            <span>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45ZM22.22 0H1.78C.8 0 0 .77 0 1.73v20.54C0 23.23.8 24 1.78 24h20.44c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
              </svg>
            </span>
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r=".75" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span>
              <MessageCircle />
            </span>
            <span>
              <Mail />
            </span>
          </div>
        </div>
        <div>
          <span>Product</span>
          <Link href="/features">Features</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/contact#demo">Request a demo</Link>
        </div>
        <div>
          <span>Account</span>
          <Link href="/login">Log in</Link>
          <Link href="/signup">Sign up</Link>
          {process.env.NODE_ENV !== "production" && <Link href="/dev-preview">Open dashboard</Link>}
        </div>
        <div>
          <span>Legal</span>
          <a href="/contact#privacy">Privacy</a>
          <a href="/contact#terms">Terms</a>
          <a href="/contact#accessibility">Accessibility</a>
        </div>
      </div>
      <div className="public-footer-bottom">
        <span>© 2026 ECOMPEE. Let’s Make It Easy.</span>
        <span>ECOMPEE tracks evidence and decisions. It does not certify legal compliance.</span>
      </div>
      <div className="footer-wordmark" aria-hidden="true">
        ECOMPEE
      </div>
    </footer>
  );
}

function BrandButton({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link href={href} className={cn("brand-button", secondary && "brand-button-secondary")}>
      {children}
    </Link>
  );
}

function HomePage() {
  return (
    <>
      <section className="hero-section">
        <Image
          className="hero-image"
          src="/images/hero-construction.png"
          alt="Construction workers checking project plans on site"
          fill
          priority
          sizes="100vw"
        />
        <div className="hero-shade" />
        <div className="hero-caption">
          <h1>Subcontractor compliance, made easy.</h1>
        </div>
      </section>
      <div className="proof-strip" aria-label="Platform capabilities">
        <span>
          <Send size={24} /> 60 / 30 / 15 day reminders
        </span>
        <span>
          <LockKeyhole size={24} /> Time-limited upload links
        </span>
        <span>
          <Building2 size={24} /> Company evidence kept separate
        </span>
        <span>
          <ShieldCheck size={24} /> Every decision recorded
        </span>
      </div>
      <section className="public-section intro-section">
        <p className="eyebrow">Built for the evidence you chase every week</p>
        <h2>Replace the spreadsheet, the inbox and the “can you resend that?”</h2>
        <div className="feature-card-grid">
          {[
            [
              Send,
              "Request evidence properly",
              "Send a secure, time-limited link that shows only the documents in that request. No account needed for the subcontractor or worker.",
            ],
            [
              ClipboardCheck,
              "Review with a real decision",
              "Uploads land in a queue as Awaiting Review. Reviewers accept or reject with a reason. Every decision keeps the reviewer and timestamp.",
            ],
            [
              CalendarClock,
              "See the next expiry coming",
              "Dated evidence schedules reminders at 60, 30 and 15 days and on the expiry date. No-expiry documents never create noise.",
            ],
          ].map(([Icon, title, description]) => {
            const CardIcon = Icon as typeof FileUp;
            return (
              <article className="feature-card" key={title as string}>
                <span className="card-icon">
                  <CardIcon size={17} />
                </span>
                <h3>{title as string}</h3>
                <p>{description as string}</p>
              </article>
            );
          })}
        </div>
      </section>
      <section className="public-section workflow-section">
        <div className="section-heading">
          <p className="eyebrow">From request to accepted</p>
          <h2>A clear chain of evidence, without the admin drag.</h2>
          <p>
            Scroll through the six steps of the ECOMPEE workflow. Each one moves the request closer
            to a recorded, human decision.
          </p>
        </div>
        <WorkflowPreview />
      </section>
      <section className="public-section home-plans">
        <div>
          <p className="eyebrow">Straightforward plans</p>
          <h2>Start with the plan that fits the team.</h2>
        </div>
        <BrandButton href="/pricing">
          View pricing <ArrowRight size={15} />
        </BrandButton>
      </section>
      <PricingCards compact />
      <section className="public-section cta-band">
        <div>
          <h2>Ready to stop chasing documents?</h2>
          <p>See how ECOMPEE handles requests, reviews and expiries for a contractor workspace.</p>
        </div>
        <BrandButton href="/contact#demo">
          Request a demo <ArrowRight size={15} />
        </BrandButton>
      </section>
    </>
  );
}

function FeaturesPage() {
  return (
    <>
      <section className="mx-auto w-[calc(100%-40px)] max-w-[1192px] pt-14 pb-12 sm:w-[calc(100%-80px)]">
        <p className="eyebrow">Features</p>
        <h1 className="max-w-[1020px] text-hero">
          Document control built around the way construction teams actually work.
        </h1>
        <p className="mt-5 text-body leading-6 text-[var(--muted)]">
          Requests, evidence, review decisions and expiries in one workspace. Designed for
          contractor admins, reviewers and document controllers, not for a generic sales pipeline.
        </p>
        <div className="intro-actions">
          <BrandButton href="/contact#demo">
            Request a demo <ArrowRight size={15} />
          </BrandButton>
          <BrandButton href="/how-it-works" secondary>
            How it works
          </BrandButton>
        </div>
      </section>
      <section className="mx-auto grid w-[calc(100%-40px)] max-w-[1192px] gap-6 pb-16 sm:w-[calc(100%-80px)]">
        {featureRows.map((feature, index) => (
          <article
            className="grid overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] md:min-h-[360px] md:grid-cols-2"
            key={feature.number}
          >
            <div className={cn("p-6 sm:p-12", index % 2 === 1 && "md:order-2")}>
              <div className="mb-5 flex items-center gap-3 text-[var(--accent)]">
                <span className="text-body font-bold tracking-[0.14em]">{feature.number}</span>
                <span className="h-px flex-1 bg-[var(--border)]" />
                <feature.icon size={16} aria-hidden="true" />
              </div>
              <h2 className="text-section-title">
                {feature.title}
              </h2>
              <p className="mt-3 max-w-[440px] text-body leading-5 text-[var(--muted)]">
                {feature.description}
              </p>
            </div>
            <Image
              className="h-[260px] w-full object-cover md:h-full"
              src={feature.image}
              alt={feature.alt}
              width={1200}
              height={800}
              sizes="(max-width: 720px) 100vw, 50vw"
            />
          </article>
        ))}
      </section>
      <section className="bg-[#05131f] py-16">
        <div className="mx-auto grid w-[calc(100%-40px)] max-w-[1192px] items-center gap-10 sm:w-[calc(100%-80px)] md:grid-cols-2">
          <div>
            <p className="eyebrow">Evidence structure</p>
            <h2 className="text-section-title">
              Company insurance is not a worker’s training certificate.
            </h2>
            <p className="mt-4 text-body-small leading-5 text-[var(--muted)]">
              ECOMPEE keeps company-level evidence and worker-level evidence separate, so a
              subcontractor’s insurance renewal never gets mixed up with an operative’s CSCS card.
            </p>
            <ul className="mt-5 grid gap-4">
              {[
                [
                  "Company evidence",
                  "Public liability, employers liability, company certifications and method statements.",
                ],
                [
                  "Worker evidence",
                  "Training, competency cards, qualifications and role-specific records.",
                ],
                [
                  "Editable requirements",
                  "Trade templates are starting points. Edit them before sending and confirm the final list with a qualified adviser.",
                ],
              ].map(([title, description]) => (
                <li key={title} className="flex gap-3">
                  <Check size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <div>
                    <h3 className="text-card-title font-semibold">{title}</h3>
                    <p className="mt-1 text-metadata leading-4 text-[var(--muted)]">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Image
            className="aspect-[1.74] w-full rounded-2xl object-cover"
            src="/images/feature-construction-team.png"
            alt="Construction plans being reviewed at a desk"
            width={1200}
            height={800}
          />
        </div>
      </section>
    </>
  );
}

function HowItWorksPage() {
  const reminders = [
    ["60 days", "Early warning"],
    ["30 days", "Action window"],
    ["15 days", "Final follow-up"],
    ["Expiry date", "Marked expired"],
  ];
  return (
    <>
      <section className="mx-auto w-[calc(100%-40px)] max-w-[1192px] pt-14 pb-12 sm:w-[calc(100%-80px)]">
        <p className="eyebrow">How it works</p>
        <h1 className="text-hero">
          From “we still need that certificate” to a recorded decision.
        </h1>
        <p className="mt-5 text-body leading-6 text-[var(--muted)]">
          Six steps, followed by the user’s scroll. No spreadsheets, no shared inbox, and no
          automatic claim that a document is compliant.
        </p>
      </section>
      <HowTimeline />
      <section className="bg-[#05131f] py-16">
        <div className="mx-auto w-[calc(100%-40px)] max-w-[1052px] sm:w-[calc(100%-80px)]">
          <p className="eyebrow">Reminder schedule</p>
          <h2 className="font-[family-name:var(--font-display)] text-section-title font-semibold tracking-[-0.04em]">
            The expiry date does not arrive as a surprise.
          </h2>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {reminders.map(([time, label]) => (
              <article
                key={time}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h3 className="text-card-title font-semibold text-[var(--accent)]">{time}</h3>
                <p className="mt-2 text-body-small">{label}</p>
                <p className="mt-3 text-metadata leading-4 text-[var(--muted)]">
                  Dated documents only. No reminders for “No expiry”.
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto w-[calc(100%-40px)] max-w-[1052px] py-16 sm:w-[calc(100%-80px)]">
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-[rgb(112_240_0_/_22%)] bg-[#0b2522] p-6">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-section-title font-semibold tracking-[-0.04em]">
              See the workflow on your own trades.
            </h2>
            <p className="mt-2 text-body-small text-[var(--muted)]">
              Request a demo and we will walk through a contractor workspace with realistic
              evidence.
            </p>
          </div>
          <BrandButton href="/contact#demo">
            Request a demo <ArrowRight size={15} />
          </BrandButton>
        </div>
        <p className="mt-4 flex items-center gap-2 text-metadata text-[var(--muted)]">
          <ShieldCheck size={12} /> ECOMPEE tracks evidence and decisions. It does not certify legal
          compliance.
        </p>
      </section>
    </>
  );
}
function PricingCards({ compact = false }: { compact?: boolean }) {
  const [annual, setAnnual] = useState(false);
  const plans = [
    {
      name: "Starter",
      monthly: "€99",
      annual: "€79",
      description: "For smaller contractor teams getting control of evidence.",
      features: [
        "Up to 15 subcontractors",
        "Unlimited document requests",
        "Secure upload links",
        "Email expiry reminders",
        "CSV reports",
      ],
    },
    {
      name: "Professional",
      monthly: "€249",
      annual: "€199",
      description: "For growing contractors managing multiple trades and reviewers.",
      features: [
        "Unlimited subcontractors",
        "Custom requirement templates",
        "Review queue and audit history",
        "Team roles and permissions",
        "Priority email support",
      ],
      featured: true,
    },
    {
      name: "Enterprise / Managed",
      monthly: "Contact us",
      annual: "Contact us",
      description: "For larger groups needing a managed rollout and tailored setup.",
      features: [
        "Multiple company workspaces",
        "Managed template configuration",
        "Onboarding and training",
        "Custom reminder defaults",
        "Dedicated account contact",
      ],
    },
  ];
  return (
    <section
      className={compact ? "pricing-wrap pricing-wrap-compact" : "px-5 pt-14 pb-14 sm:px-10"}
    >
      {!compact && (
        <div className="mx-auto max-w-[1192px]">
          <p className="eyebrow">Pricing</p>
          <h1 className="text-hero">
            Simple plans for contractor document control.
          </h1>
          <p className="mt-4 text-body leading-6 text-[var(--muted)]">
            Start with the plan that fits the team. Prices are provisional display prices and plan
            settings remain configurable.
          </p>
          <div
            className="mx-auto mt-6 mb-10 flex w-fit rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
            role="group"
            aria-label="Billing period"
          >
            <button
              className={cn(
                "rounded-lg px-5 py-2.5 text-tab",
                !annual ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]",
              )}
              type="button"
              aria-pressed={!annual}
              onClick={() => setAnnual(false)}
            >
              Monthly
            </button>
            <button
              className={cn(
                "rounded-lg px-5 py-2.5 text-tab",
                annual ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]",
              )}
              type="button"
              aria-pressed={annual}
              onClick={() => setAnnual(true)}
            >
              Annual
            </button>
          </div>
        </div>
      )}
      {compact && (
        <div className="compact-plan-heading">
          <span>Starter</span>
          <span>Professional</span>
          <span>Enterprise / Managed</span>
        </div>
      )}
      <div className="plan-grid">
        {plans.map((plan) => (
          <article
            className={cn(
              "plan-card",
              plan.featured && "plan-card-featured",
              !compact && "!min-h-[378px] !p-5",
              !compact && plan.featured && "!bg-[#0b2522]",
            )}
            key={plan.name}
          >
            {plan.featured && (
              <span className={cn("popular-tag", !compact && "!right-auto !left-5 uppercase")}>
                {compact ? "Popular" : "Recommended"}
              </span>
            )}
            <h2>{plan.name}</h2>
            {!compact && (
              <span className="absolute top-5 right-5 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-0.5 text-caption text-[var(--muted)] uppercase">
                Provisional
              </span>
            )}
            {!compact && <p>{plan.description}</p>}
            <strong className="plan-price">
              {compact && plan.monthly === "Contact us"
                ? "Contact"
                : compact
                  ? plan.monthly
                  : annual
                    ? plan.annual
                    : plan.monthly}
              <small>
                {plan.monthly === "Contact us" ? (compact ? "after a demo" : "") : "/ month"}
              </small>
            </strong>
            {compact && <p>{plan.description}</p>}
            {!compact && (
              <>
                <span className="plan-includes">Indicative inclusions</span>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check size={14} />
                      {feature}
                    </li>
                  ))}
                </ul>
                {plan.monthly === "Contact us" && (
                  <p className="mb-4 text-caption text-[var(--muted)]">
                    Quoted after a demo. No instant checkout.
                  </p>
                )}
              </>
            )}
            <BrandButton href="/contact#demo" secondary={!plan.featured}>
              {plan.monthly === "Contact us"
                ? compact
                  ? "Talk to us"
                  : "Request a demo"
                : "Get started"}{" "}
              {!compact && <ArrowRight size={14} />}
            </BrandButton>
          </article>
        ))}
      </div>
      {compact ? (
        <p className="price-note">
          Prices, plan limits and features are provisional display values and remain configurable.
        </p>
      ) : (
        <p className="price-note">
          Displayed prices, plan limits and feature availability are provisional and configurable.
          Final subscription terms require client approval. Annual pricing is a display estimate
          only.
        </p>
      )}
    </section>
  );
}

function PricingPage() {
  return (
    <>
      <PricingCards />
      <section className="bg-[#05131f] px-5 py-14">
        <div className="mx-auto max-w-[852px]">
          <h2 className="mb-6 font-[family-name:var(--font-display)] text-section-title font-semibold tracking-[-0.04em]">
            Questions, answered plainly.
          </h2>
          {[
            [
              "Are these prices final?",
              "No. The displayed plans and prices are provisional. Final pricing and plan limits are agreed before subscriptions are enabled.",
            ],
            [
              "Does ECOMPEE decide if a document is legally compliant?",
              "No. Document review and metadata entry are manual. ECOMPEE records the team's decision; it does not provide legal compliance verification.",
            ],
            [
              "Can subcontractors upload without an account?",
              "The MVP is designed for secure, scoped and expiring document links, without separate subcontractor login accounts.",
            ],
            [
              "What happens when a document expires?",
              "The team can see its status and prepare for reminders. Reminder delivery and retention settings require backend integration.",
            ],
          ].map(([question, answer]) => (
            <details
              key={question}
              className="group mb-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-body-small [&::-webkit-details-marker]:hidden">
                {question}
                <Plus
                  size={15}
                  className="shrink-0 text-[var(--accent)] transition-transform group-open:rotate-45 motion-reduce:transition-none"
                />
              </summary>
              <p className="px-4 pb-4 text-body-small leading-5 text-[var(--muted)]">{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="public-section centered-cta">
        <h2>Need a managed rollout?</h2>
        <p>Tell us about your trades, teams and current document process.</p>
        <BrandButton href="/contact#demo">
          Request a demo <ArrowRight size={15} />
        </BrandButton>
      </section>
    </>
  );
}

function ContactPage() {
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const nextErrors: Record<string, string> = {};
    if (String(data.get("name") ?? "").trim().length < 2) nextErrors.name = "Enter your name.";
    if (String(data.get("company") ?? "").trim().length < 2)
      nextErrors.company = "Enter your company name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.get("email") ?? "")))
      nextErrors.email = "Enter a valid work email.";
    if (data.get("consent") !== "on")
      nextErrors.consent = "Consent is required before we can contact you.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setSent(true);
  }
  const fieldClass =
    "mt-2 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body font-normal normal-case tracking-normal text-[var(--foreground)]";
  const labelClass =
    "block text-body-small font-semibold uppercase tracking-[0.12em] text-[var(--muted)]";
  return (
    <div className="mx-auto w-[calc(100%-40px)] max-w-[1052px] pt-14 pb-20 sm:w-[calc(100%-80px)]">
      <section className="max-w-[600px]">
        <p className="eyebrow">Contact</p>
        <h1 className="text-hero">
          Request a demo of ECOMPEE.
        </h1>
        <p className="mt-5 text-body leading-6 text-[var(--muted)]">
          Tell us a little about your contractor business and we will walk through requests,
          reviews, expiries and reporting with realistic evidence.
        </p>
      </section>
      <section className="mt-12 grid items-start gap-3 md:grid-cols-[1.3fr_1fr]">
        <form
          id="demo"
          className="scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7"
          noValidate
          onSubmit={submit}
        >
          <h2 className="font-[family-name:var(--font-display)] text-card-title font-semibold">
            {sent ? "Demo request previewed" : "Request a demo"}
          </h2>
          <p className="mt-2 text-body-small leading-5 text-[var(--muted)]">
            {sent
              ? "No message was sent or stored. This form is a preview."
              : "Preview only: no details are sent or stored yet."}
          </p>
          {!sent && (
            <>
              <div className="mt-5 grid gap-x-4 gap-y-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Full name
                  <Input
                    className={fieldClass}
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "contact-name-error" : undefined}
                  />
                  {errors.name && (
                    <small id="contact-name-error" className="field-error" role="alert">
                      {errors.name}
                    </small>
                  )}
                </label>
                <label className={labelClass}>
                  Company
                  <Input
                    className={fieldClass}
                    name="company"
                    autoComplete="organization"
                    required
                    aria-invalid={!!errors.company}
                    aria-describedby={errors.company ? "contact-company-error" : undefined}
                  />
                  {errors.company && (
                    <small id="contact-company-error" className="field-error" role="alert">
                      {errors.company}
                    </small>
                  )}
                </label>
                <label className={labelClass}>
                  Work email
                  <Input
                    className={fieldClass}
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "contact-email-error" : undefined}
                  />
                  {errors.email && (
                    <small id="contact-email-error" className="field-error" role="alert">
                      {errors.email}
                    </small>
                  )}
                </label>
                <label className={labelClass}>
                  Phone
                  <Input className={fieldClass} name="phone" type="tel" autoComplete="tel" />
                </label>
                <label className={labelClass}>
                  Team size
                  <select className={fieldClass} name="teamSize" defaultValue="1–10">
                    <option>1–10</option>
                    <option>11–50</option>
                    <option>51–100</option>
                    <option>101+</option>
                  </select>
                </label>
                <label className={labelClass}>
                  Plan interest
                  <select className={fieldClass} name="plan" defaultValue="Not sure yet">
                    <option>Not sure yet</option>
                    <option>Starter</option>
                    <option>Professional</option>
                    <option>Enterprise</option>
                  </select>
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  What would you like to solve?
                  <textarea
                    className={`${fieldClass} min-h-[100px] resize-y py-3`}
                    name="message"
                    placeholder="Trades, number of subcontractors, current document process..."
                  />
                </label>
              </div>
              <label className="mt-4 flex items-start gap-2 text-body-small leading-5 text-[var(--muted)]">
                <input
                  className="mt-1 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                  type="checkbox"
                  name="consent"
                  required
                  aria-invalid={!!errors.consent}
                  aria-describedby={errors.consent ? "contact-consent-error" : undefined}
                />
                I consent to ECOMPEE using these details to respond to my demo request.
              </label>
              {errors.consent && (
                <small id="contact-consent-error" className="field-error" role="alert">
                  {errors.consent}
                </small>
              )}
              <Button type="submit" size="lg" className="mt-3">
                Request a demo <ArrowRight size={15} />
              </Button>
            </>
          )}
        </form>
        <aside className="grid gap-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-card-title font-semibold">What the demo covers</h2>
            <ul className="mt-4 divide-y divide-[var(--border)]">
              {[
                "Subcontractor and worker evidence in one workspace",
                "Secure upload links and the review queue",
                "Expiry reminders and next actions",
                "Reports, roles and workspace isolation",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 py-2.5 text-body-small text-[var(--muted)]"
                >
                  <Check size={14} className="shrink-0 text-[var(--accent)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[rgb(112_240_0_/_18%)] bg-[#0b2522] p-4">
            <h2 className="text-card-title font-semibold">Already have a workspace?</h2>
            <p className="mt-2 text-body-small text-[var(--muted)]">
              Sign in to continue with your contractor dashboard.
            </p>
            <Link
              className="mt-2 inline-flex items-center gap-1 text-body-small font-semibold text-[var(--accent)]"
              href="/login"
            >
              Log in <ArrowRight size={13} />
            </Link>
          </div>
          <p className="text-metadata leading-4 text-[var(--muted)]">
            ECOMPEE tracks evidence and review decisions. It does not provide legal advice or
            certify compliance.
          </p>
        </aside>
      </section>
    </div>
  );
}
function MarketingLayout({ active, children }: { active: string; children: ReactNode }) {
  return (
    <div className="marketing-site">
      <PublicHeader active={active} />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}

export function MarketingHomePage() {
  return <MarketingLayout active="/"><HomePage /></MarketingLayout>;
}

export function MarketingFeaturesPage() {
  return <MarketingLayout active="/features"><FeaturesPage /></MarketingLayout>;
}

export function MarketingHowItWorksPage() {
  return <MarketingLayout active="/how-it-works"><HowItWorksPage /></MarketingLayout>;
}

export function MarketingPricingPage() {
  return <MarketingLayout active="/pricing"><PricingPage /></MarketingLayout>;
}

export function MarketingContactPage() {
  return <MarketingLayout active="/contact"><ContactPage /></MarketingLayout>;
}

export function PreviewLink() {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <Link className="preview-link" href="/dev-preview">
      Development preview <ArrowUpRight size={13} />
    </Link>
  );
}
