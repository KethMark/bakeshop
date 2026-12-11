// Texts a Philippine mobile number through Semaphore. Without
// SEMAPHORE_API_KEY (local development) nothing is sent.
const SEMAPHORE_URL = "https://api.semaphore.co/api/v4/messages";

export async function sendSms(number: string, message: string) {
  const apikey = process.env["SEMAPHORE_API_KEY"];
  if (!apikey) {
    console.info("SMS not sent: SEMAPHORE_API_KEY is not set.");
    return;
  }

  const body = new URLSearchParams({ apikey, number, message });
  // Without it Semaphore uses the account's default sender name
  const sendername = process.env["SEMAPHORE_SENDER_NAME"];
  if (sendername) body.set("sendername", sendername);

  const response = await fetch(SEMAPHORE_URL, { method: "POST", body });
  if (!response.ok) {
    throw new Error(`Semaphore answered ${response.status}: ${await response.text()}`);
  }
}
