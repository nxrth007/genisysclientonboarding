import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { osLoginLink } from "./os-login-handoff";

const HOOK = "https://genisys-hub.onrender.com/api/webhooks/client-onboarding";
const TOKEN = "cmxz2hqse00du2kmpfjj2mbgg.Ab3_dE-fGh1jKl2mNo3pQr4sT5uV6wX7";
const LINK = `https://os.leadgenisys.com/login/start/${TOKEN}`;

describe("osLoginLink", () => {
  it("accepts a new client's login link from the Hub, on either of its addresses", () => {
    assert.equal(osLoginLink(LINK, HOOK), LINK);
    assert.equal(osLoginLink(LINK), LINK);
    const first = LINK.replace("os.leadgenisys.com", "genisys-hub.onrender.com");
    assert.equal(osLoginLink(first, HOOK), first);
  });

  it("refuses anything else", () => {
    assert.equal(osLoginLink(LINK.replace("os.leadgenisys.com", "evil.example"), HOOK), null);
    assert.equal(osLoginLink(LINK.replace("os.leadgenisys.com", "evil.example")), null);
    assert.equal(osLoginLink(LINK.replace("https:", "http:"), HOOK), null);
    assert.equal(osLoginLink("https://os.leadgenisys.com/login", HOOK), null);
    assert.equal(osLoginLink("https://os.leadgenisys.com/login/start/short", HOOK), null);
    assert.equal(osLoginLink(`${LINK}?next=https://evil.example`, HOOK), null);
    assert.equal(osLoginLink("javascript:alert(1)", HOOK), null);
    assert.equal(osLoginLink(undefined, HOOK), null);
  });
});
