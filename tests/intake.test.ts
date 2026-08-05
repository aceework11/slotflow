import { describe, expect, it } from "vitest";

import { extractWithRules } from "@/lib/intake";

/**
 * These cover the offline path only. It is the one that runs for anyone who
 * clones the repo without a key, so it has to be correct on its own terms
 * rather than treated as a stub.
 */

describe("service matching", () => {
  it("routes an install request to installation", () => {
    const result = extractWithRules(
      "We bought a new dishwasher and need it plumbed in. The old one has to go too.",
    );
    expect(result.suggestedServiceId).toBe("installation");
  });

  it("routes a described fault to repair", () => {
    const result = extractWithRules(
      "My washing machine leaks water all over the floor near the end of a cycle.",
    );
    expect(result.suggestedServiceId).toBe("repair");
  });

  it("routes a servicing request to maintenance", () => {
    const result = extractWithRules(
      "Annual service on the dishwasher please, nothing is wrong with it.",
    );
    expect(result.suggestedServiceId).toBe("maintenance");
  });

  it("falls back to diagnostic when nothing matches", () => {
    const result = extractWithRules("Hello, I would like to make an appointment.");
    expect(result.suggestedServiceId).toBe("diagnostic");
    expect(result.confidence).toBeLessThan(0.5);
  });
});

describe("urgency", () => {
  it("reads an explicit urgency signal as high", () => {
    expect(extractWithRules("Water is flooding the kitchen, urgent.").urgency).toBe(
      "high",
    );
  });

  it("reads a relaxed signal as low", () => {
    expect(
      extractWithRules("The dryer squeaks a bit, no rush at all.").urgency,
    ).toBe("low");
  });

  it("defaults to normal", () => {
    expect(extractWithRules("The oven door will not latch properly.").urgency).toBe(
      "normal",
    );
  });
});

describe("time preference", () => {
  it("picks up a morning preference", () => {
    expect(
      extractWithRules("Fridge is warm, mornings work best for me.").timePreference,
    ).toBe("morning");
  });

  it("picks up an afternoon preference", () => {
    expect(
      extractWithRules("Oven is broken, afternoon would suit us.").timePreference,
    ).toBe("afternoon");
  });

  it("returns any when none is stated", () => {
    expect(extractWithRules("The freezer keeps icing up.").timePreference).toBe("any");
  });
});

describe("word boundaries", () => {
  // Bare substring matching made confidence a function of spelling: "leaking"
  // contained both "leak" and "leaking", scoring twice for one signal.
  it("scores a stem and its inflections identically", () => {
    const a = extractWithRules("The dishwasher leaks onto the floor.");
    const b = extractWithRules("The dishwasher is leaking onto the floor.");
    expect(a.suggestedServiceId).toBe("repair");
    expect(b.suggestedServiceId).toBe("repair");
    expect(a.confidence).toBe(b.confidence);
  });

  it("does not read 'sometimes' as a low urgency signal", () => {
    const result = extractWithRules(
      "The fridge sometimes cuts out and the food is warm.",
    );
    // "sometime" is a substring of "sometimes" but says nothing about rush.
    expect(result.urgency).not.toBe("low");
    expect(result.suggestedServiceId).toBe("diagnostic");
  });

  it("still reads a genuine low urgency phrase", () => {
    expect(extractWithRules("The dryer squeaks, no rush.").urgency).toBe("low");
  });

  it("does not match a term inside an unrelated word", () => {
    // "seal" must not fire on "sealant aisle" style false positives, and a bare
    // "am" must never read as a morning preference.
    expect(extractWithRules("I am not sure what is wrong.").timePreference).toBe(
      "any",
    );
  });
});

describe("output shape", () => {
  it("returns a usable issue when the message opens with punctuation", () => {
    const result = extractWithRules(". my dishwasher is leaking everywhere");
    expect(result.issue.length).toBeGreaterThan(0);
  });

  it("always reports the rules source and a bounded confidence", () => {
    const result = extractWithRules("Dishwasher is leaking badly.");
    expect(result.source).toBe("rules");
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("truncates a long first clause rather than overflowing the field", () => {
    const long = `${"the machine is making a very odd noise ".repeat(6)}, please help`;
    expect(extractWithRules(long).issue.length).toBeLessThanOrEqual(90);
  });

  it("survives a message with no sentence punctuation", () => {
    const result = extractWithRules("fridge warm freezer fine food spoiling urgent");
    expect(result.urgency).toBe("high");
    expect(result.issue.length).toBeGreaterThan(0);
  });
});
