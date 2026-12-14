// Turning model output into data the UI can trust.

const asStrings = (v, max) =>
  (Array.isArray(v) ? v : []).filter(s => typeof s === "string" && s.trim()).map(s => s.trim()).slice(0, max);

/** Clamp a score to a whole number from 0 to 100 (0 when it isn't a number). */
export function clampScore(score) {
  const n = Math.round(Number(score));
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
}

/** Green / amber / red, shared by the score ring and the tracker. */
export function scoreColor(score) {
  return score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
}

/**
 * Normalise a job-match reply. Models sometimes return a score as a string,
 * too many bullet points, or leave fields out; the UI always gets the same shape.
 */
export function normalizeMatch(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    score: clampScore(raw.score),
    strengths: asStrings(raw.strengths, 3),
    gaps: asStrings(raw.gaps, 3),
    verdict: typeof raw.verdict === "string" ? raw.verdict.trim() : "",
    jobTitle: (typeof raw.jobTitle === "string" && raw.jobTitle.trim()) || "Role",
    company: (typeof raw.company === "string" && raw.company.trim()) || "Unknown",
  };
}

/** Drop repeats that differ only in case or spacing ("SQL", "sql "), keeping the first spelling. */
export function uniqueSkills(skills) {
  const seen = new Set();
  return skills.filter(s => {
    const key = s.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const asText = (v, fallback) => (typeof v === "string" && v.trim()) || fallback;

export const EMPTY_PROFILE = { name: "Your Profile", title: "Professional", skills: [], experience: [], education: [], summary: "" };

/** Normalise a parsed resume so missing lists don't break rendering. */
export function normalizeProfile(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    ...EMPTY_PROFILE,
    ...raw,
    name: asText(raw.name, EMPTY_PROFILE.name),
    title: asText(raw.title, EMPTY_PROFILE.title),
    summary: asText(raw.summary, EMPTY_PROFILE.summary),
    skills: uniqueSkills(asStrings(raw.skills, 40)),
    experience: Array.isArray(raw.experience) ? raw.experience.filter(e => e && typeof e === "object") : [],
    education: Array.isArray(raw.education) ? raw.education.filter(e => e && typeof e === "object") : [],
  };
}
