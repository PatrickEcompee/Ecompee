import "server-only";

export type EmailTemplateContent = {
  text: string;
  html: string;
};

const colors = {
  navy: "#061626",
  green: "#70F000",
  body: "#F3F6F8",
  surface: "#FFFFFF",
  text: "#152B3A",
  muted: "#5B6D79",
  border: "#DCE4E9",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function emailShell(preheader: string, content: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ECOMPEE</title>
  </head>
  <body style="margin:0;padding:0;background-color:${colors.body};font-family:Arial,Helvetica,sans-serif;color:${colors.text};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:${colors.body};">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;">
            <tr>
              <td height="5" style="height:5px;line-height:5px;font-size:0;background-color:${colors.green};">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:22px 30px;background-color:${colors.navy};color:#FFFFFF;font-size:18px;font-weight:700;letter-spacing:2px;">ECOMPEE</td>
            </tr>
            <tr>
              <td style="padding:32px 30px;background-color:${colors.surface};">${content}</td>
            </tr>
            <tr>
              <td style="padding:18px 30px;background-color:#EAF0F3;border-top:1px solid ${colors.border};color:${colors.muted};font-size:12px;line-height:1.6;">
                ECOMPEE · Let’s Make It Easy
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function heading(title: string): string {
  return `<h1 style="margin:0 0 14px;font-size:25px;line-height:1.3;font-weight:700;color:${colors.navy};">${title}</h1>`;
}

function paragraph(content: string, extraStyles = ""): string {
  return `<p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:${colors.text};${extraStyles}">${content}</p>`;
}

function actionButton(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
    <tr><td align="center" bgcolor="${colors.green}" style="border-radius:8px;background-color:${colors.green};">
      <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 24px;border:1px solid ${colors.green};border-radius:8px;color:${colors.navy};font-size:15px;font-weight:700;line-height:1.2;text-decoration:none;">${escapeHtml(label)}</a>
    </td></tr>
  </table>`;
}

export function createVerificationEmailTemplate(code: string): EmailTemplateContent {
  const text = `Your ECOMPEE verification code is ${code}. It expires in 15 minutes. If you did not request this, ignore this email.`;
  const html = emailShell(
    "Your ECOMPEE verification code.",
    `${heading("Verify your email")}
      ${paragraph("Enter this code in ECOMPEE to verify your email address.")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px;border-collapse:separate;border-spacing:0;">
        <tr><td align="center" style="padding:18px 12px;border:1px solid ${colors.border};border-radius:10px;background-color:#F6F9FA;color:${colors.navy};font-family:Arial,Helvetica,sans-serif;font-size:30px;font-weight:700;letter-spacing:9px;">${escapeHtml(code)}</td></tr>
      </table>
      ${paragraph("This verification code expires in 15 minutes.", `color:${colors.muted};`)}
      ${paragraph("If you did not request this, ignore this email.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}

export function createInvitationEmailTemplate(input: {
  organizationName: string;
  invitationUrl: string;
}): EmailTemplateContent {
  const organizationName = escapeHtml(input.organizationName);
  const text = `You have been invited to join ${input.organizationName} on ECOMPEE. This invitation expires in 48 hours. If you were not expecting it, ignore this email.\n\n${input.invitationUrl}`;
  const html = emailShell(
    `You have been invited to join ${input.organizationName} on ECOMPEE.`,
    `${heading("You’ve been invited")}
      ${paragraph("You have been invited to join ECOMPEE.")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;border-collapse:separate;border-spacing:0;">
        <tr><td style="padding:15px 18px;border:1px solid ${colors.border};border-radius:8px;background-color:#F6F9FA;color:${colors.navy};font-size:16px;font-weight:700;">${organizationName}</td></tr>
      </table>
      ${actionButton("Accept invitation", input.invitationUrl)}
      ${paragraph("This invitation expires in 48 hours.", `color:${colors.muted};`)}
      ${paragraph("If you were not expecting it, ignore this email.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}

export function createDocumentRequestEmailTemplate(input: {
  organizationName: string;
  subcontractorName: string;
  documents: string[];
  message: string;
  uploadUrl: string;
  expiresAt: Date;
}): EmailTemplateContent {
  const expiry = input.expiresAt.toLocaleDateString("en-IE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Dublin",
  });
  const text = [
    `${input.organizationName} has requested documents from ${input.subcontractorName} through ECOMPEE.`,
    input.message,
    `Documents requested:\n${input.documents.map((name) => `- ${name}`).join("\n")}`,
    `Upload them using this secure link. No ECOMPEE account is needed. The link expires on ${expiry}.`,
    input.uploadUrl,
  ]
    .filter(Boolean)
    .join("\n\n");
  const documents = input.documents
    .map(
      (name) =>
        `<tr><td style="padding:10px 14px;border-top:1px solid ${colors.border};color:${colors.navy};font-size:14px;">${escapeHtml(name)}</td></tr>`,
    )
    .join("");
  const html = emailShell(
    `${input.organizationName} has requested documents through ECOMPEE.`,
    `${heading("Documents requested")}
      ${paragraph(`<strong>${escapeHtml(input.organizationName)}</strong> has requested documents from <strong>${escapeHtml(input.subcontractorName)}</strong>.`)}
      ${input.message ? paragraph(escapeHtml(input.message)) : ""}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;border:1px solid ${colors.border};border-radius:8px;border-collapse:separate;border-spacing:0;background-color:#F6F9FA;">
        <tr><td style="padding:10px 14px;color:${colors.muted};font-size:12px;font-weight:700;letter-spacing:1px;">DOCUMENTS REQUESTED</td></tr>
        ${documents}
      </table>
      ${actionButton("Upload documents", input.uploadUrl)}
      ${paragraph(`No ECOMPEE account is needed. This secure link expires on ${escapeHtml(expiry)} and shows only the documents in this request.`, `color:${colors.muted};`)}
      ${paragraph("If you were not expecting this request, contact the sender before uploading.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}

export function createPasswordResetEmailTemplate(resetUrl: string): EmailTemplateContent {
  const text = `Use this link to reset your password. It expires in 30 minutes. If you did not request this, ignore this email.\n\n${resetUrl}`;
  const html = emailShell(
    "Use the secure link to reset your ECOMPEE password.",
    `${heading("Reset your password")}
      ${paragraph("We received a request to reset your ECOMPEE password.")}
      ${actionButton("Reset password", resetUrl)}
      ${paragraph("This link expires in 30 minutes.", `color:${colors.muted};`)}
      ${paragraph("If you did not request this, ignore this email.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}

export function createExpiryReminderEmailTemplate(input: {
  organizationName: string;
  documentName: string;
  ownerName: string;
  expiryDate: string;
  daysLeft: number;
  documentUrl: string;
}): EmailTemplateContent {
  const [year, month, day] = input.expiryDate.split("-").map(Number);
  const expiry = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const status =
    input.daysLeft > 1
      ? `expires in ${input.daysLeft} days`
      : input.daysLeft === 1
        ? "expires tomorrow"
        : input.daysLeft === 0
          ? "expires today"
          : "has expired";
  const title = input.daysLeft < 0 ? "Document expired" : "Document expiring";
  const summary = `${input.documentName} for ${input.ownerName} ${status} (${expiry}).`;
  const text = [
    `${input.organizationName}: ${summary}`,
    "Request a renewed document and review it in ECOMPEE before the current one lapses.",
    input.documentUrl,
  ].join("\n\n");
  const html = emailShell(
    `${input.organizationName}: ${summary}`,
    `${heading(title)}
      ${paragraph(`<strong>${escapeHtml(input.documentName)}</strong> for <strong>${escapeHtml(input.ownerName)}</strong> ${escapeHtml(status)}.`)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;border:1px solid ${colors.border};border-radius:8px;border-collapse:separate;border-spacing:0;background-color:#F6F9FA;">
        <tr><td style="padding:10px 14px;color:${colors.muted};font-size:12px;font-weight:700;letter-spacing:1px;">WORKSPACE</td><td style="padding:10px 14px;color:${colors.navy};font-size:14px;">${escapeHtml(input.organizationName)}</td></tr>
        <tr><td style="padding:10px 14px;border-top:1px solid ${colors.border};color:${colors.muted};font-size:12px;font-weight:700;letter-spacing:1px;">EXPIRY DATE</td><td style="padding:10px 14px;border-top:1px solid ${colors.border};color:${colors.navy};font-size:14px;">${escapeHtml(expiry)}</td></tr>
      </table>
      ${actionButton("Open document", input.documentUrl)}
      ${paragraph("Request a renewed document and review it in ECOMPEE before the current one lapses.", `color:${colors.muted};`)}
      ${paragraph("You receive this because you are a company admin for this workspace.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}

export function createTrainingEnquiryEmailTemplate(input: {
  organizationName: string;
  course: string;
  company: string;
  contactName: string;
  email: string;
  phone: string;
  location: string;
  traineeCount: number;
  subject: string;
}): EmailTemplateContent {
  const rows: [string, string][] = [
    ["Course", input.course],
    ["Company", input.company],
    ["Trainees", String(input.traineeCount)],
    ["Location", input.location],
    ["Contact name", input.contactName],
    ["Email", input.email],
    ["Phone", input.phone || "Not provided"],
    ["Training for", input.subject],
    ["Sent from workspace", input.organizationName],
  ];
  const text = [
    `New training enquiry from ${input.organizationName} via ECOMPEE.`,
    rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
    "The contact consented to ECOMPEE and All Action Safety using these details to respond to this enquiry. This is an enquiry, not a booking. Please reply to the contact directly.",
  ].join("\n\n");
  const html = emailShell(
    `New training enquiry: ${input.course} for ${input.company}`,
    `${heading("New training enquiry")}
      ${paragraph(`<strong>${escapeHtml(input.organizationName)}</strong> sent a training enquiry through ECOMPEE.`)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;border:1px solid ${colors.border};border-radius:8px;border-collapse:separate;border-spacing:0;background-color:#F6F9FA;">
        ${rows
          .map(
            ([label, value], index) =>
              `<tr><td style="padding:10px 14px;${index ? `border-top:1px solid ${colors.border};` : ""}color:${colors.muted};font-size:12px;font-weight:700;letter-spacing:1px;">${escapeHtml(label.toUpperCase())}</td><td style="padding:10px 14px;${index ? `border-top:1px solid ${colors.border};` : ""}color:${colors.navy};font-size:14px;">${escapeHtml(value)}</td></tr>`,
          )
          .join("")}
      </table>
      ${paragraph("The contact consented to ECOMPEE and All Action Safety using these details to respond to this enquiry. This is an enquiry, not a booking.", `color:${colors.muted};`)}
      ${paragraph("Please reply to the contact directly.", `margin-bottom:0;color:${colors.muted};`)}`,
  );
  return { text, html };
}
