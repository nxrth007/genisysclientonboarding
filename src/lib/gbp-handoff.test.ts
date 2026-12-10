import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { gbpSetupLink } from "./gbp-handoff";

const HOOK = "https://genisys-hub.onrender.com/api/webhooks/client-onboarding";
const LINK = "https://genisys-hub.onrender.com/gbp-setup/Ab3_dE-fGh1jKl2mNo3pQr4s";

describe("gbpSetupLink", () => {
  it("accepts the Hub's setup page link from the Hub's own reply", () => {
    assert.equal(gbpSetupLink(LINK, HOOK), LINK);
    assert.equal(gbpSetupLink(LINK), LINK);
  });

  it("refuses anything that isn't a setup page on the webhook's host", () => {
    assert.equal(gbpSetupLink("https://evil.example/gbp-setup/Ab3_dE-fGh1jKl2mNo3pQr4s", HOOK), null);
    assert.equal(gbpSetupLink(LINK.replace("https:", "http:"), HOOK), null);
    assert.equal(gbpSetupLink("https://genisys-hub.onrender.com/clients/abc", HOOK), null);
    assert.equal(gbpSetupLink(`${LINK}?next=https://evil.example`, HOOK), null);
    assert.equal(gbpSetupLink("https://genisys-hub.onrender.com/gbp-setup/short", HOOK), null);
    assert.equal(gbpSetupLink("javascript:alert(1)", HOOK), null);
    assert.equal(gbpSetupLink("", HOOK), null);
    assert.equal(gbpSetupLink(null, HOOK), null);
    assert.equal(gbpSetupLink({ url: LINK }, HOOK), null);
    assert.equal(gbpSetupLink(LINK, "not a url"), null);
  });
});
