// The application tracker: pure state helpers plus localStorage persistence.

export const STATUSES = ["Pending", "Applied", "Interview", "Offer", "Rejected"];
export const STORAGE_KEY = "applyai_applications_v1";

export function createApplication(match, { now = new Date(), id = now.getTime() } = {}) {
  return {
    id,
    company: match?.company || "Unknown",
    role: match?.jobTitle || "Role",
    date: now.toISOString().slice(0, 10),
    score: match?.score || 0,
    status: "Pending",
  };
}

export function updateStatus(apps, id, status) {
  if (!STATUSES.includes(status)) return apps;
  return apps.map(a => (a.id === id ? { ...a, status } : a));
}

export function removeApplication(apps, id) {
  return apps.filter(a => a.id !== id);
}

export function computeStats(apps) {
  const count = s => apps.filter(a => a.status === s).length;
  return {
    total: apps.length,
    interviews: count("Interview"),
    offers: count("Offer"),
    avgScore: apps.length ? Math.round(apps.reduce((s, a) => s + (a.score || 0), 0) / apps.length) : 0,
  };
}

const isApp = a => a && typeof a === "object" && "id" in a && typeof a.company === "string" && STATUSES.includes(a.status);

export function loadApplications(storage = globalThis.localStorage) {
  try {
    const data = JSON.parse(storage?.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data.filter(isApp) : [];
  } catch {
    return [];
  }
}

export function saveApplications(apps, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(apps)); } catch { /* private mode or full */ }
}
