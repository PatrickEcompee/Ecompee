# ECOMPEE

> **Scope authority notice — 1 December 2026:** This guide is retained as historical business/domain background. Its original implementation choices and scope statements are superseded where they conflict with the [ECOMPEE V1 Master Specification](./V1_MASTER_SPECIFICATION.md). In particular, MongoDB is selected, guided CSV/Excel import and the expiry calendar are in V1, and plan limits are centrally configurable without a V1 admin editing UI. Use the [Post V1 and Pre V2 Roadmap](./POST_V1_PRE_V2_ROADMAP.md) for deferred candidates.

**CONFIDENTIAL • ECOMPEE**

LET’S MAKE IT EASY

## Developer Implementation Guide

Domain Primer, Functional Modules, Acceptance & V2 Roadmap

INTERNAL DELIVERY HANDBOOK | FROM ZERO DOMAIN KNOWLEDGE

| PROJECT            | IMPLEMENTATION POSITION                                            |
| ------------------ | ------------------------------------------------------------------ |
| Product            | ECOMPEE — originally named Certivo, later Subviq                  |
| Primary market     | Ireland: construction contractors and subcontractors               |
| Delivery structure | Phase 1: full Figma design; Phase 2: four engineering milestones   |
| Delivery window    | Estimated 8–10 weeks, subject to feedback and access dependencies |
| After go-live      | Two months of MVP bug fxi es / technical maintenance               |
| Follow-on modules  | Training coordination and managed compliance administration are V2 |

Prepared for ECOMPEE Development Team | 18 November 2026 | Version 3.0

Purpose: explain the business and terminology from first principles, then give a step-by-step build plan, examples, module outputs, timelines, testing criteria, handover and support responsibilities.

Working basis: ECOMPEE business specification, 17 November branding/UX brief and the agreed MVP delivery scope. This is the developer handoff edition. Commercial information and project billing arrangements are intentionally omitted.

## START HERE | Domain primer for a developer new to compliance SaaS

Read this onboarding first. You do not need any construction-industry background to understand the product. This section defines the business, explains what happens on each screen, and gives realistic examples for coding and test data.

### A. What problem are we solving?

In construction, a contractor hires other companies or people (subcontractors) to do specific work. Before and during that work, the contractor wants copies of important records: insurance policies, safety training certificates, trade qualifications and similar evidence. These records arrive by email, expire on different dates and require someone to review them. ECOMPEE replaces the spreadsheet/email chase with one organised system.

Five-year-old explanation: imagine a school teacher checking whether every pupil brought the correct permission slips. ECOMPEE is the digital checklist. It asks for missing papers, stores uploaded papers, shows which ones still need checking, and reminds people before a paper expires. A teacher still decides whether the paper is good enough; the app does not make a legal decision.

Example: Greenfield Construction is hiring BrightSpark Electrical. Greenfield needs an insurance document for BrightSpark and a safety training certificate for worker Sam. Instead of asking separately by email and keeping a spreadsheet, Greenfield creates BrightSpark in ECOMPEE and sends a secure request link. BrightSpark uploads the documents, Greenfield reviews them, and ECOMPEE watches their expiry dates.

### B. Who is who? Do not mix the roles

- ECOMPEE platform owner (Patrick): owns the SaaS business; supervises customer accounts, subscription states, common templates and platform operations. This is the platform-wide admin, not a contractor company.
- Contractor / company admin: a paying customer organisation, e.g. Greenfield Construction. Can add its own staff, subcontractors, workers, checklists and uploaded files; can approve its own documents and see only its own data.
- Contractor staff reviewer: an invited user working inside Greenfield who can review only what their role allows. They cannot see another company’s files or platform-wide owner settings.
- Subcontractor: BrightSpark Electrical, supplying work or services to Greenfield. In MVP they do not create a separate ECOMPEE login; they receive a secure, time-limited request link and upload specified files.
- Worker: Sam, a person belonging to BrightSpark. A worker may have their own training certificate; the company BrightSpark may have an insurance policy. These are different records and should be attached to different owners.
- All Action Safety: separate training business owned by Patrick. Receives a consent-based training enquiry by email. In MVP it does NOT get a training-booking portal or manage training schedules inside ECOMPEE.
- Tenant: the technical word for each separate contractor customer organisation. Greenfield and another customer, Harbour Builders, are two tenants; records must never leak between them.

### C. Key words you will see in the UI and database

- Requirement / checklist item = something a contractor asks for, such as “Public liability insurance” or “Safety certificate for the worker.” A requirement is not the uploaded file itself.
- Evidence / document = the actual uploaded PDF or image submitted against a requirement. One requirement may need replacement files over time.
- Request = the outgoing email and secure upload link asking the subcontractor to submit missing evidence.
- Submission = one upload attempt. Newly submitted evidence is Awaiting Review until an authorised human checks it.
- Accepted / rejected = human review outcome. An accepted document can later become Expiring or Expired when its date approaches/passes. Rejected means “upload a better replacement,” ideally with a reason.
- Expiry date = last valid date recorded for that evidence, if applicable. Not all documents expire; model a true no-expiry option.
- Template = reusable set of document requirements, optionally based on work activity or trade. A contractor may adjust the template for its actual work.
- Trade / activity = type of work, e.g. electrician, roofing, maintenance. These tags help recommend checklists; they do not provide an automatic legal judgement.
- Stripe subscription = the company’s recurring access to ECOMPEE. The payment/plan state belongs to the company, not to a subcontractor’s individual upload.
- Audit history = a log of who sent, uploaded, reviewed or changed something and when. Do not silently overwrite important review decisions.

### D. One complete worked example — use this for the demo

1. Greenfield Construction signs up, chooses an enabled subscription plan and enters its private contractor dashboard. Its user sees no BrightSpark record yet.
2. Greenfield adds BrightSpark Electrical as a subcontractor company with an email and work activity “Electrical”. It optionally adds worker Sam to BrightSpark.
3. Greenfield selects two illustrative requirements: “Company liability insurance” against BrightSpark and “Safety training certificate” against Sam. These are examples, not verified legal obligations.
4. Greenfield presses “Request Documents”. ECOMPEE emails BrightSpark one secure request link. The page has no subcontractor password screen.
5. BrightSpark opens the link on a phone. It uploads an insurance PDF and Sam’s certificate image. The UI shows each item as received / Awaiting Review.
6. A Greenfield reviewer opens the queue, checks the uploaded evidence and accepts insurance but rejects the unclear certificate with reason “image unreadable”. The dashboard reflects both decisions.
7. BrightSpark follows the request/replacement link, uploads a clearer image. The new upload goes back to Awaiting Review; an authorised reviewer accepts it.
8. Suppose Sam’s training certificate has an expiry date. The system later sends email reminders on 60, 30 and
9. days before expiry and on expiry, avoiding duplicate sends.
10. Because training is expiring, Greenfield sees “Arrange Training”. A form collects course, company, contact, location and trainee count; after consent it sends an email to All Action Safety.
11. All Action Safety contacts Greenfield outside ECOMPEE. There is no booking calendar inside the MVP. Greenfield can export a basic report showing evidence statuses and due dates.
12. Harbour Builders logs into its own tenant. It cannot read BrightSpark or Sam data even if someone manually edits a URL or sends API requests with guessed IDs.

### E. Requirements and status rules — avoid beginner mistakes

- Separate the checklist definition from the file submission. Changing a checklist name must not erase the previously uploaded evidence or audit record.
- Do not auto-approve uploads. A successful upload means Received/Awaiting Review, not Accepted. Only an authorised reviewer may approve or reject.
- Track both evidence lifecycle and expiry. Example: an accepted certificate becomes Expiring as its date approaches; the review event remains in history. A newly uploaded replacement stays Awaiting Review until accepted.
- A missing certificate is not the same as a rejected certificate. Missing means nothing valid has been provided; Rejected means a reviewer saw the supplied version and asked for a correction.
- For non-expiring items, do not generate expiry alerts. For expiring items, store the date and schedule the specified reminder offsets without sending duplicates.
- Maintain strict company isolation throughout. A valid document link must be scoped to a specific request; possession of one link must not expose other documents or customer records.
- A training enquiry is a lead/contact request: send email after consent and confirm delivery/submission. It is not provider selection, paid course booking or attendance tracking.
- The software shows documentation and review states. It must never certify legal compliance or automatically judge whether an insurance limit is legally sufficient. Client-approved human review stays central.

### F. Data objects the backend will probably need

A helpful starting model is: Organisation (tenant) OrganisationUser/Membership SubcontractorCompany → → → Worker Trade/Activity RequirementTemplate AssignedRequirement DocumentRequest/Link → → → → → DocumentSubmission/File ReviewDecision ExpiryReminder/Event TrainingEnquiry AuditEvent. Billing → → → → also needs Plan, Subscription and Stripe event references. Exact tables may differ, but the ownership and access boundaries must remain clear.

Example relationship: organisation Greenfield owns subcontractor BrightSpark; BrightSpark has worker Sam; Sam has a requirement for a certificate; a request link permits only that request’s uploads; a submission stores private file reference and metadata; reviewer decision stores reviewer ID and timestamp; reminder stores the offset and send result. Every relevant object should resolve back to one organisation.

Minimum design rule: each API query and object-storage access must enforce server-side permissions and tenant association. Hiding a menu item in React is not security. Test that company A cannot fetch company B data even when the requested database ID is known.

### G. Work in this order

1. Read the approved scope and branding brief; draw actor journeys and important data relationships. Ask the owner for missing decisions.
2. Build complete Figma views for owner admin, contractor, reviewer, subcontractor mobile upload and the public landing journey. Obtain sign-off.
3. Set up owner-controlled repository, staging, authentication and the tenant model. Prove isolation with two test companies.
4. Add subcontractors, workers and editable requirements. Seed example records and verify company/worker-level evidence is distinct.
5. Build signed request links, private uploads, reviewer queue, expiry reminders and All Action Safety email form. Test the whole journey.
6. Integrate Stripe, reporting, public entry pages and production infrastructure. Run security checks and prepare the operations handover.
7. Demonstrate the final end-to-end scenario to Patrick, fix release blockers, deploy and support agreed post-launch issues.

### H. Non-negotiable engineering checklist

- Every user-facing view is responsive; phone uploads work without a subcontractor account.
- No tenant can query, download, edit or export another tenant’s records or files.
- Private documents have type/size validation; upload tokens expire and cannot be re-scoped.
- Human review includes decision, reason where rejected, identity, timestamp and history.
- Reminder jobs support 60/30/15 days, expiry-day messages, retries and duplicate prevention.
- Training enquiry includes consent, exact required fields and recipient routing; no booking system in MVP.
- Stripe webhook processing is verified, idempotent and linked to the correct company.
- Every milestone has staging/demo evidence; code and assets remain in the client-controlled accounts.
- Client approves Figma before implementation; two months of post-launch bug correction is documented.

## 1 | Implementation overview & scope

ECOMPEE is a multi-tenant B2B software-as-a-service platform helping contractors request, store, review and monitor subcontractor documentation, insurance, qualifications and training certificates from one secure account. The deliverable is a functioning, responsive, production-deployed MVP intended for initial customer validation—not merely a Figma prototype.

The MVP includes company logins and separate dashboards; subcontractor and worker records; editable trade/activity checklists; secure no-login document upload links; review/approval and expiry reminders; basic reporting; ECOMPEE administration; Stripe monthly/annual billing; and a basic All Action Safety “Arrange Training” email-enquiry workflow. Advanced coordination and outsourced administration are V2 modules.

| MEASURE               | IMPLEMENTATION RULE                                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Scope boundary        | All functionality specifei d for MVP must be delivered; two V2 modules remain separate                                           |
| Milestone order       | M1 Design → M2 Core platform → M3 Subcontractors/checklists → M4 Document workfol ws/training enquiry → M5 Billing/QA/deploy |
| Two phases            | Phase 1: editable Figma design \| Phase 2: software implementation and handover                                                  |
| Delivery window       | Indicative 8–10 weeks across the fvi e milestones                                                                               |
| Design approvals      | Client reviews brand direction and signed-of fFigma before coding                                                                |
| Milestone control     | Demo, test and obtain review against stated criteria at each checkpoint                                                          |
| Client ownership      | Owner controls GitHub, Figma, infrastructure, billing/email accounts and commissioned assets                                     |
| Post-launch support   | Two months of defect correction after live release; launch/marketing guidance                                                    |
| External dependencies | Cloud, domain, email and third-party services must be provisioned in client-owned accounts                                       |

### 1.1 Two-phase build structure

Phase 1 is the complete editable Figma/UI/UX design. Phase 2 is the implementation of four development milestones: core SaaS foundation; subcontractors and requirements; document workflows and basic training enquiry; and subscriptions, testing and live deployment. The same five-milestone structure and overall 8–10-week target apply. Build software only from client-approved designs.

### 1.2 What is included now and what waits until V2

- MVP: working multi-tenant ECOMPEE system with contractors, configurable requirements, secure file collection, human review, expiry reminders, reports, Stripe subscriptions, owner administration, and basic All Action Safety email enquiries.
- V2 module A: advanced Training & Certification Coordination, including staff coordination, provider selection, booking and completion progress; delivery estimate around 2 weeks once separately approved.
- V2 module B: Managed Compliance Administration, with staff queues limited to assigned customer organisations, document chasing and customer reports; delivery estimate around 3 weeks once separately approved.
- The design must allow future industries and jurisdictions, but must not silently include V2 functionality, AI legal decisions, a training booking marketplace, complex site operations or custom enterprise integrations in the MVP.

## 2 | Product vision, audiences and success measures

The initial focus is Irish construction and contracting, but the data model, branding and checklist system should not be hard-coded to a single trade or industry. Future sectors flagged by the client include manufacturing and engineering, facilities management, property management, hospitality, logistics and maintenance services. Geographic expansion may later include the UK, UAE and other international markets.

### 2.1 Primary roles

| ROLE                                    | MVP ABILITIES & LIMITS                                                                                                                                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ECOMPEE Owner / Super Admin             | Manage tenant accounts, company statuses, users/roles, plans, requirement templates, reminder defaults, enquiries, audit/operational overview. Customer document access only through authorised, logged actions. |
| Contractor / Company Admin              | Self-register and manage own private workspace, staf,f subcontractors, workers, templates, uploads, reviews, alerts, reports and subscription.                                                                   |
| Contractor Staff / Reviewer             | Restricted, company-scoped access to assigned documentation work and approvals according to role permissions.                                                                                                    |
| Subcontractor / Worker                  | No portal account required in MVP. Open scoped, time- limited request link and submit only the requested files; view pending/received status.                                                                    |
| All Action Safety contact               | Receives consented training enquiry by email; subsequent booking handled outside MVP.                                                                                                                            |
| Managed-service staff / provider portal | Not MVP: assigned-customer staff queues, multi- provider coordination and managed-service reporting are introduced in V2.                                                                                        |

### 2.2 Definition of successful launch

- A company can self-register, subscribe to an available plan and log into its own workspace.
- A contractor can register a subcontractor, assign trade/activity-based requirements and send an email request.
- A subcontractor can open a secure link on a phone, upload evidence without an account and see outstanding requirements.
- An authorised reviewer can accept/reject a submission, specify a reason and request a replacement.
- Expiry alerts are generated correctly at 60/30/15 days and expiry; current status and reports update consistently.
- A missing or expiring training record offers an “Arrange Training” enquiry with explicit consent sent to All Action Safety.
- Cross-organisation records and documents remain inaccessible to other tenants in positive/negative test cases.
- Stripe billing, owner controls, backups, monitoring and documented production deployment work end to end.

## 3 | MVP functional scope and explicit boundaries

| CAPABILITY                     | MVP v1 – INCLUDED                                                                                                                                                                           | DEFERRED / V2+                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Responsive product / marketing | Responsive contractor app and upload pages; Figma design for Home, Features, How It Works, Pricing, Contact/Demo, Signup/Login. A lean public marketing entry experience with approved copy. | Large editable CMS, blog, full SEO campaign, multi-language website and advanced lead automation.                      |
| Identity / tenants             | Separate organisations; contractor signup/login, password reset, staff roles/invitations, admin; organisation- scoped API/data.                                                              | SSO/SAML, complex enterprise RBAC, extensive organisation hierarchies.                                                 |
| Subcontractors                 | Company/individual proflies; worker association; trades, activities, contacts, notes, archived records; manual CRUD/search/fliter.                                                           | Bulk CSV/Excel import, detailed project/site operations, reusable subcontractor login/proflie.                         |
| Requirements engine            | Admin-editable starter library, trade/activity templates, company editing, requirement assignments and source notes.                                                                         | Certifei d worldwide legal rule engine, deep version-controlled regulatory rules, AI recommendations.                  |
| Documents                      | Email requests, signed expiring no- login links, phone uploads, review, accept/reject, resubmission, expiry metadata/history.                                                                | Automated AI verifci ation, document adequacy guarantee, enterprise DMS integrations.                                  |
| Reminders / reports            | Scheduled 60/30/15 and expiry emails, reviewer notifications, basic customer/admin reports and CSV export.                                                                                   | Advanced escalation rules, sophisticated analytics, PDF report packs, SMS/WhatsApp notifci ations.                     |
| Training                       | Consent-based All Action Safety enquiry email and submitted confri mation.                                                                                                                   | Coordinator workspace, provider selection/assignment, bookings, attendance, completion and lifecycle status tracking.  |
| Managed service                | Standard ECOMPEE owner oversight needed to operate tenants.                                                                                                                                  | Assigned-customer managed-service staf fconsole, chasers, workload and service-specifci reports.                       |
| Payments                       | Stripe monthly/annual plans, self- service billing, subscription state; editable plan price/limits in an agreed basic setup.                                                                 | Complex enterprise contract invoicing, metered usage, custom tax engines, automated multi-service billing.             |
| Security / deployment          | Essential authentication/permission testing, private flies, tenant isolation, audit trail, encryption, backups, release documentation.                                                       | Independent security assessment, legal certifci ation and extensive enterprise hardening beyond baseline MVP controls. |

Important: the original 40-page business specification describes a much larger future product. This guide defines the subsequently agreed first-release MVP and preserves an upgrade path. Where the branding brief calls for marketing-site layouts, deliver the approved public-page design and lean launch experience; a full editorial CMS is a later enhancement. Client-approved legal and privacy content is required for publication.

## 4 | End-to-end MVP workflow

1. Sign up Contractor visits ECOMPEE marketing pages, selects provisional subscription tier, signs up and activates billing through Stripe.
2. Open private workspace Company admin signs in and sees subcontractor/document totals, missing items, awaiting reviews, upcoming expiry, recent actions.
3. Register subcontractor Contractor adds business or individual, contact, company details, trade/work activity and relevant worker records.
4. Select requirements System suggests initial admin-maintained checklist categories; contractor selects, adds, removes or edits items and approves the request list.
5. Request documents Company sends a controlled email request with scoped, expiring link tied to that subcontractor and its approved checklist.
6. Upload without login Recipient opens link on phone/tablet/desktop, sees missing items, uploads PDF/images, confirms receipt and can supply replacements.
7. Human review Submission appears Awaiting Review; reviewer checks metadata/completeness, accepts or rejects with reason; action is logged.
8. Monitor status Company dashboard and reports distinguish Missing, Requested, Awaiting Review, Accepted, Rejected, Expiring, Expired, Not Applicable.
9. Chase expiry Scheduler sends appropriate 60/30/15-day and expiry emails; updated documents re-enter review, with new expiry only applied on acceptance.
10. Arrange training For missing/near-expiry/expired training items, user chooses Arrange Training, consents and submits contact/course/location/trainee data; All Action Safety receives email and contacts the person offline.
11. Operate and report Owner manages organisations, permissions, subscriptions and templates; contractors export basic reports and monitor review/request history.

## 5 | Delivery phases, milestones & expected sequence

There are five reviewable milestones across two phases. Phase 1 covers all approved Figma designs. Phase 2 delivers the complete application in four functional modules. Each milestone below lists implementation work, visible outputs and testable acceptance criteria. The indicative total delivery window is 8–10 weeks, assuming timely client reviews and account access.

| PHASE / MILESTONE                               | ESTIMATED TIME      | CHECKPOINT OUTPUT                                                |
| ----------------------------------------------- | ------------------- | ---------------------------------------------------------------- |
| PHASE 1 / M1 – Complete Figma UI/UX design     | 1–1.5 weeks        | Editable designs approved before coding                          |
| PHASE 2 / M2 – Core multi-tenant platform      | 1.5–2 weeks        | Staging, secure sign-in and isolated tenant dashboards           |
| PHASE 2 / M3 – Subcontractors & checklists     | 2–2.5 weeks        | Worker/subcontractor records and editable requirements           |
| PHASE 2 / M4 – Documents, reminders & enquiry  | About 2 weeks       | No-login uploads, human review, expiry alerts, training email    |
| PHASE 2 / M5 – Billing, reporting, QA & launch | 1.5–2 weeks        | Stripe lifecycle, full tests, production deployment and handover |
| PHASE 2 – ENGINEERING DELIVERY                 | 7–8.5 weeks        | Four dependent development milestones                            |
| ALL FIVE MILESTONES                             | 8–10 weeks planned | End-to-end responsive MVP released and accepted                  |

Engineering rule: complete and demonstrate each milestone against its acceptance criteria before proceeding. Record any unresolved decisions in an issue tracker; do not treat unspecified advanced features as included.

## 6 | Detailed milestone plans, deliverables & acceptance

### Phase 1 • Milestone 1 | Complete editable Figma UI/UX design

TARGET DURATION 1–1.5 weeks

Objective: deliver the full approved Figma design baseline—including key responsive user flows and screens— before application development starts.

#### Deliverables

- Review ECOMPEE name/slogan, original specification and 17 November branding brief; propose navy/teal visual direction, two alternative colour palettes, typography and clear status indicators.
- Prepare initial dashboard navigation, marketing homepage concept and user-flow map for ECOMPEE admin, contractor, reviewer and no-login subcontractor uploader.
- Logo dependency: use client-provided final logo or a clearly marked temporary wordmark. Optional 2–3 logo concepts may be explored by the design team if separately agreed; final standalone identity design is not automatically a committed deliverable.
- Produce editable Figma designs for the public website (Home, Features, How It Works, Pricing, Contact/Demo, Signup/Login) and the MVP app: contractor dashboard, onboarding, subcontractors/workers, checklists, requests, mobile upload, review queue, status/expiry, reports, owner administration, billing and Arrange Training form.
- Show desktop, mobile and relevant tablet-responsive states, empty/error/loading states, navigation links, reusable visual components and descriptive screen annotations.
- Document final MVP feature map, roles/permission assumptions, design assets and implementation handoff. Present a design walkthrough and update based on agreed feedback.

#### Acceptance criteria / live demonstration

1. Patrick has reviewed and approved the brand direction, chosen colour palette and overall dashboard navigation, or has provided an agreed list of amendments.
2. All signed MVP user journeys have linked Figma views; secure subcontractor upload without login, review decisions and training enquiry are explicitly represented.
3. The responsive designs are legible and functional at common mobile and desktop widths, including clear status distinction and accessible form labels.
4. Patrick has editable Figma access and approves the final design baseline before Milestone 2 software work begins. Scope note: ECOMPEE branding: “Let’s Make It Easy”; design must be independent of Boxcore. Scope includes marketing-page layouts, not a fully featured CMS. New logo production is subject to a separate decision based on the latest discussion.

### Phase 2 • Milestone 2 | Core platform, accounts, roles & separate company dashboards

TARGET DURATION 1.5–2 weeks

Objective: deliver a functioning, secure multi-tenant SaaS foundation and live staging environment.

#### Deliverables

- Initialize client-controlled GitHub repository; Next.js/React web app, Node.js API/job foundation, PostgreSQL schema/migrations and automated build/deploy workflow for staging.
- Implement contractor organisation registration, sign-in/sign-out, password reset/email verification, baseline staff invite/role model and controlled ECOMPEE super-admin access; configure privileged account protections.
- Create organisation-scoped entities, permission checks at API/service level and initial logging; record the organisation ID for all relevant business data.
- Build responsive navigation and initial contractor dashboard showing placeholder/real aggregate widgets for subcontractors, missing documents, pending reviews, expiring records and activity.
- Provide basic owner admin dashboard with company listing/account status, user and subscription overview placeholders, requirement admin menu and settings navigation.
- Set up secrets management, TLS in staging, error reporting and a reproducible environment/README.

#### Acceptance criteria / live demonstration

1. Two independent test companies register and log in successfully; each sees only its own workspace and user menu.
2. Company A cannot open Company B records by guessing IDs, calling API endpoints or changing URL paths; permission-denied responses are demonstrated.
3. Contractor admin and restricted staff roles have demonstrably different permissions, and password-reset/email-confirmation workflow works.
4. A running staging URL, source repository, migrations and setup instructions are available to Patrick for review. Scope note: Actual Stripe charging begins in Milestone 5; test organisation creation before then can use a clearly marked trial/test entitlement. Final live company/subscription limits follow the approved plan settings.

### Phase 2 • Milestone 3 | Subcontractor management & configurable compliance requirements

TARGET DURATION 2–2.5 weeks

Objective: support the contractor’s underlying records, appropriate checklists and action-oriented status views.

#### Deliverables

- Add individual and business subcontractor records: name, contacts, trade/activity, relevant company/reg info, notes, assigned workers, status and archive/search/filter capability.
- Represent company-level and individual-level documents separately: insurance and registrations for businesses; training/competency records for workers, with links to the parent subcontractor where appropriate.
- Build an admin-maintained starter requirement library organised by category (company docs, insurance, training/competency, equipment/site evidence), with optional source notes and jurisdiction/trade/activity labels.
- Allow a contractor to select/review suggested requirements, add/remove/edit their company-specific items, save reusable checklist templates and assign requirements to a subcontractor/worker.
- Record basic metadata fields required later in reviews (issue date, expiry date, insurer/coverage where relevant, review-required status). Treat non-expiring records separately.
- Display Missing / Requested / Awaiting Review / Accepted / Rejected / Expiring / Expired / Not Applicable states as appropriate to record lifecycle; surface missing-document summaries.

#### Acceptance criteria / live demonstration

1. Contractor can create a subcontractor company with workers, edit/search its records and save/reopen all linked data.
2. A selected trade/activity can bring up editable starter checklist suggestions; custom additions/removals persist for that contractor.
3. Company-level and worker-level evidence do not get mixed; no-expiry requirement is supported without false expiry reminders.
4. Requirements, templates and subcontractor details remain hidden from unrelated tenants in UI/API checks.
5. Research-based Irish example requirements are visibly marked for customer/professional verification rather than represented as certified legal mandates. Scope note: Examples for Ireland may reference Safe Pass, CSCS, insurance, safety statements, work-at-height, equipment evidence and similar categories where applicable. The customer is responsible for the suitability of the actual mandatory checklist and any specialist compliance/legal review. Bulk import and complex project/site controls remain V2.

### Phase 2 • Milestone 4 | Secure uploads, review decisions, expiry automation & All Action Safety

TARGET DURATION approximately 2 weeks

Objective: make the complete document collection, acceptance and renewal workflow usable for real subcontractors.

#### Deliverables

- Generate scoped, signed, expiring, optionally revocable upload links and email document-request notifications to subcontractor contacts; provide resend/reissue controls.
- Build simple phone-friendly upload page showing required/outstanding items, file progress, successful submissions and replacement requests. Accept configured PDFs/common image formats subject to size/type validation.
- Store files privately with access authorised against organisation and request scope; add upload content-validation/malware-handling controls compatible with chosen hosting architecture.
- Create authorised reviewer queue with file preview/download, document metadata entry/correction, accept/reject with reason, notes, resubmission, reviewer identity and timestamps.
- Implement 60/30/15 days before expiry, expiry-day reminders and basic after-expiry flagging; handle non-expiring documents and configurable company-level settings, logs and test fixtures.
- Update dashboards when documents arrive, are accepted/rejected or expire; include reminder history and appropriate admin notification flows.
- Add basic All Action Safety “Arrange Training” button when relevant training evidence is missing, expiring or expired. Capture course, company, contact details, location and number of trainees; obtain affirmative consent; email enquiry to nominated All Action Safety address and show confirmation.

#### Acceptance criteria / live demonstration

1. A valid test link opens an isolated requirement checklist without account creation and accepts a mobile PDF/image upload.
2. An expired, revoked or unrelated link cannot disclose or upload another organisation’s files; unauthorised downloads are refused.
3. New file appears Awaiting Review and can be accepted/rejected by an authorised reviewer with persistent reason/history; rejection supports a new upload.
4. Controlled test dates trigger reminders at 60/30/15 days and expiry, with no inappropriate reminder for non-expiring documents.
5. An Arrange Training enquiry sends all consented fields to All Action Safety with a confirmation; without consent no enquiry is transmitted.
6. Dashboard counts and document statuses change after upload/review/expiry events, without implying automatic statutory compliance. Scope note: the basic training feature is a consent-based email enquiry followed up offline. Provider scheduling, booking, attendance, training completion tracking and partner portals belong to the V2 coordination module.

### Phase 2 • Milestone 5 | Stripe billing, reports, security verification & live deployment

TARGET DURATION 1.5–2 weeks

Objective: release an operable, documented MVP under client-controlled production accounts.

#### Deliverables

- Configure Stripe hosted checkout, test-mode subscription lifecycle/webhooks, customer billing portal, payment state handling and monthly/annual plan selection.
- Configure initial Starter and Professional subscription plans plus an Enterprise/Managed contact option. Product-plan prices, annual options, limits and included features must be editable through the agreed configuration/provider setup and must be confirmed by Patrick before go-live; do not hard-code these settings into UI components.
- Implement essential plan access and entitlement limits; handle activation, cancellation, payment failures and subscription changes consistently.
- Finish essential contractor/admin reporting: missing, awaiting review, accepted/expired/expiring, request activity, renewal needs and CSV export with appropriate tenant filters; add owner subscription/usage overview.
- Publish the agreed lean responsive public landing experience and integrate contact/demo CTA, approved marketing copy and legal links supplied by the client. Full CMS/content marketing is not included.
- Set up AWS EU-region or equivalent client-approved provider, domain DNS, TLS/SSL, production environment, private document storage, database, backup/restore runbook, monitoring/logging and transactional email.
- Execute regression and security/tenant isolation checks, responsive/mobile tests, file validation, reminder and Stripe flows; resolve release-blocking defects.
- Handover deployed URLs, client-admin credentials setup guidance, source/migrations, environment variable checklist (secrets shared securely), API/deployment notes, operational runbook and brief admin walkthrough.

#### Acceptance criteria / live demonstration

1. Test customer completes monthly/annual subscription checkout; Stripe webhook state activates, renews/cancels the correct organisation without duplicate entitlement changes.
2. Owner can view tenants and subscriptions; contractor can access only its own dashboard, records, files and reports across UI/API.
3. One full test from signup create subcontractor assign requirements send link mobile upload → → → → → review expiry reminder training enquiry report completes. → → →
4. Basic reports and CSV export match corresponding records and filters; pending review is not reported as approved.
5. Backup is restored successfully in a controlled test; monitoring, TLS, private storage and access-control tests are evidenced.
6. Client can access production, GitHub, editable Figma, cloud/billing/email consoles and deploy/operations documentation; formal acceptance and go-live checklist are signed off. Scope note: client provides/approves the domain, brand assets, All Action Safety destination address, approved marketing/legal text, Stripe ownership/verification and any other required provider accounts. Independent penetration testing, cloud subscription invoices and qualified regulatory/legal review are outside developer implementation tasks.

## 7 | V2 – optional follow-on product modules (not MVP)

These two modules are documented for architectural continuity. They are not part of the first release and must not block the MVP. Their user stories, final roles and boundaries will be approved when the customer authorises their implementation.

### V2 Module A | Training & Certification Coordination

ESTIMATED IMPLEMENTATION DURATION approximately 2 weeks

Purpose: extend the MVP’s one-way All Action Safety enquiry into a tracked internal coordination workflow while letting customers choose their own training providers.

- Turn training enquiries into trackable requests with unique IDs, customer and worker references, dates and assigned coordinators.
- Internal admin view to triage requests, assign All Action Safety or another approved provider, record contact activity and proposed training details.
- Track stages such as New, Contacted, Proposed, Booked, Completed, Cancelled and Replacement Certificate Requested.
- Record provider and course information, preferred dates/location, trainee count, contact notes and follow-up history.
- Capture new certificate evidence following training and send it into existing document review/approval flow.
- Notify relevant contractor/admin when a training action changes; retain audit and consent history.
- Do not claim to provide a full external training booking marketplace, automatic availability inventory or provider payments without a new agreement. Provisional acceptance: a training request created from an expiring certificate appears in coordinator queue; authorised staff assign provider/update status; customer sees status; replacement evidence is uploaded and reviewed; unrelated customer requests remain segregated.

### V2 Module B | Managed Compliance Administration

ESTIMATED IMPLEMENTATION DURATION approximately 3 weeks

Purpose: offer a separately subscribed/documented outsourced administration service, without transferring legal compliance accountability to ECOMPEE.

- Dedicated internal managed-service dashboard with authorised staff roles and explicit assignment to customer organisations.
- Queue missing documents, outstanding upload requests, pending reviews, expired items, reminders and follow-up tasks.
- Assigned staff can request evidence, chase subcontractors, add internal notes and capture calls/emails/activity history within permission boundaries.
- Workload allocation, status/escalation tags, due dates, basic customer service summaries and monthly reporting.
- Customer-level visibility into actions performed on their behalf; detailed reviewer identity and event history.
- Restrict internal users to assigned accounts; preserve customer or appropriately qualified human final decision on legal/technical compliance.
- Any managed-service operating policies, staffing responsibilities and response-time commitments will be set by the business separately from software implementation.

Provisional acceptance: ECOMPEE manager assigns one customer to a staff member; that user sees only assigned tenants, follows up an outstanding request, records actions and produces a customer summary; other tenants are inaccessible.

| FUTURE MODULE                          | MVP STATUS          | EST. BUILD TIME            | ACCEPTANCE MILESTONE                                                           |
| -------------------------------------- | ------------------- | -------------------------- | ------------------------------------------------------------------------------ |
| Training & Certifci ation Coordination | Not in MVP          | About 2 weeks              | Track request → provider/booking → completion → replacement certificate     |
| Managed Compliance Administration      | Not in MVP          | About 3 weeks              | Assigned staf fcan chase docs, log actions and report only on assigned tenants |
| Both modules when approved             | Separate V2 backlog | About 5 weeks sequentially | Each module independently tested and approved                                  |

## 8 | Longer-term roadmap (not in current delivery)

Regulatory intelligence. Country-specific, source-maintained, professionally validated UK/UAE/other jurisdiction requirement libraries; version controls and provenance; richer project/site/industry profiles. Advanced reporting. Analytical dashboards, complex exports and PDF packs, scheduled reporting, custom fields/filters, site/project-based compliance tracking and trend analytics. Onboarding & operations. Bulk CSV/Excel import, advanced onboarding, subcontractor reusable accounts/profiles, richer organisation hierarchies and permission models. AI assistance. Optional document categorisation and extraction of dates, insurance details, certificate data and missing fields, all reviewable and never an automated legal decision. Integrations & communication. Email extensions, WhatsApp/SMS, enterprise APIs, HR/ERP integrations, approved training-provider network and deeper external-system workflows. International productisation. Multilingual support, multi-currency, country-specific terminology/timezone/date preferences and extended commercial subscription capabilities. Enterprise resilience. Additional compliance reporting, SSO, deeper audit/retention tooling, independent security assessments and high-availability infrastructure as customer needs justify. No implementation work or delivery dates for these ideas are authorised in this roadmap. Record future requirements separately and design modular foundations now so later work does not require an unnecessary rewrite.

## 9 | Brand, public website, subscription plans & design system

### 9.1 Brand decisions already supplied

| TOPIC                | CLIENT BRIEF / DESIGN DIRECTION                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Name and message     | ECOMPEE — “Let’s Make It Easy”; efcfi ient, reliable, straightforward compliance administration.                                 |
| Visual tone          | Modern, minimal, professional and premium SaaS; uncluttered views for large and small contractors.                                   |
| Preferred colours    | Deep navy; teal/turquoise; white and light grey; green/amber/red for statuses. Designer to propose two alternatives.                 |
| Competitor reference | Boxcore establishes category context, but ECOMPEE must have independent look and simpler navigation, not a copy.                     |
| UX priority          | A contractor logs in and immediately sees missing/expired docs, awaiting reviews and the next action.                                |
| Logo                 | No fni al asset. Client may commission/share one; team can explore optional 2–3 concepts if confri med. Independent icon requested. |
| Priority devices     | Desktop for full administration; mobile-fri st subcontractor uploads; tablet and mobile contractor views.                            |

### 9.2 Public-facing experience and provisional plans

Design the marketing journey around Homepage Features How It Works Pricing Contact / Request Demo → → → → or Start Subscription Login / Signup. Main benefit messaging: one dashboard, automated document requests → and reminders, secure uploads, editable checklists, missing/expired visibility and All Action Safety training enquiry.

| PLAN                 | PROVISIONAL POSITIONING                                          | IMPLEMENTATION NOTE                                                                     |
| -------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Starter              | Entry tier — smaller contractors, limited subcontractor records | Confgi urable limits/features; client supplies approved plan settings before activation |
| Professional         | Growing contractors — broader subcontractor and document usage  | Monthly and annual Stripe support; client confirms limits and feature gates             |
| Enterprise / Managed | Enterprise enquiries and optional managed-service interest       | Contact/demo route in MVP; full managed-service software is a V2 module                 |

Subscription plans and limits must be configurable in the initial setup rather than buried in UI code. The client supplies final commercial plan settings and approved legal, privacy, cookie and marketing text. The product must not imply that uploading or accepting evidence automatically establishes statutory compliance.

## 10 | Architecture, data protection & non-functional controls

| LAYER           | RECOMMENDED BASELINE                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| Web / UI        | Next.js + React; responsive design system; accessible forms and client-controlled Figma                              |
| Backend / jobs  | Node.js API and background email/reminder workers with idempotent processing                                         |
| Database        | PostgreSQL; tenant-linked records, migrations, referential integrity, backups                                        |
| Storage         | Private object storage (e.g. AWS S3) with short-lived signed flie access and server-side authorisation               |
| Infrastructure  | Client-owned AWS account in EU region (or approved equivalent), HTTPS, private confgi uration and monitoring         |
| Identity        | Secure sessions, appropriate password policies/reset, role- based access and protections for privileged admin access |
| Email / billing | Approved transactional email provider for requests/reminders/enquiries; Stripe hosted billing and verifei d webhooks |
| Auditability    | Material user, document, review, request and billing events have identity, tenant and timestamp context              |

### 10.1 Tenant segregation and document security

- Every tenant-owned database record carries an organisation reference; every authenticated request checks membership and role before reading or changing it.
- Cross-tenant access is rejected at the API/service layer; database row policies can provide additional defence in depth where appropriate.
- No unprotected public document storage; temporary download URLs are issued only after access checks. Upload link scope is specific to the intended request and expires.
- Use safe file-type/size limits, content validation and appropriate scanning/quarantine workflow; do not rely exclusively on file extensions.
- Encrypt data in transit and at rest with provider features; restrict cloud credentials by least privilege, rotate/revoke credentials and protect secrets.
- Keep audit records for submitted/reviewed documents, approvals and rejections, alerts, training enquiries and important account actions.
- Implement automated backups and a documented restoration test, plus basic monitoring and actionable error handling.
- Support privacy-conscious data collection, access and deletion processes suitable for the initial Irish/EU customer context; legal GDPR review, retention schedules, DPIA or DPA drafting require client/qualified advisers.

### 10.2 Compliance accuracy and human decisions

ECOMPEE helps track whether evidence has been provided and accepted against each customer’s selected criteria. It does not determine that a contractor is legally or technically compliant, that an insurance policy offers adequate cover or that qualifications are officially valid. Research-based Irish example lists (e.g., Safe Pass, CSCS, insurance, safety statements) require approval by the customer or suitably qualified Irish adviser before being treated as mandatory. Advanced source-verified jurisdiction rules are not included in the fixed MVP.

## 11 | QA, security test matrix & final release gate

| TEST AREA              | OBSERVABLE RESULT                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| Authentication         | Invalid login refused; password reset/verifci ation works; expired sessions rejected.                          |
| Authorisation          | Company staff cannot perform owner-only actions; restricted staf fcannot approve outside permission.           |
| Tenancy                | Company A cannot query, upload to, download, export or view Company B data via direct IDs, APIs or links.      |
| Upload links           | Valid scoped link works; expired/altered/revoked token fails; upload page exposes no unrelated contacts/flies. |
| Files                  | Supported PDF/image upload works; unsafe type/oversize rejected; objects not anonymously public.               |
| Review                 | Submitted → awaiting → accepted/rejected; rejection reason, actor, time and resubmission correctly retained. |
| Expiry                 | 60/30/15 and expiry-day tests; non-expiring items not falsely fal gged; accepted replacement resets expiry.    |
| Training               | Arrange Training only sends on consent; email includes required fei lds and recipient; confri mation shown.    |
| Billing                | Stripe test activation, cancellation, renewal, payment failure and idempotent webhook processing.              |
| Reports                | UI totals and CSV counts reflect test data; own-organisation flitering; reviewer states not conflated.         |
| Responsive UX          | Primary actions usable on representative phone/tablet/desktop widths; forms readable and navigable.            |
| Operational resilience | Backup/restore demonstration, TLS, secrets separation, monitoring and handover document check.                 |

Release-blocking issues affecting tenant separation, authentication, private documents, subscription accuracy or core workflows must be resolved before final acceptance. An independent developer may inspect the code when agreed, but an external audit is a separate engagement.

## 12 | Collaboration, reviews & engineering workflow

Kickoff and design access. The client authorised initial design discovery from 16 November 2026. The team committed to sharing progress updates and design previews. Use the latest client-approved brief, not old project names, as the working source of truth. Client checkpoints. Share initial branding/direction for review, then the linked Figma baseline. After design sign-off, provide a staging demonstration, test evidence and summary for each development milestone. Share regular progress notes during active work. Issue tracking. Maintain a clear issue log with ownership, severity, reproduction steps, decisions, missing client inputs, and acceptance evidence. Flag ambiguities immediately rather than inventing requirements. Milestone demonstration. Use Figma preview for M1; use a live staging link and repeatable test scenarios for M2–M5. Demonstrate from each user role, including negative permissions cases. Acceptance rule. A milestone is complete only when its listed functionality can be demonstrated and the client has reviewed the relevant outputs. Record feedback and required corrections before moving to the next stage.

Delivery timeline. Work toward the overall 8–10-week programme estimate, communicate blockers quickly, and protect the agreed functionality if development takes longer. Any genuinely new feature must be evaluated separately. Scope control. Keep later-version features out of MVP unless they are formally approved as a change. Do not replace an agreed MVP feature with unrelated enhancements.

## 13 | Handover, intellectual property and accounts

- Patrick / ECOMPEE owns and administers the GitHub repository from the beginning, with regular (generally daily during active coding) commits and access to project progress.
- Patrick owns the approved editable Figma source, product-specific graphic assets delivered under the agreed design scope, and all commissioned application source code / database schema/migrations, subject to third-party and open-source licences.
- Hosting, domain/DNS, AWS/cloud, Stripe, business email and related provider accounts are created and billed in ECOMPEE-controlled accounts, with developers granted only the access required.
- Provide production and staging deployment instructions, dependency/environment checklist, setup/migration commands, major API notes, user/admin guidance, backup/restore notes and known operational limitations.
- Secrets and payment credentials are transferred only through secure client-controlled methods; no live passwords/keys appear in a public document or repository.
- The platform is documented to allow an appropriately qualified replacement developer to maintain and extend it without forced long-term reliance on the original team.
- Any third-party stock assets, cloud services, open-source components or provider licence terms remain governed by their own licences and bills.

## 14 | Included post-launch maintenance and marketing guidance

### 14.1 Two months of post-launch MVP bug maintenance

For two calendar months following the agreed production go-live, the delivery team addresses reproducible technical defects in the implemented MVP, including problems uncovered when real customers start using it. Examples: form failures, missing permissions, incorrect reminder dates, Stripe webhook errors, and broken upload/review workflows. Treat security and tenant-data exposure issues as priority incidents.

Maintenance is for fixing agreed functionality, not an unlimited backlog of redesigns, extra modules, new integrations or legally verified regulatory content. Record and triage incidents, reproduce the issue, add regression tests and document the correction.

### 14.2 Basic launch and marketing support

Support includes review of launch messaging and calls to action, guidance on clear marketing-page headings, basic technical SEO-friendly structure, analytics configuration advice and initial launch recommendations. Running ongoing advertising campaigns or creating a large marketing content programme is not an engineering MVP task.

### 14.3 Longer-term support after the initial maintenance period

Future product improvements, hosting operations, feature requests and any ongoing maintenance arrangements should be agreed in a later service plan with clearly documented responsibilities and escalation routes.

## 15 | Infrastructure, dependencies & owner inputs

### 15.1 External services and operational dependencies

Production requires a client-owned approved cloud account (preferably an EU-region deployment), application/server runtime, PostgreSQL database, private document storage, backups, monitoring, transactional email and a domain with DNS/TLS. Select actual services based on confidentiality, security, scale and operational manageability; record the chosen services and credentials process in the runbook.

Stripe, DNS/domain, email and cloud services are external provider accounts controlled by Patrick. Do not place live secrets in source code, documentation screenshots or shared chat messages. Technical setup, deployment and account-handover guidance are part of the developer workflow.

### 15.2 Inputs and decisions needed from ECOMPEE

- Confirm the preferred logo path and provide a finished logo/icon, or explicitly commission optional concepts. No final ECOMPEE logo currently exists.
- Approve the brand palette (navy/teal preference or one of two alternatives) and initial dashboard / landing-page direction before detailed Figma sign-off.
- Confirm final Starter and Professional product-plan settings, annual billing behaviour, usage limits and which features apply to each tier. These values are product configuration, not developer estimates.
- Provide official ECOMPEE contact details, domain, All Action Safety enquiry destination email and approved copy/legal/privacy/cookie/terms information for public pages.
- Grant or establish client-controlled GitHub, hosting/cloud, DNS, Stripe and transactional email accounts by the relevant deployment stage.
- Provide sample subcontractor documents, common trades, required insurance/training fields and example Irish checklists for usability/testing; obtain qualified approval for regulatory applicability.
- Provide timely milestone review, design feedback, test-company representatives and agreement on which release-blocking issues must be resolved before acceptance.

### 15.3 Open implementation details to resolve during design

Resolve and document the exact staff-role names, checklist categories, report/CSV columns, file-size thresholds, email copy, plan usage limits, cloud provider, and All Action Safety enquiry destination. Use a lightweight decision log and avoid adding substantial new workflows without approval.

## 16 | Final acceptance and start-of-work checklist

| CHECKPOINT           | PASS CONDITION                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| Design approval      | Linked Figma journeys, mobile states and core screens approved; branding/logo status noted.                |
| Scope baseline       | MVP deliverables and V2 exclusions understood by engineering and reviewed with client.                     |
| Engineering sequence | M1 design followed by M2–M5 development; each milestone has a working demo and tests.                     |
| Communication        | Daily/regular progress updates during active work; blockers and client questions surfaced promptly.        |
| Developer readiness  | Client-owned repository/staging confgi ured; sample data, email destination and branding inputs requested. |
| Production release   | Security matrix, full journey, Stripe, backup/restore and handover pass.                                   |
| Maintenance start    | Two-month bug-maintenance period begins on agreed production launch date.                                  |

Sign-off verifies that MVP and future-module boundaries are understood, designs are approved, test evidence exists for every module, and production/account ownership is handed over. The project advances from Figma sign-off through four development milestones to live release and two months of post-launch issue support.

## Appendix A | Inputs and requirements traceability

This guide combines: (1) the original 40-page Certivo specification, subsequently renamed Subviq and then ECOMPEE; (2) client messages defining the MVP workflow, five milestones, security, support and ownership; and (3) the 11-page 17 November branding/UX brief. For engineering purposes, the later agreed MVP scope takes precedence over optional ideas in the original broad product vision.

- Original business specification: company roles, documents, configurable requirements, reviewer accountability, audits, privacy, renewal workflow, international ambitions and later-phase feature catalogue.
- Confirmed MVP: five milestones over an estimated 8–10 weeks; editable Figma, source ownership, tenant segregation, document lifecycle, subscriptions and post-launch defect support.
- November 16 addendum: basic All Action Safety email enquiry is included in the first release; full course booking is postponed. Mobile-friendly access applies to contractor and upload views.
- November 17 brand brief: ECOMPEE name and slogan, navy/teal direction, Boxcore as a category reference only, Irish construction initial market, future sector expansion and configurable Starter/Professional/Enterprise product plans.
- Latest developer/customer design discussion: final logo was not yet supplied; initial logo concept production will be confirmed separately rather than silently assume

# ECOMPEE Developer Implementation Guide

Source: ECOMPEE_Developer_Implementation_Guide.pdf, version 3.0 (18 November 2026). This is a text extraction; consult the original PDF for visual layout and tables. The current project instructions select MongoDB and R2 where this guide recommends other providers.

## PDF page 1

                                                              ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

ECOMPEE

LET’S MAKE IT EASY

Developer Implementation Guide
Domain Primer, Functional Modules,
Acceptance & V2 Roadmap

INTERNAL DELIVERY HANDBOOK  |  FROM ZERO DOMAIN KNOWLEDGE

 PROJECT                                                   IMPLEMENTATION POSITION

 Product                                                   ECOMPEE — originally named Certivo, later Subviq

 Primary market                                            Ireland: construction contractors and subcontractors

 Delivery structure                                        Phase 1: full Figma design; Phase 2: four engineering
                                                           milestones

 Delivery window                                           Estimated 8–10 weeks, subject to feedback and access
                                                           dependencies

 After go-live                                             Two months of MVP bug fixes / technical maintenance

 Follow-on modules                                         Training coordination and managed compliance
                                                           administration are V2

Prepared for ECOMPEE Development Team  |  18 November 2026  |  Version 3.0

Purpose: explain the business and terminology from first principles, then give a step-by-step build plan,
examples, module outputs, timelines, testing criteria, handover and support responsibilities.

Working basis: ECOMPEE business specification, 17 November branding/UX brief and the agreed MVP delivery scope. This is the
developer handoff edition. Commercial information and project billing arrangements are intentionally omitted.

                                                                                          CONFIDENTIAL  •  ECOMPEE  •  1

## PDF page 2

                                                                          ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

START HERE  |  Domain primer for a developer new to compliance SaaS

Read this onboarding first. You do not need any construction-industry background to understand the product.
This section defines the business, explains what happens on each screen, and gives realistic examples for coding
and test data.

A. What problem are we solving?

In construction, a contractor hires other companies or people (subcontractors) to do specific work. Before and
during that work, the contractor wants copies of important records: insurance policies, safety training
certificates, trade qualifications and similar evidence. These records arrive by email, expire on different dates
and require someone to review them. ECOMPEE replaces the spreadsheet/email chase with one organised system.

Five-year-old explanation: imagine a school teacher checking whether every pupil brought the correct
permission slips. ECOMPEE is the digital checklist. It asks for missing papers, stores uploaded papers, shows
which ones still need checking, and reminds people before a paper expires. A teacher still decides whether the
paper is good enough; the app does not make a legal decision.

Example: Greenfield Construction is hiring BrightSpark Electrical. Greenfield needs an insurance document for
BrightSpark and a safety training certificate for worker Sam. Instead of asking separately by email and keeping a
spreadsheet, Greenfield creates BrightSpark in ECOMPEE and sends a secure request link. BrightSpark uploads
the documents, Greenfield reviews them, and ECOMPEE watches their expiry dates.

B. Who is who? Do not mix the roles

•  ECOMPEE platform owner (Patrick): owns the SaaS business; supervises customer accounts, subscription states,
common templates and platform operations. This is the platform-wide admin, not a contractor company.

•  Contractor / company admin: a paying customer organisation, e.g. Greenfield Construction. Can add its own
staff, subcontractors, workers, checklists and uploaded files; can approve its own documents and see only its own
data.

•  Contractor staff reviewer: an invited user working inside Greenfield who can review only what their role
allows. They cannot see another company’s files or platform-wide owner settings.

•  Subcontractor: BrightSpark Electrical, supplying work or services to Greenfield. In MVP they do not create a
separate ECOMPEE login; they receive a secure, time-limited request link and upload specified files.

•  Worker: Sam, a person belonging to BrightSpark. A worker may have their own training certificate; the
company BrightSpark may have an insurance policy. These are different records and should be attached to
different owners.

•  All Action Safety: separate training business owned by Patrick. Receives a consent-based training enquiry by
email. In MVP it does NOT get a training-booking portal or manage training schedules inside ECOMPEE.

•  Tenant: the technical word for each separate contractor customer organisation. Greenfield and another
customer, Harbour Builders, are two tenants; records must never leak between them.

C. Key words you will see in the UI and database

•  Requirement / checklist item = something a contractor asks for, such as “Public liability insurance” or “Safety
certificate for the worker.” A requirement is not the uploaded file itself.

•  Evidence / document = the actual uploaded PDF or image submitted against a requirement. One requirement
may need replacement files over time.

                                                                                                           CONFIDENTIAL  •  ECOMPEE  •  2

## PDF page 3

                                                                           ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

•  Request = the outgoing email and secure upload link asking the subcontractor to submit missing evidence.

•  Submission = one upload attempt. Newly submitted evidence is Awaiting Review until an authorised human
checks it.

•  Accepted / rejected = human review outcome. An accepted document can later become Expiring or Expired
when its date approaches/passes. Rejected means “upload a better replacement,” ideally with a reason.

•  Expiry date = last valid date recorded for that evidence, if applicable. Not all documents expire; model a true
no-expiry option.

•  Template = reusable set of document requirements, optionally based on work activity or trade. A contractor
may adjust the template for its actual work.

•  Trade / activity = type of work, e.g. electrician, roofing, maintenance. These tags help recommend checklists;
they do not provide an automatic legal judgement.

•  Stripe subscription = the company’s recurring access to ECOMPEE. The payment/plan state belongs to the
company, not to a subcontractor’s individual upload.

•  Audit history = a log of who sent, uploaded, reviewed or changed something and when. Do not silently
overwrite important review decisions.

D. One complete worked example — use this for the demo

 01  Greenfield Construction signs up, chooses an enabled subscription plan and enters its private contractor
   dashboard. Its user sees no BrightSpark record yet.
 02  Greenfield adds BrightSpark Electrical as a subcontractor company with an email and work activity
   “Electrical”. It optionally adds worker Sam to BrightSpark.
 03  Greenfield selects two illustrative requirements: “Company liability insurance” against BrightSpark and
   “Safety training certificate” against Sam. These are examples, not verified legal obligations.
 04  Greenfield presses “Request Documents”. ECOMPEE emails BrightSpark one secure request link. The page has
   no subcontractor password screen.
 05  BrightSpark opens the link on a phone. It uploads an insurance PDF and Sam’s certificate image. The UI
   shows each item as received / Awaiting Review.
 06  A Greenfield reviewer opens the queue, checks the uploaded evidence and accepts insurance but rejects the
   unclear certificate with reason “image unreadable”. The dashboard reflects both decisions.
 07  BrightSpark follows the request/replacement link, uploads a clearer image. The new upload goes back to
   Awaiting Review; an authorised reviewer accepts it.
 08  Suppose Sam’s training certificate has an expiry date. The system later sends email reminders on 60, 30 and
   15 days before expiry and on expiry, avoiding duplicate sends.
 09  Because training is expiring, Greenfield sees “Arrange Training”. A form collects course, company, contact,
   location and trainee count; after consent it sends an email to All Action Safety.
 10  All Action Safety contacts Greenfield outside ECOMPEE. There is no booking calendar inside the MVP.
   Greenfield can export a basic report showing evidence statuses and due dates.
 11  Harbour Builders logs into its own tenant. It cannot read BrightSpark or Sam data even if someone manually
   edits a URL or sends API requests with guessed IDs.

E. Requirements and status rules — avoid beginner mistakes

•  Separate the checklist definition from the file submission. Changing a checklist name must not erase the
previously uploaded evidence or audit record.

                                                                                                            CONFIDENTIAL  •  ECOMPEE  •  3

## PDF page 4

                                                                            ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

•  Do not auto-approve uploads. A successful upload means Received/Awaiting Review, not Accepted. Only an
authorised reviewer may approve or reject.

•  Track both evidence lifecycle and expiry. Example: an accepted certificate becomes Expiring as its date
approaches; the review event remains in history. A newly uploaded replacement stays Awaiting Review until
accepted.

•  A missing certificate is not the same as a rejected certificate. Missing means nothing valid has been provided;
Rejected means a reviewer saw the supplied version and asked for a correction.

•  For non-expiring items, do not generate expiry alerts. For expiring items, store the date and schedule the
specified reminder offsets without sending duplicates.

•  Maintain strict company isolation throughout. A valid document link must be scoped to a specific request;
possession of one link must not expose other documents or customer records.

•  A training enquiry is a lead/contact request: send email after consent and confirm delivery/submission. It is not
provider selection, paid course booking or attendance tracking.

•  The software shows documentation and review states. It must never certify legal compliance or automatically
judge whether an insurance limit is legally sufficient. Client-approved human review stays central.

F. Data objects the backend will probably need

A helpful starting model is: Organisation (tenant)     OrganisationUser/Membership     SubcontractorCompany     →                                    →                            →
Worker     Trade/Activity     RequirementTemplate     AssignedRequirement     DocumentRequest/Link     →                 →                           →                          →                            →
DocumentSubmission/File     ReviewDecision     ExpiryReminder/Event     TrainingEnquiry     AuditEvent. Billing →                   →                           →                    →
also needs Plan, Subscription and Stripe event references. Exact tables may differ, but the ownership and access
boundaries must remain clear.

Example relationship: organisation Greenfield owns subcontractor BrightSpark; BrightSpark has worker Sam;
Sam has a requirement for a certificate; a request link permits only that request’s uploads; a submission stores
private file reference and metadata; reviewer decision stores reviewer ID and timestamp; reminder stores the
offset and send result. Every relevant object should resolve back to one organisation.

Minimum design rule: each API query and object-storage access must enforce server-side permissions and tenant
association. Hiding a menu item in React is not security. Test that company A cannot fetch company B data even
when the requested database ID is known.

G. Work in this order

1. Read the approved scope and branding brief; draw actor journeys and important data relationships. Ask the
   owner for missing decisions.
2. Build complete Figma views for owner admin, contractor, reviewer, subcontractor mobile upload and the
   public landing journey. Obtain sign-off.
3. Set up owner-controlled repository, staging, authentication and the tenant model. Prove isolation with two test
   companies.
4. Add subcontractors, workers and editable requirements. Seed example records and verify company/worker-
   level evidence is distinct.
5. Build signed request links, private uploads, reviewer queue, expiry reminders and All Action Safety email
   form. Test the whole journey.

   CONFIDENTIAL  •  ECOMPEE  •  4

## PDF page 5

                                                                          ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

6. Integrate Stripe, reporting, public entry pages and production infrastructure. Run security checks and prepare
   the operations handover.
7. Demonstrate the final end-to-end scenario to Patrick, fix release blockers, deploy and support agreed post-
   launch issues.

H. Non-negotiable engineering checklist

 •  Every user-facing view is responsive; phone uploads work without a subcontractor account.
 •  No tenant can query, download, edit or export another tenant’s records or files.
 •  Private documents have type/size validation; upload tokens expire and cannot be re-scoped.
 •  Human review includes decision, reason where rejected, identity, timestamp and history.
 •  Reminder jobs support 60/30/15 days, expiry-day messages, retries and duplicate prevention.
 •  Training enquiry includes consent, exact required fields and recipient routing; no booking system in MVP.
 •  Stripe webhook processing is verified, idempotent and linked to the correct company.
 •  Every milestone has staging/demo evidence; code and assets remain in the client-controlled accounts.
 •  Client approves Figma before implementation; two months of post-launch bug correction is documented.

1  |  Implementation overview & scope

ECOMPEE is a multi-tenant B2B software-as-a-service platform helping contractors request, store, review and
monitor subcontractor documentation, insurance, qualifications and training certificates from one secure
account. The deliverable is a functioning, responsive, production-deployed MVP intended for initial customer
validation—not merely a Figma prototype.

The MVP includes company logins and separate dashboards; subcontractor and worker records; editable
trade/activity checklists; secure no-login document upload links; review/approval and expiry reminders; basic
reporting; ECOMPEE administration; Stripe monthly/annual billing; and a basic All Action Safety “Arrange
Training” email-enquiry workflow. Advanced coordination and outsourced administration are V2 modules.

 MEASURE                                                              IMPLEMENTATION RULE

 Scope boundary                                                       All functionality specified for MVP must be delivered;
                                                                      two V2 modules remain separate

                                                                      M1 Design     M2 Core platform     M3 →                     →
 Milestone order                                                      Subcontractors/checklists     M4 Document →
                                                                      workflows/training enquiry     M5 Billing/QA/deploy→

 Two phases                                                           Phase 1: editable Figma design  |  Phase 2: software
                                                                      implementation and handover

 Delivery window                                                      Indicative 8–10 weeks across the five milestones

 Design approvals                                                     Client reviews brand direction and signed-off Figma
                                                                      before coding

 Milestone control                                                    Demo, test and obtain review against stated criteria at
                                                                      each checkpoint

 Client ownership                                                     Owner controls GitHub, Figma, infrastructure,
                                                                      billing/email accounts and commissioned assets

                                                                                                          CONFIDENTIAL  •  ECOMPEE  •  5

## PDF page 6

                                                                           ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 Post-launch support                                                   Two months of defect correction after live release;
                                                                       launch/marketing guidance

 External dependencies                                                 Cloud, domain, email and third-party services must be
                                                                       provisioned in client-owned accounts

1.1  Two-phase build structure

Phase 1 is the complete editable Figma/UI/UX design. Phase 2 is the implementation of four development
milestones: core SaaS foundation; subcontractors and requirements; document workflows and basic training
enquiry; and subscriptions, testing and live deployment. The same five-milestone structure and overall 8–10-
week target apply. Build software only from client-approved designs.

1.2  What is included now and what waits until V2

 •  MVP: working multi-tenant ECOMPEE system with contractors, configurable requirements, secure file
   collection, human review, expiry reminders, reports, Stripe subscriptions, owner administration, and basic All
   Action Safety email enquiries.
 •  V2 module A: advanced Training & Certification Coordination, including staff coordination, provider selection,
   booking and completion progress; delivery estimate around 2 weeks once separately approved.
 •  V2 module B: Managed Compliance Administration, with staff queues limited to assigned customer
   organisations, document chasing and customer reports; delivery estimate around 3 weeks once separately
   approved.
 •  The design must allow future industries and jurisdictions, but must not silently include V2 functionality, AI
   legal decisions, a training booking marketplace, complex site operations or custom enterprise integrations in
   the MVP.

2  |  Product vision, audiences and success measures

The initial focus is Irish construction and contracting, but the data model, branding and checklist system should
not be hard-coded to a single trade or industry. Future sectors flagged by the client include manufacturing and
engineering, facilities management, property management, hospitality, logistics and maintenance services.
Geographic expansion may later include the UK, UAE and other international markets.

2.1  Primary roles

 ROLE                                                                  MVP ABILITIES & LIMITS

                                                                       Manage tenant accounts, company statuses, users/roles,
 ECOMPEE Owner / Super Admin                                           plans, requirement templates, reminder defaults, enquiries,
                                                                       audit/operational overview. Customer document access only
                                                                       through authorised, logged actions.

                                                                       Self-register and manage own private workspace, staff,
 Contractor / Company Admin                                            subcontractors, workers, templates, uploads, reviews, alerts,
                                                                       reports and subscription.

                                                                       Restricted, company-scoped access to assigned
 Contractor Staff / Reviewer                                           documentation work and approvals according to role
                                                                       permissions.

                                                                                                            CONFIDENTIAL  •  ECOMPEE  •  6

## PDF page 7

                                                                               ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

                                                                          No portal account required in MVP. Open scoped, time-
 Subcontractor / Worker                                                   limited request link and submit only the requested files;
                                                                          view pending/received status.

 All Action Safety contact                                                Receives consented training enquiry by email; subsequent
                                                                          booking handled outside MVP.
                                                                          Not MVP: assigned-customer staff queues, multi-
 Managed-service staff / provider portal                                  provider coordination and managed-service reporting
                                                                          are introduced in V2.

2.2  Definition of successful launch

 •  A company can self-register, subscribe to an available plan and log into its own workspace.
 •  A contractor can register a subcontractor, assign trade/activity-based requirements and send an email request.
 •  A subcontractor can open a secure link on a phone, upload evidence without an account and see outstanding
   requirements.
 •  An authorised reviewer can accept/reject a submission, specify a reason and request a replacement.
 •  Expiry alerts are generated correctly at 60/30/15 days and expiry; current status and reports update
   consistently.
 •  A missing or expiring training record offers an “Arrange Training” enquiry with explicit consent sent to All
   Action Safety.
 •  Cross-organisation records and documents remain inaccessible to other tenants in positive/negative test cases.
 •  Stripe billing, owner controls, backups, monitoring and documented production deployment work end to end.

3  |  MVP functional scope and explicit boundaries

 CAPABILITY                                       MVP v1 – INCLUDED                                DEFERRED / V2+

                                                  Responsive contractor app and upload
                                                  pages; Figma design for Home,                    Large editable CMS, blog, full SEO
 Responsive product / marketing                   Features, How It Works, Pricing,                 campaign, multi-language website and
                                                  Contact/Demo, Signup/Login. A lean               advanced lead automation.
                                                  public marketing entry experience
                                                  with approved copy.

                                                  Separate organisations; contractor
 Identity / tenants                               signup/login, password reset, staff              SSO/SAML, complex enterprise RBAC,
                                                  roles/invitations, admin; organisation-          extensive organisation hierarchies.
                                                  scoped API/data.

                                                  Company/individual profiles; worker              Bulk CSV/Excel import, detailed
 Subcontractors                                   association; trades, activities, contacts,       project/site operations, reusable
                                                  notes, archived records; manual                  subcontractor login/profile.
                                                  CRUD/search/filter.

                                                  Admin-editable starter library,                  Certified worldwide legal rule engine,
 Requirements engine                              trade/activity templates, company                deep version-controlled regulatory
                                                  editing, requirement assignments and             rules, AI recommendations.
                                                  source notes.

                                                                                                                 CONFIDENTIAL  •  ECOMPEE  •  7

## PDF page 8

                                                                               ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

                                                   Email requests, signed expiring no-              Automated AI verification, document
 Documents                                         login links, phone uploads, review,              adequacy guarantee, enterprise DMS
                                                   accept/reject, resubmission, expiry              integrations.
                                                   metadata/history.

                                                   Scheduled 60/30/15 and expiry emails,            Advanced escalation rules,
 Reminders / reports                               reviewer notifications, basic                    sophisticated analytics, PDF report
                                                   customer/admin reports and CSV                   packs, SMS/WhatsApp notifications.
                                                   export.

                                                   Consent-based All Action Safety                  Coordinator workspace, provider
 Training                                          enquiry email and submitted                      selection/assignment, bookings,
                                                   confirmation.                                    attendance, completion and lifecycle
                                                                                                    status tracking.

                                                   Standard ECOMPEE owner oversight                 Assigned-customer managed-service
 Managed service                                   needed to operate tenants.                       staff console, chasers, workload and
                                                                                                    service-specific reports.

                                                   Stripe monthly/annual plans, self-               Complex enterprise contract invoicing,
 Payments                                          service billing, subscription state;             metered usage, custom tax engines,
                                                   editable plan price/limits in an agreed          automated multi-service billing.
                                                   basic setup.

                                                   Essential authentication/permission              Independent security assessment,
                                                   testing, private files, tenant isolation,        legal certification and extensive
 Security / deployment                             audit trail, encryption, backups, release        enterprise hardening beyond

                                                   documentation.                                   baseline MVP controls.

Important: the original 40-page business specification describes a much larger future product. This guide defines the
subsequently agreed first-release MVP and preserves an upgrade path. Where the branding brief calls for marketing-site
layouts, deliver the approved public-page design and lean launch experience; a full editorial CMS is a later enhancement.
Client-approved legal and privacy content is required for publication.

4  |  End-to-end MVP workflow

 01  Sign up  Contractor visits ECOMPEE marketing pages, selects provisional subscription tier, signs up and
   activates billing through Stripe.
 02  Open private workspace  Company admin signs in and sees subcontractor/document totals, missing items,
   awaiting reviews, upcoming expiry, recent actions.
 03  Register subcontractor  Contractor adds business or individual, contact, company details, trade/work
   activity and relevant worker records.
 04  Select requirements  System suggests initial admin-maintained checklist categories; contractor selects, adds,
   removes or edits items and approves the request list.
 05  Request documents  Company sends a controlled email request with scoped, expiring link tied to that
   subcontractor and its approved checklist.
 06  Upload without login  Recipient opens link on phone/tablet/desktop, sees missing items, uploads
   PDF/images, confirms receipt and can supply replacements.
 07  Human review  Submission appears Awaiting Review; reviewer checks metadata/completeness, accepts or
   rejects with reason; action is logged.
 08  Monitor status  Company dashboard and reports distinguish Missing, Requested, Awaiting Review,
   Accepted, Rejected, Expiring, Expired, Not Applicable.

                                                                                                                  CONFIDENTIAL  •  ECOMPEE  •  8

## PDF page 9

                                                                         ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 09  Chase expiry  Scheduler sends appropriate 60/30/15-day and expiry emails; updated documents re-enter
   review, with new expiry only applied on acceptance.
 10  Arrange training  For missing/near-expiry/expired training items, user chooses Arrange Training, consents
   and submits contact/course/location/trainee data; All Action Safety receives email and contacts the person
   offline.
 11  Operate and report  Owner manages organisations, permissions, subscriptions and templates; contractors
   export basic reports and monitor review/request history.

5  |  Delivery phases, milestones & expected sequence

There are five reviewable milestones across two phases. Phase 1 covers all approved Figma designs. Phase 2
delivers the complete application in four functional modules. Each milestone below lists implementation work,
visible outputs and testable acceptance criteria. The indicative total delivery window is 8–10 weeks, assuming
timely client reviews and account access.

 PHASE / MILESTONE                            ESTIMATED TIME                                CHECKPOINT OUTPUT

 PHASE 1 / M1 – Complete Figma                1–1.5 weeks                                   Editable designs approved before
 UI/UX design                                                                               coding

 PHASE 2 / M2 – Core multi-tenant             1.5–2 weeks                                   Staging, secure sign-in and isolated
 platform                                                                                   tenant dashboards

 PHASE 2 / M3 – Subcontractors &              2–2.5 weeks                                   Worker/subcontractor records and
 checklists                                                                                 editable requirements

 PHASE 2 / M4 – Documents,                    About 2 weeks                                 No-login uploads, human review,
 reminders & enquiry                                                                        expiry alerts, training email

 PHASE 2 / M5 – Billing, reporting,                                                         Stripe lifecycle, full tests,
 QA & launch                                  1.5–2 weeks                                   production deployment and
                                                                                            handover

 PHASE 2 – ENGINEERING                        7–8.5 weeks                                   Four dependent development
 DELIVERY                                                                                   milestones

 ALL FIVE MILESTONES                          8–10 weeks planned                            End-to-end responsive MVP
                                                                                            released and accepted

Engineering rule: complete and demonstrate each milestone against its acceptance criteria before proceeding. Record any
unresolved decisions in an issue tracker; do not treat unspecified advanced features as included.

                                                                                                         CONFIDENTIAL  •  ECOMPEE  •  9

## PDF page 10

                                                                          ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

6  |  Detailed milestone plans, deliverables & acceptance

Phase 1 • Milestone 1  |  Complete editable Figma UI/UX design

TARGET DURATION  1–1.5 weeks

Objective: deliver the full approved Figma design baseline—including key responsive user flows and screens—
before application development starts.

Deliverables

 •  Review ECOMPEE name/slogan, original specification and 17 November branding brief; propose navy/teal
   visual direction, two alternative colour palettes, typography and clear status indicators.
 •  Prepare initial dashboard navigation, marketing homepage concept and user-flow map for ECOMPEE admin,
   contractor, reviewer and no-login subcontractor uploader.
 •  Logo dependency: use client-provided final logo or a clearly marked temporary wordmark. Optional 2–3 logo
   concepts may be explored by the design team if separately agreed; final standalone identity design is not
   automatically a committed deliverable.
 •  Produce editable Figma designs for the public website (Home, Features, How It Works, Pricing, Contact/Demo,
   Signup/Login) and the MVP app: contractor dashboard, onboarding, subcontractors/workers, checklists,
   requests, mobile upload, review queue, status/expiry, reports, owner administration, billing and Arrange
   Training form.
 •  Show desktop, mobile and relevant tablet-responsive states, empty/error/loading states, navigation links,
   reusable visual components and descriptive screen annotations.
 •  Document final MVP feature map, roles/permission assumptions, design assets and implementation handoff.
   Present a design walkthrough and update based on agreed feedback.
Acceptance criteria / live demonstration

1. Patrick has reviewed and approved the brand direction, chosen colour palette and overall dashboard
   navigation, or has provided an agreed list of amendments.
2. All signed MVP user journeys have linked Figma views; secure subcontractor upload without login, review
   decisions and training enquiry are explicitly represented.
3. The responsive designs are legible and functional at common mobile and desktop widths, including clear
   status distinction and accessible form labels.
4. Patrick has editable Figma access and approves the final design baseline before Milestone 2 software work
   begins.
   Scope note: ECOMPEE branding: “Let’s Make It Easy”; design must be independent of Boxcore. Scope includes marketing-page
   layouts, not a fully featured CMS. New logo production is subject to a separate decision based on the latest discussion.

Phase 2 • Milestone 2  |  Core platform, accounts, roles & separate company dashboards

TARGET DURATION  1.5–2 weeks

Objective: deliver a functioning, secure multi-tenant SaaS foundation and live staging environment.

Deliverables

 •  Initialize client-controlled GitHub repository; Next.js/React web app, Node.js API/job foundation, PostgreSQL
   schema/migrations and automated build/deploy workflow for staging.
 •  Implement contractor organisation registration, sign-in/sign-out, password reset/email verification, baseline
   staff invite/role model and controlled ECOMPEE super-admin access; configure privileged account protections.

                                                                                                         CONFIDENTIAL  •  ECOMPEE  •  10

## PDF page 11

                                                                            ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 •  Create organisation-scoped entities, permission checks at API/service level and initial logging; record the
   organisation ID for all relevant business data.
 •  Build responsive navigation and initial contractor dashboard showing placeholder/real aggregate widgets for
   subcontractors, missing documents, pending reviews, expiring records and activity.
 •  Provide basic owner admin dashboard with company listing/account status, user and subscription overview
   placeholders, requirement admin menu and settings navigation.
 •  Set up secrets management, TLS in staging, error reporting and a reproducible environment/README.
Acceptance criteria / live demonstration

1. Two independent test companies register and log in successfully; each sees only its own workspace and user
   menu.
2. Company A cannot open Company B records by guessing IDs, calling API endpoints or changing URL paths;
   permission-denied responses are demonstrated.
3. Contractor admin and restricted staff roles have demonstrably different permissions, and
   password-reset/email-confirmation workflow works.
4. A running staging URL, source repository, migrations and setup instructions are available to Patrick for
   review.
   Scope note: Actual Stripe charging begins in Milestone 5; test organisation creation before then can use a clearly marked
   trial/test entitlement. Final live company/subscription limits follow the approved plan settings.

Phase 2 • Milestone 3  |  Subcontractor management & configurable compliance requirements

TARGET DURATION  2–2.5 weeks

Objective: support the contractor’s underlying records, appropriate checklists and action-oriented status views.

Deliverables

 •  Add individual and business subcontractor records: name, contacts, trade/activity, relevant company/reg info,
   notes, assigned workers, status and archive/search/filter capability.
 •  Represent company-level and individual-level documents separately: insurance and registrations for
   businesses; training/competency records for workers, with links to the parent subcontractor where
   appropriate.
 •  Build an admin-maintained starter requirement library organised by category (company docs, insurance,
   training/competency, equipment/site evidence), with optional source notes and jurisdiction/trade/activity
   labels.
 •  Allow a contractor to select/review suggested requirements, add/remove/edit their company-specific items,
   save reusable checklist templates and assign requirements to a subcontractor/worker.
 •  Record basic metadata fields required later in reviews (issue date, expiry date, insurer/coverage where
   relevant, review-required status). Treat non-expiring records separately.
 •  Display Missing / Requested / Awaiting Review / Accepted / Rejected / Expiring / Expired / Not Applicable states
   as appropriate to record lifecycle; surface missing-document summaries.
Acceptance criteria / live demonstration

1. Contractor can create a subcontractor company with workers, edit/search its records and save/reopen all
   linked data.
2. A selected trade/activity can bring up editable starter checklist suggestions; custom additions/removals
   persist for that contractor.
3. Company-level and worker-level evidence do not get mixed; no-expiry requirement is supported without
   false expiry reminders.

   CONFIDENTIAL  •  ECOMPEE  •  11

## PDF page 12

                                                                            ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

4. Requirements, templates and subcontractor details remain hidden from unrelated tenants in UI/API checks.
5. Research-based Irish example requirements are visibly marked for customer/professional verification
   rather than represented as certified legal mandates.

Scope note: Examples for Ireland may reference Safe Pass, CSCS, insurance, safety statements, work-at-height, equipment
evidence and similar categories where applicable. The customer is responsible for the suitability of the actual mandatory
checklist and any specialist compliance/legal review. Bulk import and complex project/site controls remain V2.

Phase 2 • Milestone 4  |  Secure uploads, review decisions, expiry automation & All Action Safety

TARGET DURATION  approximately 2 weeks

Objective: make the complete document collection, acceptance and renewal workflow usable for real
subcontractors.

Deliverables

 •  Generate scoped, signed, expiring, optionally revocable upload links and email document-request notifications
   to subcontractor contacts; provide resend/reissue controls.
 •  Build simple phone-friendly upload page showing required/outstanding items, file progress, successful
   submissions and replacement requests. Accept configured PDFs/common image formats subject to size/type
   validation.
 •  Store files privately with access authorised against organisation and request scope; add upload content-
   validation/malware-handling controls compatible with chosen hosting architecture.
 •  Create authorised reviewer queue with file preview/download, document metadata entry/correction,
   accept/reject with reason, notes, resubmission, reviewer identity and timestamps.
 •  Implement 60/30/15 days before expiry, expiry-day reminders and basic after-expiry flagging; handle non-
   expiring documents and configurable company-level settings, logs and test fixtures.
 •  Update dashboards when documents arrive, are accepted/rejected or expire; include reminder history and
   appropriate admin notification flows.
 •  Add basic All Action Safety “Arrange Training” button when relevant training evidence is missing, expiring or
   expired. Capture course, company, contact details, location and number of trainees; obtain affirmative
   consent; email enquiry to nominated All Action Safety address and show confirmation.
Acceptance criteria / live demonstration

1. A valid test link opens an isolated requirement checklist without account creation and accepts a mobile
   PDF/image upload.
2. An expired, revoked or unrelated link cannot disclose or upload another organisation’s files; unauthorised
   downloads are refused.
3. New file appears Awaiting Review and can be accepted/rejected by an authorised reviewer with persistent
   reason/history; rejection supports a new upload.
4. Controlled test dates trigger reminders at 60/30/15 days and expiry, with no inappropriate reminder for non-
   expiring documents.
5. An Arrange Training enquiry sends all consented fields to All Action Safety with a confirmation; without
   consent no enquiry is transmitted.
6. Dashboard counts and document statuses change after upload/review/expiry events, without implying
   automatic statutory compliance.

Scope note: the basic training feature is a consent-based email enquiry followed up offline. Provider scheduling, booking,
attendance, training completion tracking and partner portals belong to the V2 coordination module.

                                                                                                            CONFIDENTIAL  •  ECOMPEE  •  12

## PDF page 13

                                                                             ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

Phase 2 • Milestone 5  |  Stripe billing, reports, security verification & live deployment

TARGET DURATION  1.5–2 weeks

Objective: release an operable, documented MVP under client-controlled production accounts.

Deliverables

 •  Configure Stripe hosted checkout, test-mode subscription lifecycle/webhooks, customer billing portal, payment
   state handling and monthly/annual plan selection.
 •  Configure initial Starter and Professional subscription plans plus an Enterprise/Managed contact option.
   Product-plan prices, annual options, limits and included features must be editable through the agreed
   configuration/provider setup and must be confirmed by Patrick before go-live; do not hard-code these settings
   into UI components.
 •  Implement essential plan access and entitlement limits; handle activation, cancellation, payment failures and
   subscription changes consistently.
 •  Finish essential contractor/admin reporting: missing, awaiting review, accepted/expired/expiring, request
   activity, renewal needs and CSV export with appropriate tenant filters; add owner subscription/usage
   overview.
 •  Publish the agreed lean responsive public landing experience and integrate contact/demo CTA, approved
   marketing copy and legal links supplied by the client. Full CMS/content marketing is not included.
 •  Set up AWS EU-region or equivalent client-approved provider, domain DNS, TLS/SSL, production environment,
   private document storage, database, backup/restore runbook, monitoring/logging and transactional email.
 •  Execute regression and security/tenant isolation checks, responsive/mobile tests, file validation, reminder and
   Stripe flows; resolve release-blocking defects.
 •  Handover deployed URLs, client-admin credentials setup guidance, source/migrations, environment variable
   checklist (secrets shared securely), API/deployment notes, operational runbook and brief admin walkthrough.
Acceptance criteria / live demonstration

1. Test customer completes monthly/annual subscription checkout; Stripe webhook state activates,
   renews/cancels the correct organisation without duplicate entitlement changes.
2. Owner can view tenants and subscriptions; contractor can access only its own dashboard, records, files and
   reports across UI/API.
3. One full test from signup     create subcontractor     assign requirements     send link     mobile upload     →                         →                         →            →                  →
   review     expiry reminder     training enquiry     report completes.→                    →                    →
4. Basic reports and CSV export match corresponding records and filters; pending review is not reported as
   approved.
5. Backup is restored successfully in a controlled test; monitoring, TLS, private storage and access-control tests
   are evidenced.
6. Client can access production, GitHub, editable Figma, cloud/billing/email consoles and deploy/operations
   documentation; formal acceptance and go-live checklist are signed off.
   Scope note: client provides/approves the domain, brand assets, All Action Safety destination address, approved marketing/legal
   text, Stripe ownership/verification and any other required provider accounts. Independent penetration testing, cloud
   subscription invoices and qualified regulatory/legal review are outside developer implementation tasks.

   CONFIDENTIAL  •  ECOMPEE  •  13

## PDF page 14

                                                                          ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

7  |  V2 – optional follow-on product modules (not MVP)

These two modules are documented for architectural continuity. They are not part of the first release and must
not block the MVP. Their user stories, final roles and boundaries will be approved when the customer authorises
their implementation.

V2 Module A  |  Training & Certification Coordination

ESTIMATED IMPLEMENTATION DURATION  approximately 2 weeks

Purpose: extend the MVP’s one-way All Action Safety enquiry into a tracked internal coordination workflow
while letting customers choose their own training providers.

 •  Turn training enquiries into trackable requests with unique IDs, customer and worker references, dates and
   assigned coordinators.
 •  Internal admin view to triage requests, assign All Action Safety or another approved provider, record contact
   activity and proposed training details.
 •  Track stages such as New, Contacted, Proposed, Booked, Completed, Cancelled and Replacement Certificate
   Requested.
 •  Record provider and course information, preferred dates/location, trainee count, contact notes and follow-up
   history.
 •  Capture new certificate evidence following training and send it into existing document review/approval flow.
 •  Notify relevant contractor/admin when a training action changes; retain audit and consent history.
 •  Do not claim to provide a full external training booking marketplace, automatic availability inventory or
   provider payments without a new agreement.
Provisional acceptance: a training request created from an expiring certificate appears in coordinator queue;
authorised staff assign provider/update status; customer sees status; replacement evidence is uploaded and
reviewed; unrelated customer requests remain segregated.

V2 Module B  |  Managed Compliance Administration

ESTIMATED IMPLEMENTATION DURATION  approximately 3 weeks

Purpose: offer a separately subscribed/documented outsourced administration service, without transferring legal
compliance accountability to ECOMPEE.

 •  Dedicated internal managed-service dashboard with authorised staff roles and explicit assignment to customer
   organisations.
 •  Queue missing documents, outstanding upload requests, pending reviews, expired items, reminders and
   follow-up tasks.
 •  Assigned staff can request evidence, chase subcontractors, add internal notes and capture calls/emails/activity
   history within permission boundaries.
 •  Workload allocation, status/escalation tags, due dates, basic customer service summaries and monthly
   reporting.
 •  Customer-level visibility into actions performed on their behalf; detailed reviewer identity and event history.
 •  Restrict internal users to assigned accounts; preserve customer or appropriately qualified human final
   decision on legal/technical compliance.
 •  Any managed-service operating policies, staffing responsibilities and response-time commitments will be set
   by the business separately from software implementation.

                                                                                                         CONFIDENTIAL  •  ECOMPEE  •  14

## PDF page 15

                                                                        ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

Provisional acceptance: ECOMPEE manager assigns one customer to a staff member; that user sees only assigned
tenants, follows up an outstanding request, records actions and produces a customer summary; other tenants are
inaccessible.

 FUTURE MODULE                     MVP STATUS                       EST. BUILD TIME                   ACCEPTANCE
                                                                                                      MILESTONE

                                                                                                      Track request     →
 Training & Certification          Not in MVP                       About 2 weeks                     provider/booking     →
 Coordination                                                                                         completion     →
                                                                                                      replacement certificate

                                                                                                      Assigned staff can chase
 Managed Compliance                Not in MVP                       About 3 weeks                     docs, log actions and
 Administration                                                                                       report only on assigned
                                                                                                      tenants

 Both modules when                                                  About 5 weeks                     Each module
 approved                          Separate V2 backlog              sequentially                      independently tested and
                                                                                                      approved

8  |  Longer-term roadmap (not in current delivery)

Regulatory intelligence.  Country-specific, source-maintained, professionally validated UK/UAE/other
   jurisdiction requirement libraries; version controls and provenance; richer project/site/industry profiles.
Advanced reporting.  Analytical dashboards, complex exports and PDF packs, scheduled reporting, custom
   fields/filters, site/project-based compliance tracking and trend analytics.
Onboarding & operations.  Bulk CSV/Excel import, advanced onboarding, subcontractor reusable
   accounts/profiles, richer organisation hierarchies and permission models.
AI assistance.  Optional document categorisation and extraction of dates, insurance details, certificate data and
   missing fields, all reviewable and never an automated legal decision.
Integrations & communication.  Email extensions, WhatsApp/SMS, enterprise APIs, HR/ERP integrations,
   approved training-provider network and deeper external-system workflows.
International productisation.  Multilingual support, multi-currency, country-specific
   terminology/timezone/date preferences and extended commercial subscription capabilities.
Enterprise resilience.  Additional compliance reporting, SSO, deeper audit/retention tooling, independent
   security assessments and high-availability infrastructure as customer needs justify.
No implementation work or delivery dates for these ideas are authorised in this roadmap. Record future
requirements separately and design modular foundations now so later work does not require an unnecessary
rewrite.

9  |  Brand, public website, subscription plans & design system

9.1  Brand decisions already supplied

 TOPIC                                                              CLIENT BRIEF / DESIGN DIRECTION

                                                                                                      CONFIDENTIAL  •  ECOMPEE  •  15

## PDF page 16

                                                                             ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 Name and message                                                        ECOMPEE — “Let’s Make It Easy”; efficient, reliable,
                                                                         straightforward compliance administration.

 Visual tone                                                             Modern, minimal, professional and premium SaaS;
                                                                         uncluttered views for large and small contractors.

                                                                         Deep navy; teal/turquoise; white and light grey;
 Preferred colours                                                       green/amber/red for statuses. Designer to propose two
                                                                         alternatives.

 Competitor reference                                                    Boxcore establishes category context, but ECOMPEE must
                                                                         have independent look and simpler navigation, not a copy.

 UX priority                                                             A contractor logs in and immediately sees missing/expired
                                                                         docs, awaiting reviews and the next action.

                                                                         No final asset. Client may commission/share one; team can
 Logo                                                                    explore optional 2–3 concepts if confirmed. Independent
                                                                         icon requested.

 Priority devices                                                        Desktop for full administration; mobile-first subcontractor
                                                                         uploads; tablet and mobile contractor views.

9.2  Public-facing experience and provisional plans

Design the marketing journey around Homepage     Features     How It Works     Pricing     Contact / Request Demo→           →                 →         →
or Start Subscription     Login / Signup. Main benefit messaging: one dashboard, automated document requests →
and reminders, secure uploads, editable checklists, missing/expired visibility and All Action Safety training
enquiry.

 PLAN                                            PROVISIONAL POSITIONING                         IMPLEMENTATION NOTE

                                                 Entry tier — smaller contractors,               Configurable limits/features; client
 Starter                                         limited subcontractor records                   supplies approved plan settings
                                                                                                 before activation

                                                 Growing contractors — broader                   Monthly and annual Stripe
 Professional                                    subcontractor and document usage                support; client confirms limits and
                                                                                                 feature gates

                                                 Enterprise enquiries and optional               Contact/demo route in MVP; full
 Enterprise / Managed                            managed-service interest                        managed-service software is a V2
                                                                                                 module

Subscription plans and limits must be configurable in the initial setup rather than buried in UI code. The client
supplies final commercial plan settings and approved legal, privacy, cookie and marketing text. The product must
not imply that uploading or accepting evidence automatically establishes statutory compliance.

10  |  Architecture, data protection & non-functional controls

 LAYER                                                                   RECOMMENDED BASELINE

 Web / UI                                                                Next.js + React; responsive design system; accessible forms
                                                                         and client-controlled Figma

 Backend / jobs                                                          Node.js API and background email/reminder workers with
                                                                         idempotent processing

                                                                                                             CONFIDENTIAL  •  ECOMPEE  •  16

## PDF page 17

                                                                             ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 Database                                                                PostgreSQL; tenant-linked records, migrations, referential
                                                                         integrity, backups

 Storage                                                                 Private object storage (e.g. AWS S3) with short-lived signed
                                                                         file access and server-side authorisation

 Infrastructure                                                          Client-owned AWS account in EU region (or approved
                                                                         equivalent), HTTPS, private configuration and monitoring

 Identity                                                                Secure sessions, appropriate password policies/reset, role-
                                                                         based access and protections for privileged admin access

                                                                         Approved transactional email provider for
 Email / billing                                                         requests/reminders/enquiries; Stripe hosted billing and
                                                                         verified webhooks

 Auditability                                                            Material user, document, review, request and billing events
                                                                         have identity, tenant and timestamp context

10.1  Tenant segregation and document security

 •  Every tenant-owned database record carries an organisation reference; every authenticated request checks
   membership and role before reading or changing it.
 •  Cross-tenant access is rejected at the API/service layer; database row policies can provide additional defence in
   depth where appropriate.
 •  No unprotected public document storage; temporary download URLs are issued only after access checks.
   Upload link scope is specific to the intended request and expires.
 •  Use safe file-type/size limits, content validation and appropriate scanning/quarantine workflow; do not rely
   exclusively on file extensions.
 •  Encrypt data in transit and at rest with provider features; restrict cloud credentials by least privilege,
   rotate/revoke credentials and protect secrets.
 •  Keep audit records for submitted/reviewed documents, approvals and rejections, alerts, training enquiries and
   important account actions.
 •  Implement automated backups and a documented restoration test, plus basic monitoring and actionable error
   handling.
 •  Support privacy-conscious data collection, access and deletion processes suitable for the initial Irish/EU
   customer context; legal GDPR review, retention schedules, DPIA or DPA drafting require client/qualified
   advisers.

10.2  Compliance accuracy and human decisions

ECOMPEE helps track whether evidence has been provided and accepted against each customer’s selected
criteria. It does not determine that a contractor is legally or technically compliant, that an insurance policy offers
adequate cover or that qualifications are officially valid. Research-based Irish example lists (e.g., Safe Pass, CSCS,
insurance, safety statements) require approval by the customer or suitably qualified Irish adviser before being
treated as mandatory. Advanced source-verified jurisdiction rules are not included in the fixed MVP.

11  |  QA, security test matrix & final release gate

 TEST AREA                                                               OBSERVABLE RESULT

                                                                                                             CONFIDENTIAL  •  ECOMPEE  •  17

## PDF page 18

                                                                             ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

 Authentication                                                          Invalid login refused; password reset/verification works;
                                                                         expired sessions rejected.

 Authorisation                                                           Company staff cannot perform owner-only actions;
                                                                         restricted staff cannot approve outside permission.

 Tenancy                                                                 Company A cannot query, upload to, download, export or
                                                                         view Company B data via direct IDs, APIs or links.

 Upload links                                                            Valid scoped link works; expired/altered/revoked token fails;
                                                                         upload page exposes no unrelated contacts/files.

 Files                                                                   Supported PDF/image upload works; unsafe type/oversize
                                                                         rejected; objects not anonymously public.

 Review                                                                  Submitted     awaiting     accepted/rejected; rejection reason, →           →
                                                                         actor, time and resubmission correctly retained.

 Expiry                                                                  60/30/15 and expiry-day tests; non-expiring items not falsely
                                                                         flagged; accepted replacement resets expiry.

 Training                                                                Arrange Training only sends on consent; email includes
                                                                         required fields and recipient; confirmation shown.

 Billing                                                                 Stripe test activation, cancellation, renewal, payment failure
                                                                         and idempotent webhook processing.

 Reports                                                                 UI totals and CSV counts reflect test data; own-organisation
                                                                         filtering; reviewer states not conflated.

 Responsive UX                                                           Primary actions usable on representative
                                                                         phone/tablet/desktop widths; forms readable and navigable.

 Operational resilience                                                  Backup/restore demonstration, TLS, secrets separation,
                                                                         monitoring and handover document check.

Release-blocking issues affecting tenant separation, authentication, private documents, subscription accuracy or
core workflows must be resolved before final acceptance. An independent developer may inspect the code when
agreed, but an external audit is a separate engagement.

12  |  Collaboration, reviews & engineering workflow

 Kickoff and design access.  The client authorised initial design discovery from 16 November 2026. The
   team committed to sharing progress updates and design previews. Use the latest client-approved brief,
   not old project names, as the working source of truth.
 Client checkpoints.  Share initial branding/direction for review, then the linked Figma baseline. After
   design sign-off, provide a staging demonstration, test evidence and summary for each development
   milestone. Share regular progress notes during active work.
 Issue tracking.  Maintain a clear issue log with ownership, severity, reproduction steps, decisions, missing
   client inputs, and acceptance evidence. Flag ambiguities immediately rather than inventing
   requirements.
 Milestone demonstration.  Use Figma preview for M1; use a live staging link and repeatable test scenarios
   for M2–M5. Demonstrate from each user role, including negative permissions cases.
 Acceptance rule.  A milestone is complete only when its listed functionality can be demonstrated and the
   client has reviewed the relevant outputs. Record feedback and required corrections before moving to
   the next stage.

                                                                                                             CONFIDENTIAL  •  ECOMPEE  •  18

## PDF page 19

                                                                        ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

Delivery timeline.  Work toward the overall 8–10-week programme estimate, communicate blockers
   quickly, and protect the agreed functionality if development takes longer. Any genuinely new feature
   must be evaluated separately.
Scope control.  Keep later-version features out of MVP unless they are formally approved as a change. Do
   not replace an agreed MVP feature with unrelated enhancements.

13  |  Handover, intellectual property and accounts

•  Patrick / ECOMPEE owns and administers the GitHub repository from the beginning, with regular (generally
   daily during active coding) commits and access to project progress.
•  Patrick owns the approved editable Figma source, product-specific graphic assets delivered under the agreed
   design scope, and all commissioned application source code / database schema/migrations, subject to third-
   party and open-source licences.
•  Hosting, domain/DNS, AWS/cloud, Stripe, business email and related provider accounts are created and billed
   in ECOMPEE-controlled accounts, with developers granted only the access required.
•  Provide production and staging deployment instructions, dependency/environment checklist, setup/migration
   commands, major API notes, user/admin guidance, backup/restore notes and known operational limitations.
•  Secrets and payment credentials are transferred only through secure client-controlled methods; no live
   passwords/keys appear in a public document or repository.
•  The platform is documented to allow an appropriately qualified replacement developer to maintain and
   extend it without forced long-term reliance on the original team.
•  Any third-party stock assets, cloud services, open-source components or provider licence terms remain
   governed by their own licences and bills.

14  |  Included post-launch maintenance and marketing guidance

14.1  Two months of post-launch MVP bug maintenance

For two calendar months following the agreed production go-live, the delivery team addresses reproducible
technical defects in the implemented MVP, including problems uncovered when real customers start using it.
Examples: form failures, missing permissions, incorrect reminder dates, Stripe webhook errors, and broken
upload/review workflows. Treat security and tenant-data exposure issues as priority incidents.

Maintenance is for fixing agreed functionality, not an unlimited backlog of redesigns, extra modules, new
integrations or legally verified regulatory content. Record and triage incidents, reproduce the issue, add
regression tests and document the correction.

14.2  Basic launch and marketing support

Support includes review of launch messaging and calls to action, guidance on clear marketing-page headings,
basic technical SEO-friendly structure, analytics configuration advice and initial launch recommendations.
Running ongoing advertising campaigns or creating a large marketing content programme is not an engineering
MVP task.

14.3  Longer-term support after the initial maintenance period

Future product improvements, hosting operations, feature requests and any ongoing maintenance arrangements
should be agreed in a later service plan with clearly documented responsibilities and escalation routes.

                                                                                                       CONFIDENTIAL  •  ECOMPEE  •  19

## PDF page 20

                                                                         ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

15  |  Infrastructure, dependencies & owner inputs

15.1  External services and operational dependencies

Production requires a client-owned approved cloud account (preferably an EU-region deployment),
application/server runtime, PostgreSQL database, private document storage, backups, monitoring, transactional
email and a domain with DNS/TLS. Select actual services based on confidentiality, security, scale and operational
manageability; record the chosen services and credentials process in the runbook.

Stripe, DNS/domain, email and cloud services are external provider accounts controlled by Patrick. Do not place
live secrets in source code, documentation screenshots or shared chat messages. Technical setup, deployment and
account-handover guidance are part of the developer workflow.

15.2  Inputs and decisions needed from ECOMPEE

 •  Confirm the preferred logo path and provide a finished logo/icon, or explicitly commission optional concepts.
   No final ECOMPEE logo currently exists.
 •  Approve the brand palette (navy/teal preference or one of two alternatives) and initial dashboard / landing-
   page direction before detailed Figma sign-off.
 •  Confirm final Starter and Professional product-plan settings, annual billing behaviour, usage limits and which
   features apply to each tier. These values are product configuration, not developer estimates.
 •  Provide official ECOMPEE contact details, domain, All Action Safety enquiry destination email and approved
   copy/legal/privacy/cookie/terms information for public pages.
 •  Grant or establish client-controlled GitHub, hosting/cloud, DNS, Stripe and transactional email accounts by the
   relevant deployment stage.
 •  Provide sample subcontractor documents, common trades, required insurance/training fields and example
   Irish checklists for usability/testing; obtain qualified approval for regulatory applicability.
 •  Provide timely milestone review, design feedback, test-company representatives and agreement on which
   release-blocking issues must be resolved before acceptance.

15.3  Open implementation details to resolve during design

Resolve and document the exact staff-role names, checklist categories, report/CSV columns, file-size thresholds,
email copy, plan usage limits, cloud provider, and All Action Safety enquiry destination. Use a lightweight
decision log and avoid adding substantial new workflows without approval.

16  |  Final acceptance and start-of-work checklist

 CHECKPOINT                                                          PASS CONDITION

 Design approval                                                     Linked Figma journeys, mobile states and core
                                                                     screens approved; branding/logo status noted.

 Scope baseline                                                      MVP deliverables and V2 exclusions understood by
                                                                     engineering and reviewed with client.

 Engineering sequence                                                M1 design followed by M2–M5 development; each
                                                                     milestone has a working demo and tests.

 Communication                                                       Daily/regular progress updates during active work;
                                                                     blockers and client questions surfaced promptly.

                                                                                                        CONFIDENTIAL  •  ECOMPEE  •  20

## PDF page 21

                                                                          ECOMPEE  /  DEVELOPER IMPLEMENTATION  /  18 NOV 2026

                                                                      Client-owned repository/staging configured; sample
 Developer readiness                                                  data, email destination and branding inputs
                                                                      requested.

 Production release                                                   Security matrix, full journey, Stripe, backup/restore
                                                                      and handover pass.

 Maintenance start                                                    Two-month bug-maintenance period begins on agreed
                                                                      production launch date.

Sign-off verifies that MVP and future-module boundaries are understood, designs are approved, test evidence
exists for every module, and production/account ownership is handed over. The project advances from Figma
sign-off through four development milestones to live release and two months of post-launch issue support.

Appendix A  |  Inputs and requirements traceability

This guide combines: (1) the original 40-page Certivo specification, subsequently renamed Subviq and then
ECOMPEE; (2) client messages defining the MVP workflow, five milestones, security, support and ownership; and
(3) the 11-page 17 November branding/UX brief. For engineering purposes, the later agreed MVP scope takes
precedence over optional ideas in the original broad product vision.

 •  Original business specification: company roles, documents, configurable requirements, reviewer
   accountability, audits, privacy, renewal workflow, international ambitions and later-phase feature catalogue.
 •  Confirmed MVP: five milestones over an estimated 8–10 weeks; editable Figma, source ownership, tenant
   segregation, document lifecycle, subscriptions and post-launch defect support.
 •  November 16 addendum: basic All Action Safety email enquiry is included in the first release; full course
   booking is postponed. Mobile-friendly access applies to contractor and upload views.
 •  November 17 brand brief: ECOMPEE name and slogan, navy/teal direction, Boxcore as a category reference
   only, Irish construction initial market, future sector expansion and configurable
   Starter/Professional/Enterprise product plans.
 •  Latest developer/customer design discussion: final logo was not yet supplied; initial logo concept production
   will be confirmed separately rather than silently assumed.

                                                                                                         CONFIDENTIAL  •  ECOMPEE  •  21
