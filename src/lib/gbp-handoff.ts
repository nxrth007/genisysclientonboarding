/**
 * The Google Business Profile hand-off. When a client answers "No" to having a
 * profile, the Lead Genisys Hub's webhook reply carries a link to their own setup
 * page (pre-filled from these answers). For a "Yes" it can carry the page where they
 * connect the profile they have (the same address, ending in /connect). The "You're in"
 * page shows either as the next step.
 */

/** Where this tab keeps the link between Submit and the "You're in" page. */
export const GBP_SETUP_STORAGE_KEY = "lg.gbpSetupUrl";

/**
 * The setup link if it is one: https, a /gbp-setup/<token> path (or its /connect page), and (when given)
 * on the same host as the webhook it came back from. Anything else is null.
 */
export function gbpSetupLink(value: unknown, fromUrl?: string): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
  if (!/^\/gbp-setup\/[A-Za-z0-9_-]{16,64}(?:\/connect)?$/.test(url.pathname)) return null;
  if (fromUrl) {
    try {
      if (new URL(fromUrl).host !== url.host) return null;
    } catch {
      return null;
    }
  }
  return url.toString();
}

/** The link is for connecting a profile they already have, not making one. */
export const isConnectLink = (link: string): boolean => link.endsWith("/connect");
