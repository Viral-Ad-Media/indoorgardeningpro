import "server-only";

/**
 * Sends a transactional email through Resend when RESEND_API_KEY is set
 * (MAIL_FROM sets the sender, e.g. "Indoor Gardening Pro <hello@indoorgardeningpro.com>").
 * Without a key the message is written to the server log, so password reset links
 * can still be found in the Vercel logs while email is being set up.
 */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[mail] RESEND_API_KEY is not set. Email to ${to} not sent.\nSubject: ${subject}\n${text}`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "Indoor Gardening Pro <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) {
    console.error(`[mail] Resend error ${res.status}: ${await res.text()}`);
    return { sent: false };
  }
  return { sent: true };
}

export function mailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}
