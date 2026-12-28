// Sends email through Resend. Without RESEND_API_KEY (local development) the
// email is printed to the server console instead, so sign-in codes can still
// be tested; in production a missing key is an error.
const RESEND_URL = "https://api.resend.com";

// People wait for the send on the sign-in page, so a stalled one gives up
const TIMEOUT_MS = 10_000;

type Email = { to: string; subject: string; text: string; html: string };

export async function sendEmail({ to, subject, text, html }: Email) {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) {
    if (process.env["NODE_ENV"] === "production") {
      throw new Error("RESEND_API_KEY is not set");
    }
    console.info(`Email not sent (RESEND_API_KEY is not set). To ${to}: ${text}`);
    return;
  }

  // RESEND_API_URL is only set by the tests
  const api = process.env["RESEND_API_URL"] ?? RESEND_URL;
  const response = await fetch(`${api}/emails`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      // Resend's test sender only delivers to the Resend account's own email;
      // set RESEND_FROM to an address on a domain verified in Resend
      from: process.env["RESEND_FROM"] ?? "Whiskly Bakeshop <onboarding@resend.dev>",
      to,
      subject,
      text,
      html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
  }
}

// The 6-digit sign-in code email
export function signInCodeEmail(to: string, otp: string): Email {
  return {
    to,
    subject: `${otp} is your Whiskly sign-in code`,
    text: `Your Whiskly Bakeshop sign-in code is ${otp}. It expires in 5 minutes. If you didn't ask for it, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#252525">
  <p style="font-size:20px;font-weight:bold;color:#3b1d16;margin:0 0 16px">Whiskly Bakeshop</p>
  <p style="margin:0 0 16px">Here is your sign-in code:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#3b1d16;margin:0 0 16px">${otp}</p>
  <p style="color:#737373;font-size:13px;margin:0">It expires in 5 minutes. If you didn't ask for it, you can ignore this email.</p>
</div>`,
  };
}
