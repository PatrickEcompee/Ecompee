"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  CircleCheck,
  GraduationCap,
  Mail,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { PageHeading, documentPanel } from "@/frontend/features/workspace/documents-overview";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { sendTrainingEnquiry, type SentTrainingEnquiry } from "@/frontend/services/training";
import { otherTrainingCourse, trainingCourses } from "@/shared/constants/training-courses";
import { trainingEnquiryInputSchema } from "@/shared/validations/training";
import { cn } from "@/shared/utils/cn";

type Field =
  | "course"
  | "otherCourse"
  | "company"
  | "contactName"
  | "email"
  | "phone"
  | "location"
  | "traineeCount";

const label =
  "text-muted block pb-1.5 text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase";
const control =
  "border-foreground/10 bg-foreground/[0.04] text-foreground placeholder:text-foreground/35 focus:border-accent h-[41.333px] w-full rounded-xl border-[0.667px] px-3.5 text-[14px] outline-none";
const steps: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Mail,
    title: "Email enquiry",
    text: "Your details are passed to All Action Safety as an enquiry.",
  },
  {
    icon: Phone,
    title: "Follow-up outside the app",
    text: "All Action Safety will contact you directly to discuss dates and availability.",
  },
  {
    icon: GraduationCap,
    title: "No booking marketplace",
    text: "There is no provider selection, course calendar, attendance tracking or training portal in this MVP.",
  },
];

function TextField({
  id,
  name,
  value,
  error,
  onChange,
  type = "text",
  placeholder,
  className,
}: {
  id: Field;
  name: string;
  value: string;
  error?: string;
  onChange: (field: Field, value: string) => void;
  type?: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={`training-${id}`} className={label}>
        {name}
      </label>
      <input
        id={`training-${id}`}
        type={type}
        value={value}
        min={type === "number" ? 1 : undefined}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `training-${id}-error` : undefined}
        onChange={(event) => onChange(id, event.target.value)}
        className={cn(control, error && "border-[#f0736b]")}
      />
      {error && (
        <p id={`training-${id}-error`} className="pt-1 text-[11px] leading-[16.5px] text-[#f0736b]">
          {error}
        </p>
      )}
    </div>
  );
}

function Confirmation({
  result,
  onReset,
}: {
  result: SentTrainingEnquiry["enquiry"];
  onReset: () => void;
}) {
  return (
    <div className="flex justify-center py-6">
      <div
        role="status"
        className={cn(documentPanel, "flex w-full max-w-[672px] flex-col items-center p-8")}
      >
        <span className="text-accent flex size-14 items-center justify-center rounded-2xl">
          <CircleCheck size={24} aria-hidden="true" />
        </span>
        <h1 className="text-foreground pt-4 text-center font-[family-name:var(--font-display)] text-[20px] leading-7 font-semibold tracking-[-0.4px]">
          Training enquiry received
        </h1>
        <p className="text-muted max-w-[448px] pt-2 text-center text-[14px] leading-5">
          Thank you. All Action Safety will follow up outside the app using the contact details
          provided.
        </p>
        <dl className="border-foreground/[0.06] bg-foreground/[0.03] mt-5 w-full space-y-1 rounded-xl border-[0.667px] p-3 text-[11px] leading-[16.5px]">
          {[
            ["Course", result.course],
            ["Company", result.company],
            ["Trainees", String(result.traineeCount)],
          ].map(([term, value]) => (
            <div key={term} className="flex gap-1">
              <dt className="text-foreground">{`${term}: `}</dt>
              <dd className="text-muted">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-muted pt-5 text-center text-[10px] leading-[15px]">
          This is an email enquiry only. No booking, provider selection, calendar or attendance
          tracking is included.
        </p>
        <button
          type="button"
          onClick={onReset}
          className="border-foreground/10 bg-foreground/[0.06] text-foreground mt-5 inline-flex h-10 items-center gap-2 rounded-xl border-[0.667px] px-4 text-[14px] leading-5 font-semibold"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Send another enquiry
        </button>
      </div>
    </div>
  );
}

export function TrainingEnquiry({
  organizationId,
  basePath,
}: {
  organizationId: string;
  basePath: string;
}) {
  const searchParams = useSearchParams();
  const { state } = useWorkspaceState();
  const subcontractorId = searchParams.get("subcontractor") ?? undefined;
  const workerId = searchParams.get("worker") ?? undefined;
  const subcontractor = state.subcontractors.find((item) => item.id === subcontractorId);
  const worker = state.workers.find((item) => item.id === workerId);
  const initial = {
    course: trainingCourses[0] as string,
    otherCourse: "",
    company: subcontractor?.name ?? "",
    contactName: "",
    email: "",
    phone: "",
    location: "",
    traineeCount: "1",
  };
  const [values, setValues] = useState<Record<Field, string>>(initial);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SentTrainingEnquiry["enquiry"] | null>(null);

  const company = values.company || subcontractor?.name || "";
  const back = worker
    ? { href: `${basePath}/workers/${worker.id}`, label: "Workers" }
    : subcontractor
      ? { href: `${basePath}/subcontractors/${subcontractor.id}`, label: "Subcontractors" }
      : { href: basePath, label: "Overview" };

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const parsed = trainingEnquiryInputSchema.safeParse({
      ...values,
      company,
      consent,
      subcontractorId: subcontractor?.id,
      workerId: worker && subcontractor ? worker.id : undefined,
    });
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        if (field in values && !next[field]) next[field] = issue.message;
        else if (!(field in values)) setFormError(issue.message);
      }
      setErrors(next);
      return;
    }
    setSubmitting(true);
    try {
      const sent = await sendTrainingEnquiry(organizationId, parsed.data);
      setResult(sent.enquiry);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "The enquiry could not be sent. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (result)
    return (
      <Confirmation
        result={result}
        onReset={() => {
          setResult(null);
          setValues({ ...initial, company });
          setConsent(false);
        }}
      />
    );

  return (
    <>
      <Link
        href={back.href}
        className="text-muted inline-flex items-center gap-1.5 text-[11px] leading-[16.5px]"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        {back.label}
      </Link>
      <div className="pt-4">
        <PageHeading
          eyebrow="Training support"
          title="Arrange training"
          description="Send an email enquiry for missing or expiring training records. All Action Safety will follow up outside the app."
        />
      </div>

      <div className="grid items-start gap-3 pt-4 lg:grid-cols-[567fr_405fr]">
        <section className={documentPanel}>
          <div className="px-5 pt-5 pb-3">
            <h2 className="text-foreground font-[family-name:var(--font-display)] text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px]">
              Training enquiry
            </h2>
            <p className="text-muted pt-0.5 text-[12px] leading-[19.5px]">
              {worker
                ? `For ${worker.name} · ${worker.company}`
                : subcontractor
                  ? `For ${subcontractor.name}`
                  : "MVP email enquiry only"}
            </p>
          </div>
          <form noValidate onSubmit={submit} className="px-5 pb-5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="training-course" className={label}>
                  Course
                </label>
                <span className="relative block">
                  <select
                    id="training-course"
                    value={values.course}
                    onChange={(event) => change("course", event.target.value)}
                    className={cn(control, "h-[40.667px] appearance-none pr-9 pl-[18px]")}
                  >
                    {trainingCourses.map((course) => (
                      <option key={course} value={course}>
                        {course}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className="text-foreground pointer-events-none absolute top-1/2 right-4 -translate-y-1/2"
                  />
                </span>
              </div>
              {values.course === otherTrainingCourse && (
                <TextField
                  id="otherCourse"
                  name="Course name"
                  value={values.otherCourse}
                  error={errors.otherCourse}
                  onChange={change}
                  placeholder="Enter the course you need"
                  className="sm:col-span-2"
                />
              )}
              <TextField
                id="company"
                name="Company"
                value={company}
                error={errors.company}
                onChange={change}
              />
              <TextField
                id="contactName"
                name="Contact name"
                value={values.contactName}
                error={errors.contactName}
                onChange={change}
              />
              <TextField
                id="email"
                name="Email"
                type="email"
                value={values.email}
                error={errors.email}
                onChange={change}
              />
              <TextField
                id="phone"
                name="Phone"
                type="tel"
                value={values.phone}
                error={errors.phone}
                onChange={change}
              />
              <TextField
                id="location"
                name="Location"
                value={values.location}
                error={errors.location}
                onChange={change}
                placeholder="Site or training location"
              />
              <TextField
                id="traineeCount"
                name="Trainee count"
                type="number"
                value={values.traineeCount}
                error={errors.traineeCount}
                onChange={change}
              />
            </div>
            <label className="flex items-start gap-2 pt-3.5">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="accent-accent mt-0.5 size-[13px] shrink-0"
              />
              <span className="text-muted text-[10px] leading-[15px]">
                I consent to ECOMPEE and All Action Safety using these details to respond to this
                training enquiry. I understand this is an enquiry, not a booking.
              </span>
            </label>
            {formError && (
              <p role="alert" className="pt-3 text-[12px] leading-[18px] text-[#f0736b]">
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={!consent || submitting}
              className="bg-accent text-accent-foreground mt-3.5 inline-flex h-10 items-center justify-center rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)] disabled:opacity-40"
            >
              {submitting ? "Sending…" : "Send training enquiry"}
            </button>
          </form>
        </section>

        <div>
          <section className={documentPanel}>
            <h2 className="text-foreground px-5 pt-5 pb-3 font-[family-name:var(--font-display)] text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px]">
              How this works
            </h2>
            <ul className="space-y-3 px-5 pb-5">
              {steps.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-2.5">
                  <span className="border-foreground/[0.06] bg-foreground/[0.04] text-accent flex size-7 shrink-0 items-center justify-center rounded-2xl border-[0.667px]">
                    <Icon size={14} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="text-foreground block text-[11px] leading-[16.5px] font-semibold">
                      {title}
                    </span>
                    <span className="text-muted block text-[10px] leading-[16.25px]">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-foreground/70 mt-3 rounded-xl border-[0.667px] border-[#e8b23a]/25 bg-[#e8b23a]/[0.07] px-4 py-3 text-[10px] leading-[16.25px]">
            Training requirements shown elsewhere in ECOMPEE are editable examples. Confirm the
            correct course and level with a qualified adviser.
          </p>
        </div>
      </div>
    </>
  );
}
