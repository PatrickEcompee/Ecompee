# ECOMPEE frontend implementation

## Scope and guardrails

The App Router contains public marketing pages, authenticated tenant routes, platform-admin routes and an unavailable upload-link route. Login uses Auth.js Credentials with active MongoDB users; signup, verification, password reset and invitation flows have UI/API implementations and are available without a production-environment gate, but remain unverified for public launch. Tenant layouts and API operations perform server-side session/tenant checks. Subcontractor, worker, evidence metadata, checklist, team and import paths have connected operations; document uploads/review, billing operations, reminders and most remaining workspace panels do not.

Authenticated tenant screens use the reducer/provider under `src/frontend/features/workspace` for UI state and overlay API-backed subcontractor/worker records. The public `/upload/[token]` route deliberately refuses to validate or display token data until a server-side upload-request service exists.

Figma reference: [ECOMPEE design file](https://www.figma.com/design/1qns7uaLP7kUA8uUFLY1Hv/Ecompee?node-id=0-1&t=QS4jmqnZI9E5ZVEq-1).

## Figma inspection record

The Figma file was accessible. The `Main Design` and `Platform Admin` page metadata, named top-level frame inventory, and canvas overview were inspected. Detailed design context and screenshots were retrieved for Home, Features and Pricing. These showed the navy `#061626`, electric green `#70F000`, white, Plus Jakarta Sans body text, Sora headings, photographic construction imagery, a 72px public header, dense dark operations UI and EUR plan cards. The supplied brand baseline agrees with the retrieved marketing designs; no observed discrepancy was found.

The Figma MCP then reported its account plan call limit. Detailed visual inspection was not possible for every listed frame, particularly operations, auth, upload, dialogs and admin screens. Those screens are implemented from available frame names, product requirements and the visible overview. They are not claimed to be pixel-verified against their individual Figma frames. Reopen the file with an available Figma integration and compare these screens before final design sign-off.

The built public home page was also reviewed in browser screenshots at 1440×1000 and 390×844. The construction hero and responsive marketing layout render at both sizes, with no visible page-wide horizontal overflow. Workspace layouts were interaction-tested at the desktop browser default; individual workspace screenshots still need comparison against their source Figma frames.

## Implemented route map

| Route                                                          | Screen / behavior                                                                                                | Figma correspondence                                                  | Status                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `/`                                                            | Public home, hero, feature summary, workflow, provisional plans, CTA and footer                                  | Home `1:2`                                                            | Context and screenshot inspected; implemented                              |
| `/features`                                                    | Feature stories, evidence distinction and CTA                                                                    | Features `1:1251`                                                     | Context and screenshot inspected; implemented                              |
| `/how-it-works`                                                | Workflow steps                                                                                                   | How it works `1:2058`                                                 | Metadata/overview only; implemented from product flow                      |
| `/pricing`                                                     | Monthly/annual display toggle, provisional plans and FAQs                                                        | Pricing `3:2`                                                         | Context and screenshot inspected; implemented                              |
| `/contact`                                                     | Demo enquiry form shown as unavailable; no submission                                                             | Contact `3:1008`                                                      | Contact service not connected                                              |
| `/login`                                                       | Auth.js Credentials login against active MongoDB users                                                           | Log in `5:1973`                                                       | Connected; manual security verification remains                            |
| `/signup`, `/signup/verify`                                    | Registration and verification UI/API flows                                                                       | Sign Up `5:2055`, Sign Up OTP `5:2215`                                | Available in all environments; manual security verification remains       |
| `/forgot-password`, `/forgot-password/sent`, `/reset-password` | Password reset UI/API flows                                                                                      | Forgot Password `6:2356`, link sent `6:2467`, Reset Password `7:2545` | Available in all environments; manual security verification remains       |
| `/workspace/[organizationId]/*`                                | Authenticated tenant dispatcher; subcontractors, workers, compliance, team and imports have connected operations | Main dashboard frames below                                           | Partially connected; remaining workflows show unavailable states          |
| `/admin/requirements`                                          | Super Admin editor for platform starter requirement templates                                                    | Platform Admin frames below                                           | Connected to platform-only API; other admin panels show unavailable states |
| `/upload/[token]`                                              | Safe inactive state; does not trust or reveal token data                                                         | Secure Document Upload `59:29716`                                     | Server validation intentionally pending                                    |

## Figma top-level frame inventory

IDs are included to make later visual comparison direct. Repeated names refer to distinct state/variant frames in the source file.

### Main Design page

| Group               | Frames                                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public              | Home `1:2`; Features `1:1251`; How it works `1:2058`; Pricing `3:2`; Contact `3:1008`                                                                                                                                                                                                                                                                               |
| Auth and upload     | Secure Document Upload `59:29716`; Log in `5:1973`; Sign Up `5:2055`; Sign Up OTP `5:2215`; Forgot Password `6:2356`; Forgot Password Link Send `6:2467`; Reset Password `7:2545`                                                                                                                                                                                   |
| Contractor base     | Overview `33:2`; Subcontractors `33:3210`; Workers `42:14585`; Documents `42:33209`; Documents `57:22890`; Review Queue `57:27628`; Profile `57:28431`; Expirey `48:41594`; Review Queue `48:43181`; Request Queue `53:4974`; Report `54:15064`; Team `54:16206`; Billing `55:17735`; Settings `55:20317`; Profiles `55:21610`; Billing `55:19592`; Team `54:17342` |
| Checklist states    | Checklist `54:6478`; `54:14522`; `54:8382`; `54:12464`; `54:12978`; `54:13492`; `54:14006`                                                                                                                                                                                                                                                                          |
| Document states     | Documents `47:38062`; `57:23273`; `47:39475`; `57:23537`; `47:40512`; `57:23803`                                                                                                                                                                                                                                                                                    |
| Worker flows        | Add Workers `42:16418`; worker Details `42:21264`; Request Document `42:23493`; `42:25843`; `42:28296`; `42:30774`                                                                                                                                                                                                                                                  |
| Subcontractor flows | Subcontractor Details `33:6828`; Archived Status `37:9436`; arrange training `37:10455`; arrange training `37:11328`; Archived Empty state `37:12519`; Add New Subcontractors `33:4739`; Edit New Subcontractors `36:8650`                                                                                                                                          |
| Shared              | Header `33:2993`                                                                                                                                                                                                                                                                                                                                                    |

### Platform Admin page

Admin Dashboard `60:31517`; Customers `62:33027`; User and roles `70:11330`; Subscription `74:12886`; Document Status `74:14054`; Platform Settings `74:14901`, `74:15555`, `74:16229`, `74:16595`, `74:16760`, `74:16925`, `74:17090`; Audit Logs `74:19792`; Profile `74:20415`; Customers `70:9641`, `70:10450`.

## Interaction contract

- The data grid supports text search, status filter, sortable columns, pagination, empty state and no-results reset.
- Unconnected workspace screens show unavailable UI and do not create client-side business records. Authenticated tenant list/create/update/archive operations for supported subcontractor and worker data call their APIs; document workflows remain unconnected.
- The contact form is disabled until a submission service is connected. Login uses Auth.js credentials for provisioned users. Signup, verification, invitations and reset have API flows available in all environments but are not manually verified for public launch. `/workspace` and organization routes require an active session and membership.
- Light/dark theme toggle uses the existing theme provider. Layouts collapse for phone widths; navigation is keyboard reachable and announces its open state.

## Next design verification

When Figma access is available again, compare each named frame above at the source desktop width (1280px) and at phone/tablet breakpoints, with particular attention to dashboard tables, dialogs and status variants. Record concrete differences here and in `DESIGN.md`; do not infer unseen design tokens from frame names alone.
