import { describe, it, expect } from "vitest";
import { demoReply, SAMPLE_RESUME, SAMPLE_JOB } from "../lib/demo.js";
import { parseModelJSON } from "../lib/claude.js";
import { normalizeMatch, normalizeProfile } from "../lib/match.js";

describe("demo replies", () => {
  it("give a valid profile, match and cover letter for the app's three prompts", () => {
    const profile = normalizeProfile(parseModelJSON(demoReply("You are a resume parser. Extract…")));
    expect(profile.name).toBe("Nadia Karim");
    const match = normalizeMatch(parseModelJSON(demoReply("You are a job match analyst. Be precise…")));
    expect(match).toMatchObject({ score: 78, company: "Northwind Pay" });
    expect(match.strengths).toHaveLength(3);
    expect(demoReply("You are an expert career coach…")).toMatch(/^Dear Northwind Pay/);
  });

  it("match the sample CV and job they stand in for", () => {
    expect(SAMPLE_RESUME).toMatch(/Nadia Karim/);
    expect(SAMPLE_JOB).toMatch(/Northwind Pay/);
  });
});
