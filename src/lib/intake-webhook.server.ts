import { FILE_FIELD_LABEL, INTAKE_FIELDS } from "./intake-fields";
import { gbpSetupLink } from "./gbp-handoff";
import type { IntakePurchaseContext } from "./purchase-context.server";

export type IntakeWebhookPayload = {
  event: "intake.submitted";
  submittedAt: string;
  source: string;
  answers: Record<string, string>;
  labels: Record<string, string>;
  files: string[];
  ip?: string;
  userAgent?: string;
  purchase?: IntakePurchaseContext["purchase"];
};

export function buildIntakeWebhookPayload(
  answers: Record<string, string>,
  fileUrls: string[],
  submittedAt: string,
  purchaseContext?: IntakePurchaseContext,
): IntakeWebhookPayload {
  const labels: Record<string, string> = {};
  for (const field of INTAKE_FIELDS) {
    labels[field.label] = answers[field.id] ?? "";
  }
  labels[FILE_FIELD_LABEL] = fileUrls.join("\n");

  const payload: IntakeWebhookPayload = {
    event: "intake.submitted",
    submittedAt,
    source: "client-onboarding-funnel",
    answers: Object.fromEntries(INTAKE_FIELDS.map((field) => [field.id, answers[field.id] ?? ""])),
    labels,
    files: fileUrls,
  };
  if (purchaseContext) {
    payload.ip = purchaseContext.ip;
    payload.userAgent = purchaseContext.userAgent;
    payload.purchase = purchaseContext.purchase;
  }
  return payload;
}

/**
 * The form does not collect consent. Drop an acceptance object if one was
 * ever attached, so the Hub is never told the policies were accepted.
 */
export function webhookBody(payload: IntakeWebhookPayload): string {
  const record = { ...payload } as Record<string, unknown>;
  delete record["acceptance"];
  return JSON.stringify(record);
}

/**
 * POST the submission to every configured webhook URL. Never throws: a failing
 * webhook must not break the client's submission. Returns the Google Business
 * Profile setup link the Lead Genisys Hub sends back for a "No" answer, if any.
 */
export async function sendIntakeWebhooks(payload: IntakeWebhookPayload): Promise<{ gbpSetupUrl: string | null }> {
  const raw = process.env["INTAKE_WEBHOOK_URL"] ?? "";
  const urls = raw
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));
  if (urls.length === 0) return { gbpSetupUrl: null };

  const secret = process.env["INTAKE_WEBHOOK_SECRET"];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers["X-Webhook-Secret"] = secret;

  const body = webhookBody(payload);
  const links = await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers,
          body,
          // The Hub checks Google Maps before it answers (a few seconds); never hold the client longer than this.
          signal: AbortSignal.timeout(25_000),
        });
        if (!res.ok) {
          console.error(`Intake webhook to ${url} failed [${res.status}]`);
          return null;
        }
        const reply = (await res.json().catch(() => null)) as { gbpSetupUrl?: unknown } | null;
        return gbpSetupLink(reply?.gbpSetupUrl, url);
      } catch (error) {
        console.error(`Intake webhook to ${url} errored`, error);
        return null;
      }
    }),
  );
  return { gbpSetupUrl: links.find((link) => link) ?? null };
}
