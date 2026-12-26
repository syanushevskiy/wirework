/**
 * The words for a refusal: a problem is a code with its facts, and the text's slots are filled from them — a word as
 * it is, a list with commas between.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_CUSTOMIZE_TEXTS, viewProblemText } from "../customize-texts";

describe("viewProblemText", () => {
  it("fills a problem's facts into its words", () => {
    expect(viewProblemText({ kind: "name-taken", name: "compact" }, DEFAULT_CUSTOMIZE_TEXTS)).toBe(
      'There is already a view named "compact"',
    );
    expect(viewProblemText({ kind: "not-a-layout", detail: "card-1: view" }, DEFAULT_CUSTOMIZE_TEXTS)).toBe(
      "This file holds more than a layout, so it is not imported: card-1: view",
    );
  });

  it("says a list of facts with commas between", () => {
    const text = viewProblemText({ kind: "inner-layouts", containers: ["card-1", "tabs-1"] }, DEFAULT_CUSTOMIZE_TEXTS);
    expect(text).toContain("its own layouts inside card-1, tabs-1,");
    expect(text).toContain("Choose “Only me” or a role");
  });

  it("says a problem without facts as it is", () => {
    expect(viewProblemText({ kind: "empty-name" }, DEFAULT_CUSTOMIZE_TEXTS)).toBe("Give the view a name");
  });
});
