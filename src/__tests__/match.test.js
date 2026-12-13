import { describe, it, expect } from "vitest";
import { clampScore, scoreColor, normalizeMatch, normalizeProfile } from "../lib/match.js";

describe("clampScore", () => {
  it.each([[87, 87], ["72", 72], [64.6, 65], [140, 100], [-5, 0], ["n/a", 0], [undefined, 0]])("%s -> %s", (input, out) => {
    expect(clampScore(input)).toBe(out);
  });
});

describe("scoreColor", () => {
  it("uses green, amber and red bands", () => {
    expect(scoreColor(75)).toBe("#10b981");
    expect(scoreColor(50)).toBe("#f59e0b");
    expect(scoreColor(49)).toBe("#ef4444");
  });
});

describe("normalizeMatch", () => {
  it("returns a stable shape from a messy reply", () => {
    const m = normalizeMatch({
      score: "91", strengths: ["Payments", " ", "Python", "Delivery", "Extra"], gaps: "none",
      verdict: " Strong fit. ", jobTitle: "", company: "Acme Bank",
    });
    expect(m).toEqual({
      score: 91, strengths: ["Payments", "Python", "Delivery"], gaps: [],
      verdict: "Strong fit.", jobTitle: "Role", company: "Acme Bank",
    });
  });
  it("returns null when there is nothing to normalise", () => {
    expect(normalizeMatch(null)).toBeNull();
    expect(normalizeMatch("text")).toBeNull();
  });
});

describe("normalizeProfile", () => {
  it("fills missing fields and de-duplicates skills", () => {
    const p = normalizeProfile({ name: "Asha", skills: ["SQL", "SQL", "Python"], experience: null });
    expect(p.name).toBe("Asha");
    expect(p.skills).toEqual(["SQL", "Python"]);
    expect(p.experience).toEqual([]);
    expect(p.education).toEqual([]);
  });
  it("defaults the name", () => {
    expect(normalizeProfile({}).name).toBe("Your Profile");
  });
});
