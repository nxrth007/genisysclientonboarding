import { z } from "zod";

/**
 * Stripe Checkout Session ids, test and live. The signup at leadgenisys.com
 * went live on 2026-11-16, so real clients arrive with cs_live_ ids; test ids
 * still work for rehearsals. Since 2026-12-30 it sells the free trial on Whop:
 * clients arrive with the signup page's own id (signup_), which the Hub finds on
 * their Whop membership, because a $0 trial has no payment. The $1 sign-ups of
 * December 2026 came with a Whop payment (pay_) or a Tagada order (order_).
 */
export const checkoutSessionSchema = z.string().regex(/^(cs_(test|live)_[A-Za-z0-9]+|(pay|order)_[A-Za-z0-9]{6,64}|signup_[A-Za-z0-9-]{8,64})$/).max(300);

/** What a verifier (the Hub, or the signup site's own function) says about a confirmed sign-up. */
const verificationSchema = z.object({
  valid: z.literal(true),
  email: z.string().email(),
  name: z.string().nullable().optional(),
  livemode: z.boolean().optional(),
  subscription_status: z.enum(["trialing", "active"]),
  trial_end: z.string().nullable().optional(),
});
export type VerifiedCheckout = z.infer<typeof verificationSchema>;

export const NOT_CONFIRMED = "We couldn't confirm this checkout. Please contact the Lead Genisys team; you don't need to purchase again.";

/** A free trial on a prepaid card: the Hub wants a regular card before they onboard. */
export const PREPAID_CARD = "The card on your sign-up is prepaid, and we can't start a free trial on a prepaid card. Please switch to a regular credit or debit card on Whop, then come back here.";
/** Where someone signed in to Whop finds their memberships and cards. */
export const WHOP_BILLING_URL = "https://whop.com/@me/settings/orders/";

export class PrepaidCardError extends Error {
  /** Their own billing page on Whop. */
  readonly manageUrl: string;
  constructor(manageUrl?: unknown) {
    super(PREPAID_CARD);
    this.name = "PrepaidCardError";
    this.manageUrl = typeof manageUrl === "string" && /^https:\/\/whop\.com\/[^\s"'<>]*$/.test(manageUrl) ? manageUrl : WHOP_BILLING_URL;
  }
}

export function parseVerifiedCheckout(value: unknown): VerifiedCheckout {
  const parsed = verificationSchema.safeParse(value);
  if (!parsed.success) throw new Error(NOT_CONFIRMED);
  return parsed.data;
}

export function assertCheckoutOwner(checkoutEmail: string, confirmedEmail: string | undefined, confirmedAt: string | undefined) {
  if (!confirmedAt || !confirmedEmail || checkoutEmail.trim().toLowerCase() !== confirmedEmail.trim().toLowerCase()) {
    throw new Error("Please confirm the same email address you used at checkout.");
  }
}

export function bindCheckoutEmail(answers: Record<string, string>, email: string) {
  return { ...answers, leadEmail: email.trim().toLowerCase() };
}
