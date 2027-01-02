import { hubPageLink } from "./gbp-handoff";

/**
 * The Genisys OS login hand-off. For a new client, the Lead Genisys Hub's webhook reply carries their
 * own link to choose a password. The "You're in" page shows it as the next step; the Hub also texts
 * and emails it to them.
 */

/** Where this tab keeps the link between Submit and the "You're in" page. */
export const OS_LOGIN_STORAGE_KEY = "lg.osLoginUrl";

/** The login link if it is one: a /login/start/<token> page on the Hub. Anything else is null. */
export function osLoginLink(value: unknown, fromUrl?: string): string | null {
  return hubPageLink(value, /^\/login\/start\/[A-Za-z0-9_-]{8,64}\.[A-Za-z0-9_-]{32}$/, fromUrl);
}
