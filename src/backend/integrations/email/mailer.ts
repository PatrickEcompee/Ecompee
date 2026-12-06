import "server-only";

import nodemailer from "nodemailer";
import { getServerEnv } from "@/config/env";

export async function sendTransactionalEmail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const env = getServerEnv();
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new Error("Resend email is not configured.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.resend.com",
    port: 465,
    secure: true,
    auth: { user: "resend", pass: env.RESEND_API_KEY },
  });

  try {
    await transporter.sendMail({
      from: { name: env.RESEND_FROM_NAME, address: env.RESEND_FROM_EMAIL },
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } finally {
    transporter.close();
  }
}
