import { assertCheckoutOwner, PrepaidCardError } from "./checkout-validation";
import { verifyCheckout, verifyEmail } from "./checkout.server";
import { matchesCustomerRecords, normalizeCustomerEmail, assertCustomerSubmissionAvailable } from "./customer-validation";

/**
 * May this signed-in person submit? With a checkout id from the sign-up link:
 * the checkout must be confirmed and paid for with the email they confirmed.
 * Without one (they lost the link), after proving they own the email: an
 * earlier submission of theirs, then Stripe (through the Hub) knowing the
 * email as a trialing or active subscriber, then the customer tracker sheet.
 */
export async function authorizeCustomer(userId: string, sessionId: string, opts: { fresh?: boolean } = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  const user = data.user;
  if (error || !user?.email || !user.email_confirmed_at) throw new Error("Please sign in with the email you signed up with before submitting.");
  const email = normalizeCustomerEmail(user.email);
  // A draft row exists only once this person was let in for this checkout; the autosaves
  // behind it needn't ask Stripe again. Submit asks fresh.
  if (!opts.fresh) {
    let q = supabaseAdmin.from("onboarding_drafts").select("user_id").eq("user_id", userId).eq("verified_email", email);
    if (sessionId) q = q.eq("session_id", sessionId);
    const { data: known } = await q.maybeSingle();
    if (known) return { email };
  }
  if (sessionId) {
    const checkout = await verifyCheckout(sessionId);
    assertCheckoutOwner(checkout.email, user.email, user.email_confirmed_at);
    return { email: normalizeCustomerEmail(checkout.email) };
  }
  // Existing customers are matched only after proof of mailbox ownership.
  const { data: previous, error: ledgerError } = await supabaseAdmin.from("checkout_onboarding_submissions")
    .select("session_id").eq("customer_email", email).limit(1);
  if (ledgerError) throw new Error("We couldn't check your account. Please contact the Lead Genisys team.");
  if (previous?.length) return { email };
  // Stripe knows them as a trialing or active subscriber (the Hub asks; silently skipped when the Hub can't answer).
  const subscriber = await verifyEmail(email).catch((error) => {
    if (error instanceof PrepaidCardError) throw error; // found, and stopped: the tracker sheet below mustn't let them in
    return null;
  });
  if (subscriber && normalizeCustomerEmail(subscriber.email) === email) return { email };
  const key = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GOOGLE_SHEETS_API_KEY"];
  if (!key || !connectionKey) throw new Error("We couldn't check your account. Please contact the Lead Genisys team.");
  const response = await fetch("https://connector-gateway.lovable.dev/google_sheets/v4/spreadsheets/1-xDJVi6HpntUJUWrZWi6rPTmDamyHytKi_aLttL-UU4/values/Sheet1!C2:C", {
    headers: { Authorization: `Bearer ${key}`, "X-Connection-Api-Key": connectionKey },
    signal: AbortSignal.timeout(15000), // no `cache` option: Cloudflare's fetch refuses it
  });
  if (!response.ok) {
    console.error(`Customer tracker lookup failed [${response.status}]: ${await response.text()}`);
    throw new Error("We couldn't check your account. Please contact the Lead Genisys team.");
  }
  const result = await response.json() as { values?: string[][] };
  if (!matchesCustomerRecords(email, result.values ?? [])) throw new Error("We couldn't match your confirmed email to a customer account. Contact the Lead Genisys team — you don't need to purchase again.");
  return { email };
}

export async function assertCustomerUnused(email: string, sessionId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("checkout_onboarding_submissions")
    .select("session_id").eq("customer_email", normalizeCustomerEmail(email)).limit(1);
  if (error) throw new Error("We couldn't check your onboarding. Please contact the Lead Genisys team.");
  assertCustomerSubmissionAvailable(Boolean(data?.length));
  if (sessionId) {
    const { data: session, error: sessionError } = await supabaseAdmin.from("checkout_onboarding_submissions").select("session_id").eq("session_id", sessionId).maybeSingle();
    if (sessionError) throw new Error("We couldn't check your onboarding. Please contact the Lead Genisys team.");
    assertCustomerSubmissionAvailable(Boolean(session));
  }
}
