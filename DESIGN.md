---
version: alpha
name: ECOMPEE
description: "Evidence and compliance workflows for construction teams, shaped by the approved ECOMPEE Figma design."
colors:
  navy: "#061626"
  deep-surface: "#061728"
  surface: "#0A1F33"
  raised-surface: "#0A2033"
  border: "#1F3647"
  green: "#70F000"
  white: "#FFFFFF"
  body: "#A9BAC7"
typography:
  sans:
    fontFamily: "Plus Jakarta Sans Variable, Arial, sans-serif"
  display:
    fontFamily: "Sora Variable, Arial, sans-serif"
  roles:
    hero: { size: "clamp(2.75rem, 4.8vw, 4rem)", weight: 600, lineHeight: 1.06 }
    page-title: { size: "clamp(1.75rem, 3.1vw, 2.5rem)", weight: 600, lineHeight: 1.12 }
    dashboard-title: { size: "clamp(1.75rem, 2vw, 2rem)", weight: 600, lineHeight: 1.2 }
    kpi: { size: "clamp(1.75rem, 2vw, 2rem)", weight: 600, lineHeight: 1.15 }
    section-title: { size: "clamp(1.5rem, 2.5vw, 2rem)", weight: 600, lineHeight: 1.2 }
    subheading: { size: "1.25rem", weight: 600, lineHeight: 1.3 }
    card-title: { size: "1rem", weight: 600, lineHeight: 1.35 }
    body: { size: "0.9375rem", weight: 400, lineHeight: 1.6 }
    body-small: { size: "0.8125rem", weight: 400, lineHeight: 1.5 }
    navigation: { size: "0.875rem", weight: 500, lineHeight: 1.4 }
    tab: { size: "0.8125rem", weight: 500, lineHeight: 1.3 }
    filter: { size: "0.8125rem", weight: 500, lineHeight: 1.35 }
    chip: { size: "0.6875rem", weight: 600, lineHeight: 1.2 }
    button: { size: "0.875rem", weight: 600, lineHeight: 1.25 }
    label: { size: "0.8125rem", weight: 500, lineHeight: 1.4 }
    input: { size: "0.875rem", weight: 400, lineHeight: 1.4 }
    table-heading: { size: "0.6875rem", weight: 600, lineHeight: 1.3, letterSpacing: "0.04em" }
    table: { size: "0.8125rem", weight: 400, lineHeight: 1.45 }
    footer-heading: { size: "0.75rem", weight: 600, lineHeight: 1.4, letterSpacing: "0.08em" }
    footer: { size: "0.8125rem", weight: 400, lineHeight: 1.55 }
    caption: { size: "0.6875rem", weight: 500, lineHeight: 1.4 }
    metadata: { size: "0.75rem", weight: 400, lineHeight: 1.4 }
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
spacing:
  page-max: "77.5rem"
  public-section: "5rem"
  dashboard-gutter: "1.5rem"
  dashboard-sidebar: "15.625rem"
  dashboard-header: "4rem"
  dashboard-control: "2.5rem"
  dashboard-compact-control: "2.25rem"
  dashboard-nav-item: "2.75rem"
  dashboard-icon: "1rem"
  dashboard-card-padding: "1.125rem"
  dashboard-card-gap: "0.75rem"
components:
  button: {}
  card: {}
  dialog: {}
  table: {}
  input: {}
---

# ECOMPEE design system

## Overview

### Creative North Star

Construction evidence on a live site: the high-visibility vest supplies the electric green accent, while the dark navy surfaces keep dense compliance information calm and legible. The visual reference is the approved ECOMPEE Figma file, not a generic SaaS dashboard.

### Product context and register

- **Audience and primary job:** Irish contractors and reviewers collecting, checking and tracking subcontractor and worker evidence.
- **Target market:** Irish construction MVP; show live records only when connected to their service.
- **Locales:** English (Ireland), with EUR formatting and Europe/Dublin dates where dates are displayed.
- **Usage scene:** Frequent desktop administration with tablet and phone access on construction sites.
- **Register:** Hybrid. Public routes use the photographic brand presentation; authenticated workspace routes prioritize dense, scannable operations.
- **Memorable signature:** A restrained electric-green decision accent against deep navy.
- **Restraint:** No decorative gradients, unrelated accent colours or dashboard metrics without a connected source.
- **Anti-references:** Generic white SaaS dashboards, neon-on-black decoration, and fake product activity presented as live customer data.
- **Token ownership:** Existing Tailwind v4 CSS variables in `src/app/globals.css` are canonical; this file documents the approved values. CSS variables feed `@theme inline` and shared primitives.

## Colors

Dark navy `#061626` is the page base; `#061728` and `#0A1F33` are the deeper and card surfaces; `#0A2033` is a raised surface; `#1F3647` marks borders; `#70F000` marks the primary action and positive state; white is used for primary text and `#A9BAC7` for secondary text. Statuses retain distinct semantic warning and danger colours. The existing light theme remains available for accessibility and preview; the dark Figma theme is the default.

## Typography

Use Sora Variable for display and heading roles and Plus Jakarta Sans Variable for body text, forms and data. Public pages use the display and page-title roles; dashboard page headings use `text-dashboard-title` (28–32px) and KPI values use `text-kpi` (28–32px). The runtime source of truth is the typography utility and size variables in `src/app/globals.css`; use matching Tailwind classes such as `text-page-title`, `text-dashboard-title`, `text-body`, `text-chip` and `text-table`. Keep compact, readable table headings and metadata, with sentence case labels. Keep numerals tabular where practical. Font files are bundled locally.

## Layout

Public content uses a centered 1240px maximum width and wide section spacing. The public header is 72px tall. Dashboard navigation uses a 250px desktop rail and a 64px header, switching to a drawer below 1024px; dashboard controls, card padding and gaps use the shared compact sizing tokens. Content has a 24px desktop gutter and collapses to one column on mobile. Avoid horizontal viewport overflow; transform large tables into scrollable containers.

## Elevation and shapes

Use tonal surfaces and thin navy-blue borders for hierarchy; reserve blur for the public sticky header and dialog overlays. Use 8–20px radii, with smaller radii on dense data controls. Avoid shadows unless required to separate an overlay.

## Components

Primary buttons use electric green with navy text. Secondary actions use a raised surface and border. Focus uses a visible green ring. Forms show inline errors, preserve values, and use associated labels. Dialogs are app-owned Radix dialogs. Status badges always show text as well as colour. Tables use clear row boundaries and support responsive overflow. Recharts is deferred unless the dependency is available; charts must use the same connected records as their tables.

## Iconography and motion

Use Lucide React outline icons at 16–20px, matching the small interface controls in Figma. Motion is limited to menu/dialog transitions and status feedback; honor reduced-motion preferences.

## Content

Use direct operational labels: Request, Review, Accept, Reject, Archive, and Save changes. The Figma's plan prices are marked provisional and never trigger a payment. Training is an enquiry to All Action Safety, not a booking. Document acceptance is a manual review decision, not a statement of legal compliance.
