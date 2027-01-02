/**
 * The Google Business Profile hand-off. When a client answers "No" to having a
 * profile, the Lead Genisys Hub's webhook reply carries a link to their own setup
 * page (pre-filled from these answers). For a "Yes" it can carry the page where they
 * connect the profile they have (the same address, ending in /connect). The "You're in"
 * page shows either as the next step.
 */

/** The Hub answers on both. Its links use the first, while the form may still be sending to the second. */
const HUB_HOSTS = ["os.leadgenisys.com", "genisys-hub.onrender.com"];

/** An https link, nothing added to its path, on the Hub (or, when given, on the host the webhook reply came from). Else null. */
export function hubPageLink(value: unknown, path: RegExp, fromUrl?: string): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    if (!HUB_HOSTS.includes(url.host) && (!fromUrl || new URL(fromUrl).host !== url.host)) return null;
    return path.test(url.pathname) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Where this tab keeps the link between Submit and the "You're in" page. */
export const GBP_SETUP_STORAGE_KEY = "lg.gbpSetupUrl";

/**
 * The setup link if it is one: a /gbp-setup/<token> page on the Hub (or its /connect page). Anything else is null.
 */
export function gbpSetupLink(value: unknown, fromUrl?: string): string | null {
  return hubPageLink(value, /^\/gbp-setup\/[A-Za-z0-9_-]{16,64}(?:\/connect)?$/, fromUrl);
}

/** The link is for connecting a profile they already have, not making one. */
export const isConnectLink = (link: string): boolean => link.endsWith("/connect");
