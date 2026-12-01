import { describe, expect, it } from "vitest";
import {
  COMPARISON_ROWS,
  EDITIONS,
  FAQS,
  PRICING_PILLARS,
  recommendEdition,
  SHARED_CORE_FEATURES,
} from "./editions";

describe("EMP marketing edition catalog", () => {
  it("defines all 5 editions with 6 included items and non-empty copy", () => {
    expect(EDITIONS).toHaveLength(5);
    expect(EDITIONS.map((e) => e.id)).toEqual([
      "early_childhood",
      "primary",
      "secondary",
      "higher_ed",
      "institution_suite",
    ]);
    for (const edition of EDITIONS) {
      expect(edition.name.trim().length).toBeGreaterThan(0);
      expect(edition.tagline.trim().length).toBeGreaterThan(0);
      expect(edition.description.trim().length).toBeGreaterThan(0);
      expect(edition.installerName.endsWith("-setup.exe")).toBe(true);
      expect(edition.included).toHaveLength(6);
    }
  });

  it("provides exact shared core, comparison, pricing and FAQ counts", () => {
    expect(SHARED_CORE_FEATURES).toHaveLength(6);
    expect(COMPARISON_ROWS).toHaveLength(10);
    expect(PRICING_PILLARS).toHaveLength(3);
    expect(FAQS).toHaveLength(7);
    for (const row of COMPARISON_ROWS) {
      expect(Boolean(row.institution_suite)).toBe(true);
    }
  });

  it("recommends a single edition when one level is chosen and Institution Suite when multiple levels are chosen", () => {
    expect(recommendEdition(["early_childhood"]).id).toBe("early_childhood");
    expect(recommendEdition(["primary"]).id).toBe("primary");
    expect(recommendEdition(["secondary"]).id).toBe("secondary");
    expect(recommendEdition(["higher_ed"]).id).toBe("higher_ed");
    expect(recommendEdition(["primary", "secondary"]).id).toBe(
      "institution_suite",
    );
    expect(recommendEdition([]).id).toBe("institution_suite");
  });
});
