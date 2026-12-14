import { describe, it, expect } from "vitest";
import { clampScore, scoreColor, normalizeMatch, normalizeProfile, uniqueSkills } from "../lib/match.js";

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
  it("treats skills that differ only in case or spacing as one", () => {
    expect(normalizeProfile({ skills: ["SQL", "sql", "Machine  Learning", "machine learning", "Python"] }).skills)
      .toEqual(["SQL", "Machine  Learning", "Python"]);
  });
  it("replaces a non-text title or summary with the defaults", () => {
    const p = normalizeProfile({ title: { role: "PM" }, summary: 42 });
    expect(p.title).toBe("Professional");
    expect(p.summary).toBe("");
  });
  it("defaults the name", () => {
    expect(normalizeProfile({}).name).toBe("Your Profile");
  });
});

describe("uniqueSkills", () => {
  it("keeps the first spelling and the original order", () => {
    expect(uniqueSkills(["React", "Node", "react", "NODE", "Go"])).toEqual(["React", "Node", "Go"]);
  });
});
