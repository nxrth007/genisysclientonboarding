import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { gbpSetupLink, isConnectLink } from "./gbp-handoff";

const HOOK = "https://genisys-hub.onrender.com/api/webhooks/client-onboarding";
const LINK = "https://genisys-hub.onrender.com/gbp-setup/Ab3_dE-fGh1jKl2mNo3pQr4s";

describe("gbpSetupLink", () => {
  it("accepts the Hub's setup page link from the Hub's own reply", () => {
    assert.equal(gbpSetupLink(LINK, HOOK), LINK);
    assert.equal(gbpSetupLink(LINK), LINK);
  });

  it("accepts the page where they connect the profile they have", () => {
    assert.equal(gbpSetupLink(`${LINK}/connect`, HOOK), `${LINK}/connect`);
    assert.equal(isConnectLink(`${LINK}/connect`), true);
    assert.equal(isConnectLink(LINK), false);
    assert.equal(gbpSetupLink(`${LINK}/connect/x`, HOOK), null);
    assert.equal(gbpSetupLink(`${LINK}/other`, HOOK), null);
  });

  it("accepts the Hub's new address when the form still sends to the first one", () => {
    const moved = LINK.replace("genisys-hub.onrender.com", "os.leadgenisys.com");
    assert.equal(gbpSetupLink(moved, HOOK), moved);
    assert.equal(gbpSetupLink(moved), moved);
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
    assert.equal(gbpSetupLink("https://evil.example/gbp-setup/Ab3_dE-fGh1jKl2mNo3pQr4s", "not a url"), null);
    assert.equal(gbpSetupLink("https://evil.example/gbp-setup/Ab3_dE-fGh1jKl2mNo3pQr4s"), null);
  });
});
