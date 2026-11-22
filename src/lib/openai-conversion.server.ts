export const OPENAI_PIXEL_ID = "7tBzEkRDj3GF2syxMLm9FB";
export const FRESH_REGISTRATION_MS = 15 * 60 * 1000;

export async function registrationEventId(accountId: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`startupbar:registration:${accountId}`));
  return `reg_${Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function sendOpenAIRegistration(params: {
  apiKey: string | undefined;
  userId: string;
  createdAt: string | undefined;
  eventId: string;
  sourceUrl: string;
  now?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ sent: boolean }> {
  const { apiKey, userId, createdAt, eventId, sourceUrl, now = Date.now(), fetchImpl = fetch } = params;
  if (!apiKey) return { sent: false };
  const created = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(created) || created > now || now - created > FRESH_REGISTRATION_MS) return { sent: false };
  if ((await registrationEventId(userId)) !== eventId) return { sent: false };
  try {
    const res = await fetchImpl(`https://bzr.openai.com/v1/events?pid=${OPENAI_PIXEL_ID}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        validate_only: false,
        events: [{
          id: eventId,
          type: "registration_completed",
          timestamp_ms: now,
          source_url: sourceUrl,
          action_source: "web",
          data: { type: "customer_action" },
        }],
      }),
    });
    if (!res.ok) console.error("OpenAI conversion failed", res.status, (await res.text()).slice(0, 300));
    return { sent: res.ok };
  } catch (e) {
    console.error("OpenAI conversion error", e);
    return { sent: false };
  }
}