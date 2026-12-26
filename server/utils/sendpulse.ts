import type { RequestEvent } from "nuxt/server";

const API_URL = "https://api.sendpulse.com";

interface SendPulseConfig {
  apiKey: string;
  addressBookId: string;
}

/** Vars and secrets from wrangler: `wrangler secret put` in production, .dev.vars locally. */
interface CloudflareEnv {
  SENDPULSE_API_KEY?: string;
  SENDPULSE_ADDRESS_BOOK_ID?: string;
}

type CloudflareEvent = RequestEvent & {
  runtime?: { cloudflare?: { env?: CloudflareEnv } };
  req?: Request & { runtime?: { cloudflare?: { env?: CloudflareEnv } } };
  context?: { cloudflare?: { env?: CloudflareEnv } };
};

/**
 * Workers have no process.env: secrets arrive per request on the Cloudflare env
 * (also in `nuxt dev`, via wrangler).
 */
export function getSendPulseConfig(event: RequestEvent): SendPulseConfig | undefined {
  const cfEvent = event as CloudflareEvent;
  const env =
    cfEvent.req?.runtime?.cloudflare?.env ??
    cfEvent.runtime?.cloudflare?.env ??
    cfEvent.context?.cloudflare?.env;
  const apiKey = env?.SENDPULSE_API_KEY?.trim();
  const addressBookId = env?.SENDPULSE_ADDRESS_BOOK_ID?.trim();
  if (!apiKey || !addressBookId) return undefined;
  return { apiKey, addressBookId };
}

function listPath(config: SendPulseConfig) {
  return `/addressbooks/${encodeURIComponent(config.addressBookId)}/emails`;
}

/**
 * Whether the email is already on the list. Any failure other than a clear
 * "found" counts as no, since adding an existing contact again is harmless.
 */
export async function isOnSendPulseList(config: SendPulseConfig, email: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}${listPath(config)}/${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return false;
    const contact = (await response.json()) as { email?: string } | { email?: string }[];
    const found = Array.isArray(contact) ? contact[0] : contact;
    return found?.email?.toLowerCase() === email;
  } catch {
    return false;
  }
}

/**
 * Adds one email to a SendPulse mailing list (single opt-in).
 * https://sendpulse.com/integrations/api/bulk-email
 */
export async function addToSendPulseList(config: SendPulseConfig, email: string): Promise<void> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${API_URL}${listPath(config)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ emails: [email] }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        throw new Error(`SendPulse HTTP ${response.status}`);
      }

      const data = (await response.json()) as { result?: boolean };
      if (data?.result !== true) {
        throw new Error(`SendPulse rejected the signup: ${JSON.stringify(data)}`);
      }
      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}
