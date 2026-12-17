import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  checkAnswer,
  formatPhoneAsTyped,
  normalizeAnswer,
  SOLE_PROPRIETORSHIP,
} from "./answer-checks";
import { buildIntakeWebhookPayload } from "./intake-webhook.server";
import { INTAKE_FIELDS, ON_SCREEN_FIELDS, SHEET_HEADERS } from "./intake-fields";
import { intakeSchema } from "./intake-validation";

/** A complete, correct set of answers. */
function baseAnswers() {
  const answers: Record<string, string> = Object.fromEntries(
    INTAKE_FIELDS.map((field) => [
      field.id,
      field.type === "radio" ? "No" : field.type === "email" ? "test@example.com" : "Test",
    ]),
  );
  Object.assign(answers, {
    ein: "12-3456789",
    fullName: "Maria Lopez",
    businessName: "Lopez Home Services LLC",
    dbaName: "Lopez Roofing",
    businessContact: "(512) 555-0123",
    businessAddress: "123 Main St, Austin, TX 78701",
    customerPhone: "(512) 555-0188",
    areaCode: "512",
    timeZone: "Central",
    cities: "Austin TX, Round Rock TX",
    website: "https://lopezhomeservices.com",
    socialLinks: "facebook.com/lopezhomeservices",
    yearStarted: "",
    licenseInfo: "",
    reviewLinks: "",
  });
  return answers;
}

function inputWith(fields: Record<string, string>) {
  return { answers: { ...baseAnswers(), ...fields }, filePaths: [] };
}

function issueOn(field: string, fields: Record<string, string>): boolean {
  const result = intakeSchema.safeParse(inputWith(fields));
  return !result.success && result.error.issues.some((issue) => issue.path[1] === field);
}

function messageOn(field: string, fields: Record<string, string>): string {
  const result = intakeSchema.safeParse(inputWith(fields));
  return result.success
    ? ""
    : (result.error.issues.find((issue) => issue.path[1] === field)?.message ?? "");
}

/** The answer as the form stores it, after a successful check. */
function stored(field: string, value: string): string | undefined {
  const result = intakeSchema.safeParse(inputWith({ [field]: value }));
  return result.success ? result.data.answers[field] : undefined;
}

function warningOn(field: string, value: string): string {
  const def = INTAKE_FIELDS.find((f) => f.id === field)!;
  return (
    checkAnswer(def, { ...baseAnswers(), [field]: normalizeAnswer(field, value) }).warning ?? ""
  );
}

function inputWithProfile(answer: string): {
  answers: Record<string, string>;
  filePaths: string[];
} {
  const answers = baseAnswers();
  answers["hasGoogleProfile"] = answer;
  answers["googleProfileLink"] = "https://maps.app.goo.gl/abc123";
  return { answers, filePaths: [] };
}

function inputWithEin(ein: string) {
  const answers = baseAnswers();
  answers["ein"] = ein;
  return { answers, filePaths: [] };
}

describe("A complete form", () => {
  it("passes", () => {
    const result = intakeSchema.safeParse(inputWith({}));
    assert.equal(result.success, true, result.success ? "" : JSON.stringify(result.error.issues));
  });

  it("keeps the questions' wording, which is the Google Sheet's header row", () => {
    assert.equal(SHEET_HEADERS.length, 28);
    assert.equal(SHEET_HEADERS[3], "Legal Business Name");
    assert.equal(SHEET_HEADERS[4], "Business Contact Information");
    assert.equal(SHEET_HEADERS[10], "What cities do you service?");
    assert.equal(SHEET_HEADERS[26], "Review sites you're listed on — paste the full links");
  });

  it("asks the website name right under the legal name, but stores it in the sheet's last column", () => {
    const ids = ON_SCREEN_FIELDS.map((field) => field.id);
    assert.equal(ids.indexOf("dbaName"), ids.indexOf("businessName") + 1);
    assert.equal(SHEET_HEADERS[SHEET_HEADERS.length - 1], "Business Name for Your Website (DBA)");
    assert.equal(SHEET_HEADERS.filter((h) => h === "Business Name for Your Website (DBA)").length, 1);
  });
});

describe("Business Name for Your Website (DBA)", () => {
  it("accepts a name, the same as the legal one or not", () => {
    for (const name of ["Lopez Roofing", "Lopez Home Services LLC", "1 Stop Roofing", "24/7 Plumbing & Drain"]) {
      assert.ok(!issueOn("dbaName", { dbaName: name }), name);
    }
  });

  it("is required, and refuses a non-answer or \"same as above\"", () => {
    for (const name of ["", "N/A", "None", "Don't know", "idk", "Same", "same as above", "Same as legal name.", "ditto"]) {
      assert.ok(issueOn("dbaName", { dbaName: name }), name);
    }
    assert.match(messageOn("dbaName", { dbaName: "Same as above" }), /Type the name itself/);
    assert.match(messageOn("dbaName", { dbaName: "" }), /type that name here again/);
    for (const name of ["Same Day Plumbing", "Sameday Roofing"]) {
      assert.ok(!issueOn("dbaName", { dbaName: name }), name);
    }
  });

  it("refuses an address, phone number, email or website", () => {
    for (const name of ["17434 Copeland ln", "512-555-0123", "maria@example.com", "lopezroofing.com"]) {
      assert.ok(issueOn("dbaName", { dbaName: name }), name);
    }
  });

  it("warns a sole proprietor about LLC or Inc, without blocking", () => {
    const dba = INTAKE_FIELDS.find((field) => field.id === "dbaName")!;
    const sole = { ...baseAnswers(), ein: SOLE_PROPRIETORSHIP, businessName: "Maria Lopez" };
    assert.match(checkAnswer(dba, { ...sole, dbaName: "Lopez Roofing LLC" }).warning ?? "", /LLC or Inc/);
    assert.equal(checkAnswer(dba, { ...sole, dbaName: "Lopez Roofing" }).warning, undefined);
    assert.equal(intakeSchema.safeParse(inputWith({ ein: "sole prop", dbaName: "Lopez Roofing LLC" })).success, true);
  });

  it("goes to the Hub as answers.dbaName, with its label", () => {
    const payload = buildIntakeWebhookPayload({ ...baseAnswers() }, [], "2026-12-17T00:00:00.000Z");
    assert.equal(payload.answers["dbaName"], "Lopez Roofing");
    assert.equal(payload.labels["Business Name for Your Website (DBA)"], "Lopez Roofing");
  });
});

describe("Google Business Profile answers", () => {
  it("accepts Yes and No", () => {
    for (const answer of ["Yes", "No"]) {
      assert.equal(intakeSchema.safeParse(inputWithProfile(answer)).success, true);
    }
  });

  it("rejects Not sure", () => {
    const result = intakeSchema.safeParse(inputWithProfile("Not sure"));
    assert.equal(result.success, false);
    if (!result.success) {
      assert.ok(result.error.issues.some((issue) => issue.path[1] === "hasGoogleProfile"));
    }
  });

  it("needs a link when the answer is Yes", () => {
    assert.ok(issueOn("googleProfileLink", { hasGoogleProfile: "Yes", googleProfileLink: "" }));
    assert.ok(
      issueOn("googleProfileLink", {
        hasGoogleProfile: "Yes",
        googleProfileLink: "Lopez Home Services",
      }),
    );
    assert.equal(
      stored("googleProfileLink", "maps.app.goo.gl/abc123"),
      "https://maps.app.goo.gl/abc123",
    );
  });
});

describe("EIN", () => {
  it("is required", () => {
    const result = intakeSchema.safeParse(inputWithEin(""));
    assert.equal(result.success, false);
    if (!result.success) {
      assert.ok(result.error.issues.some((issue) => issue.path[1] === "ein"));
    }
    assert.match(messageOn("ein", { ein: "" }), /Sole Proprietorship/);
  });

  it("accepts a 9-digit EIN with or without the dash", () => {
    assert.equal(intakeSchema.safeParse(inputWithEin("12-3456789")).success, true);
    assert.equal(stored("ein", "123456789"), "12-3456789");
    assert.equal(stored("ein", "12 3456789"), "12-3456789");
    assert.equal(stored("ein", "EIN: 12-3456789"), "12-3456789");
    assert.equal(stored("ein", "12–3456789"), "12-3456789");
  });

  it("needs 9 digits, and isn't a Social Security number", () => {
    assert.ok(issueOn("ein", { ein: "12-345678" }));
    assert.match(messageOn("ein", { ein: "12-345678" }), /9 digits/);
    assert.match(messageOn("ein", { ein: "123-45-6789" }), /Social Security/);
    assert.ok(issueOn("ein", { ein: "1234567890" }));
    assert.match(messageOn("ein", { ein: "hello" }), /Sole Proprietorship/);
    assert.match(messageOn("ein", { ein: "N/A" }), /Sole Proprietorship/);
    assert.ok(issueOn("ein", { ein: "not a sole proprietor" }));
  });

  it("accepts Sole Proprietorship and small variants, stored as that exact text", () => {
    for (const typed of [
      "Sole Proprietorship",
      "sole proprietor",
      "SOLE PROP",
      "sole prop.",
      "N/A - sole proprietor",
      "n/a: Sole Proprietorship",
      "NA - sole prop",
      "no EIN - sole proprietor",
      "I'm a sole proprietor",
      "sole-proprietorship",
      "Sole Proprietor (no EIN)",
    ]) {
      assert.equal(stored("ein", typed), SOLE_PROPRIETORSHIP, typed);
    }
    assert.equal(normalizeAnswer("ein", SOLE_PROPRIETORSHIP), SOLE_PROPRIETORSHIP);
  });

  it("sends Sole Proprietorship to the Hub as text, which files as no EIN", () => {
    const parsed = intakeSchema.safeParse(inputWithEin("n/a - sole prop"));
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    const ein = parsed.data.answers["ein"];
    assert.equal(typeof ein, "string");
    assert.equal(ein, SOLE_PROPRIETORSHIP);
    assert.equal(ein.replace(/\D/g, ""), "");
    const payload = buildIntakeWebhookPayload(parsed.data.answers, [], "2026-12-12T00:00:00.000Z");
    assert.equal(payload.answers["ein"], SOLE_PROPRIETORSHIP);
    assert.equal(JSON.parse(JSON.stringify(payload.answers["ein"])), SOLE_PROPRIETORSHIP);
  });

  it("warns when a sole proprietorship name ends in LLC or Inc, and still submits", () => {
    const sole = { ...baseAnswers(), ein: SOLE_PROPRIETORSHIP };
    const name = INTAKE_FIELDS.find((field) => field.id === "businessName")!;
    assert.match(
      checkAnswer(name, { ...sole, businessName: "Lopez Home Services LLC" }).warning ?? "",
      /LLC or Inc/,
    );
    assert.match(
      checkAnswer(name, { ...sole, businessName: "Acme Roofing, Inc." }).warning ?? "",
      /LLC or Inc/,
    );
    assert.match(
      checkAnswer(name, { ...sole, businessName: "North Star PLLC" }).warning ?? "",
      /LLC or Inc/,
    );
    assert.equal(
      checkAnswer(name, { ...sole, businessName: "Jake's Property Maintenance" }).warning,
      undefined,
    );
    assert.equal(
      checkAnswer(name, { ...sole, businessName: "Limited Edition Painting" }).warning,
      undefined,
    );
    assert.equal(
      checkAnswer(name, {
        ...baseAnswers(),
        ein: "12-3456789",
        businessName: "Lopez Home Services LLC",
      }).warning,
      undefined,
    );
    assert.equal(
      intakeSchema.safeParse(
        inputWith({ ein: "sole prop", businessName: "Lopez Home Services LLC" }),
      ).success,
      true,
    );
  });
});

describe("Uploaded files", () => {
  it("accepts 20 marketing files plus one CP-575 (21 total)", () => {
    const input = inputWithProfile("Yes");
    input.filePaths = Array.from({ length: 21 }, (_, i) => `${i}/file.pdf`);
    assert.equal(intakeSchema.safeParse(input).success, true);
  });

  it("rejects more than 21 files", () => {
    const input = inputWithProfile("Yes");
    input.filePaths = Array.from({ length: 22 }, (_, i) => `${i}/file.pdf`);
    assert.equal(intakeSchema.safeParse(input).success, false);
  });
});

describe("Phone numbers", () => {
  it("take one number: two in one box points to the other phone question", () => {
    assert.match(
      messageOn("customerPhone", { customerPhone: "512-555-0123 and 737-555-0188" }),
      /two numbers.*Business Contact Information/,
    );
    assert.match(
      messageOn("businessContact", { businessContact: "512-555-0123 / 512-555-0188" }),
      /two numbers/,
    );
  });

  it("need all 10 digits of a real US number", () => {
    assert.match(messageOn("customerPhone", { customerPhone: "555-0123" }), /area code/);
    assert.ok(issueOn("customerPhone", { customerPhone: "123-456-7890" }));
    assert.ok(issueOn("customerPhone", { customerPhone: "512-555-01234" }));
    assert.ok(issueOn("customerPhone", { customerPhone: "call me" }));
    assert.ok(issueOn("businessContact", { businessContact: "maria@example.com" }));
  });

  it("are both required", () => {
    assert.ok(issueOn("businessContact", { businessContact: "" }));
    assert.ok(issueOn("customerPhone", { customerPhone: "" }));
  });

  it("are stored as (512) 555-0123", () => {
    for (const typed of ["5125550123", "512.555.0123", "+1 512-555-0123", "1 (512) 555 0123"]) {
      assert.equal(stored("customerPhone", typed), "(512) 555-0123", typed);
    }
  });

  it("format as they're typed", () => {
    assert.equal(formatPhoneAsTyped("512"), "(512");
    assert.equal(formatPhoneAsTyped("5125"), "(512) 5");
    assert.equal(formatPhoneAsTyped("5125550123"), "(512) 555-0123");
    assert.equal(formatPhoneAsTyped("512-555-0123 and"), "512-555-0123 and");
  });
});

describe("Full Name", () => {
  it("is one person's first and last name", () => {
    assert.match(messageOn("fullName", { fullName: "Maria Lopez and Joe Smith" }), /one person/);
    assert.ok(issueOn("fullName", { fullName: "Maria & Joe Lopez" }));
    assert.ok(issueOn("fullName", { fullName: "Maria" }));
    assert.ok(issueOn("fullName", { fullName: "Maria L." }));
    assert.ok(issueOn("fullName", { fullName: "Lopez Home Services LLC" }));
    assert.ok(issueOn("fullName", { fullName: "512-555-0123" }));
  });

  it("accepts real names", () => {
    for (const name of [
      "Maria Lopez",
      "Mary-Jane O'Neil",
      "José García",
      "John Smith, Jr.",
      "Dr. Maria Lopez",
    ]) {
      assert.ok(!issueOn("fullName", { fullName: name }), name);
    }
  });

  it("fixes all-lower and all-upper case", () => {
    assert.equal(stored("fullName", "maria lopez"), "Maria Lopez");
    assert.equal(stored("fullName", "MARIA LOPEZ"), "Maria Lopez");
  });
});

describe("Legal Business Name", () => {
  it("rejects an address", () => {
    for (const name of [
      "17434 Copeland ln",
      "PO Box 921, Minden, NV 89423",
      "P.O. Box 55",
      "1420 Kimmerling Rd, Gardnerville, NV 89410",
      "88 Oak Ave Apt 4",
      "200 N Main St, Rhome, Texas",
      "4521 W Elm Street Suite 200 Austin TX 78701",
      "Elm Street, Austin, TX 78701",
    ]) {
      assert.ok(issueOn("businessName", { businessName: name }), name);
    }
  });

  it("rejects a phone number, an email or a website", () => {
    for (const name of ["512-555-0123", "maria@example.com", "lopezhomeservices.com"]) {
      assert.ok(issueOn("businessName", { businessName: name }), name);
    }
  });

  it("accepts business names, numbers and street words included", () => {
    for (const name of [
      "Calvins Construction LLC",
      "Jake's Property Maintenance",
      "1 Way Construction LLC",
      "Main Street Roofing",
      "5th Avenue Remodeling",
      "360 Home Services",
      "4 Seasons Lawn Care Inc",
      "1 Stop Roofing",
      "7 Hills Paving",
      "24/7 Plumbing & Drain",
      "3 Brothers Painting NY",
      "Route 66 Landscaping",
      "Lakeview Drive Landscaping",
    ]) {
      assert.ok(!issueOn("businessName", { businessName: name }), name);
    }
  });

  it("rejects an answer that says nothing, like Don't know", () => {
    for (const name of [
      "Don't know",
      "don’t know",
      "Dont know.",
      "I don't know",
      "idk",
      "Not sure",
      "Unknown",
      "N/A",
      "None",
      "?",
      "TBD",
      "No business name",
    ]) {
      assert.ok(issueOn("businessName", { businessName: name }), name);
    }
    assert.match(
      messageOn("businessName", { businessName: "Don't know" }),
      /CP-575.*No registered business\? Enter the name you work under, or your own full name\./,
    );
    for (const name of ["No Limits Roofing", "Know How Plumbing LLC", "Nothing But Net Gutters"]) {
      assert.ok(!issueOn("businessName", { businessName: name }), name);
    }
  });
});

describe("Business Address", () => {
  it("rejects a business name typed as the address", () => {
    assert.ok(issueOn("businessAddress", { businessAddress: "Calvins construction" }));
  });

  it("needs the street, city, state and ZIP", () => {
    assert.match(
      messageOn("businessAddress", { businessAddress: "6670 Elm Dr" }),
      /Add the city, state and ZIP code/,
    );
    assert.match(
      messageOn("businessAddress", { businessAddress: "6670 Elm Dr, Austin, TX" }),
      /Add the ZIP code/,
    );
    assert.match(
      messageOn("businessAddress", { businessAddress: "Elm Dr, Austin, TX 78701" }),
      /building number/,
    );
    assert.match(messageOn("businessAddress", { businessAddress: "Austin, TX" }), /town/);
  });

  it("rejects a PO box", () => {
    assert.match(
      messageOn("businessAddress", { businessAddress: "PO Box 921, Minden, NV 89423" }),
      /PO box/,
    );
  });

  it("accepts a street address", () => {
    for (const address of [
      "17434 Copeland Ln, Leander, TX 78641",
      "17434 Copeland Ln Leander TX 78641",
      "123 Main St Suite 200, Austin, TX 78701",
      "RR 2 Box 45, Hico, TX 76457",
      "W204N11509 Goldendale Rd, Germantown, WI 53022",
    ]) {
      assert.ok(!issueOn("businessAddress", { businessAddress: address }), address);
    }
    assert.equal(
      stored("businessAddress", "123 Main St, Austin, TX 78701, USA"),
      "123 Main St, Austin, TX 78701",
    );
  });
});

describe("Cities", () => {
  it("need at least one city with its state", () => {
    assert.match(messageOn("cities", { cities: "Austin, Round Rock" }), /state/);
    assert.match(messageOn("cities", { cities: "Texas" }), /cities too/);
    assert.ok(issueOn("cities", { cities: "78701, 78702" }));
    assert.ok(issueOn("cities", { cities: "123 Main St, Austin, TX 78701" }));
  });

  it("keep each city with its state, the way the Hub reads them", () => {
    assert.equal(stored("cities", "Austin, TX, Round Rock, TX"), "Austin TX, Round Rock TX");
    assert.equal(stored("cities", "Austin and Round Rock, Texas"), "Austin, Round Rock TX");
    assert.equal(
      stored("cities", "Kansas City, Missouri\nOverland Park, Kansas"),
      "Kansas City MO, Overland Park KS",
    );
  });
});

describe("Email, website, area code and time zone", () => {
  it("email must be a real address", () => {
    assert.ok(issueOn("leadEmail", { leadEmail: "maria@example" }));
    assert.ok(issueOn("leadEmail", { leadEmail: "maria@gmail.con" }));
    assert.ok(issueOn("leadEmail", { leadEmail: "a@example.com, b@example.com" }));
    assert.match(warningOn("leadEmail", "maria@gmial.com"), /gmail\.com/);
  });

  it("website is a real web address or N/A", () => {
    assert.equal(stored("website", "lopezhomeservices.com"), "https://lopezhomeservices.com");
    assert.equal(stored("website", "none"), "N/A");
    assert.ok(issueOn("website", { website: "maria@example.com" }));
    assert.ok(issueOn("website", { website: "lopez" }));
    assert.ok(issueOn("website", { website: "lopezhomeservices.con" }));
    assert.match(warningOn("website", "facebook.com/lopez"), /Facebook/);
  });

  it("area code is one 3-digit code", () => {
    assert.equal(stored("areaCode", "(512)"), "512");
    assert.ok(issueOn("areaCode", { areaCode: "512 or 737" }));
    assert.ok(issueOn("areaCode", { areaCode: "512-555-0123" }));
    assert.ok(issueOn("areaCode", { areaCode: "same as my number" }));
  });

  it("time zone isn't a phone number, and common ways of writing it are tidied", () => {
    assert.ok(issueOn("timeZone", { timeZone: "512-555-0123" }));
    assert.equal(stored("timeZone", "CST"), "Central");
    assert.match(warningOn("timeZone", "whenever"), /time zone/);
  });
});

describe("Written answers", () => {
  it("get a friendly note, not a block, when they're an address, phone or email", () => {
    assert.ok(!issueOn("promotions", { promotions: "6670 Elm Dr, Austin, TX 78701" }));
    assert.match(
      warningOn("promotions", "6670 Elm Dr, Austin, TX 78701"),
      /address.*deals or offers/,
    );
    assert.match(warningOn("aboutBusiness", "512-555-0123"), /phone number/);
    assert.equal(warningOn("promotions", "10% off your first job"), "");
    assert.equal(stored("promotions", "none"), "None");
  });

  it("About and Main services need real words: the website is built from them", () => {
    for (const field of ["aboutBusiness", "mainServices"]) {
      for (const value of [
        "N/A",
        "n/a",
        "none",
        "No",
        "nothing",
        "Don't know",
        "idk",
        "Not sure",
        "?",
      ]) {
        assert.ok(issueOn(field, { [field]: value }), `${field}: ${value}`);
      }
    }
    assert.match(messageOn("mainServices", { mainServices: "N/A" }), /List the services you offer/);
    assert.match(
      messageOn("aboutBusiness", { aboutBusiness: "Don't know" }),
      /what you do, who you work for/,
    );
    assert.ok(!issueOn("mainServices", { mainServices: "Roof repair, gutters" }));
    assert.ok(
      !issueOn("aboutBusiness", { aboutBusiness: "Family-owned roofer in Austin since 2009." }),
    );
    // The other written answers still take a "none".
    for (const field of ["promotions", "whyChooseYou", "brandColors", "faqs"]) {
      assert.ok(!issueOn(field, { [field]: "N/A" }), field);
    }
  });
});
