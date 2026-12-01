import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, HardHat, MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  description: "We couldn't find that ECOMPEE page. Head back to the homepage or get in touch.",
};

export default function NotFound() {
  return (
    <main className="bg-background text-foreground relative flex min-h-svh flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgb(112_240_0/8%),transparent_55%)]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8 lg:px-12">
        <Link href="/" aria-label="ECOMPEE home" className="w-36 sm:w-40">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE — Let’s Make It Easy"
            width={1700}
            height={400}
            priority
            className="h-auto w-full"
          />
        </Link>
        <Link
          href="/contact"
          className="text-muted hover:text-foreground focus-visible:outline-accent inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Get help <ArrowUpRight aria-hidden="true" size={15} />
        </Link>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-5 pt-8 pb-16 sm:px-8 sm:pb-20 lg:grid-cols-[1fr_0.9fr] lg:gap-20 lg:px-12 lg:py-16">
        <div className="max-w-xl">
          <div className="border-border bg-surface/80 text-muted mb-7 inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold tracking-[0.14em] uppercase">
            <span className="bg-accent size-1.5 rounded-full shadow-[0_0_12px_var(--accent)]" />
            Error 404 <span className="text-border">/</span> Off the plan
          </div>
          <h1 className="font-display text-[clamp(3.25rem,8vw,6rem)] leading-[0.98] font-semibold tracking-[-0.065em]">
            This page is <span className="text-accent">off-site.</span>
          </h1>
          <p className="text-muted mt-6 max-w-lg text-base leading-7 sm:text-lg sm:leading-8">
            The link may be out of date, or the page may have moved. Let’s get you back to the right
            place.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="bg-accent text-accent-foreground focus-visible:outline-accent inline-flex h-12 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Back to homepage
            </Link>
            <Link
              href="/features"
              className="border-border bg-surface text-foreground hover:bg-surface-raised focus-visible:outline-accent inline-flex h-12 items-center gap-2 rounded-xl border px-5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Explore ECOMPEE <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <p className="text-muted mt-7 text-sm">
            Need a hand?{" "}
            <Link
              href="/contact"
              className="text-foreground decoration-accent/70 hover:decoration-accent font-medium underline underline-offset-4"
            >
              Contact our team
            </Link>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[34rem] lg:justify-self-end">
          <div
            aria-hidden="true"
            className="border-accent/10 absolute -inset-5 rounded-[2rem] border"
          />
          <div className="border-border bg-surface relative overflow-hidden rounded-[1.5rem] border shadow-2xl shadow-black/20">
            <div className="border-border flex items-center justify-between border-b px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
                  <HardHat aria-hidden="true" size={21} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Project directory</p>
                  <p className="text-muted mt-0.5 text-xs">Checking the site plan</p>
                </div>
              </div>
              <MapPin aria-hidden="true" className="text-muted" size={18} />
            </div>

            <div className="relative isolate grid min-h-[17rem] place-items-center overflow-hidden bg-[linear-gradient(135deg,rgb(10_31_51),rgb(6_22_38))] px-6 py-9 sm:min-h-[20rem]">
              <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 [background-image:linear-gradient(rgb(169_186_199/14%)_1px,transparent_1px),linear-gradient(90deg,rgb(169_186_199/14%)_1px,transparent_1px)] [background-size:28px_28px] opacity-25"
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 440 250"
                fill="none"
                className="text-accent/25 absolute inset-0 size-full"
              >
                <path
                  d="M31 193h87V61h101v47h78V40h111v153h-88v-46h-92v46H31Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <path
                  d="M118 193v-48h46v48m55-85h78m-78 27h38m-38 27h38m41-74V40m43 153v-64h44v64"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <circle cx="219" cy="61" r="4" fill="currentColor" />
                <circle cx="297" cy="108" r="4" fill="currentColor" />
                <circle cx="341" cy="129" r="4" fill="currentColor" />
              </svg>
              <div className="relative text-center">
                <p className="font-display text-foreground/[0.07] text-[clamp(6rem,17vw,10rem)] leading-none font-semibold tracking-[-0.09em]">
                  404
                </p>
                <div className="absolute inset-0 grid place-items-center">
                  <span className="border-accent/25 bg-background/90 font-display text-accent rounded-2xl border px-5 py-3 text-3xl font-semibold tracking-[-0.05em] shadow-xl shadow-black/20 sm:text-4xl">
                    Not found
                  </span>
                </div>
              </div>
              <div className="text-muted/80 absolute bottom-4 left-5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] uppercase sm:bottom-5 sm:left-6">
                <span className="bg-accent size-1.5 rounded-full" />
                Site plan · ECOMPEE
              </div>
              <span className="border-border/80 bg-background/70 text-muted absolute top-4 right-5 rounded-md border px-2 py-1 font-mono text-[10px] tracking-widest sm:top-5 sm:right-6">
                53°20′N · 6°16′W
              </span>
            </div>

            <div className="border-border text-muted flex items-center justify-between gap-4 border-t px-5 py-4 text-xs sm:px-6">
              <span>We couldn’t locate this address.</span>
              <Link
                href="/"
                className="text-foreground hover:text-accent shrink-0 font-semibold transition"
              >
                Return to safety <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-border/70 text-muted relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 border-t px-5 py-5 text-xs sm:px-8 lg:px-12">
        <span>ECOMPEE · Let’s make it easy.</span>
        <Link href="/contact" className="hover:text-foreground transition">
          Contact support
        </Link>
      </footer>
    </main>
  );
}
