import { describe, it, expect } from "vitest";
import {
  createApplication, updateStatus, removeApplication, computeStats,
  loadApplications, saveApplications, STORAGE_KEY,
} from "../lib/tracker.js";

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data };
};

const apps = [
  { id: 1, company: "A", role: "PM", date: "2026-01-01", score: 80, status: "Interview" },
  { id: 2, company: "B", role: "PO", date: "2026-01-02", score: 61, status: "Applied" },
  { id: 3, company: "C", role: "BA", date: "2026-01-03", score: 90, status: "Offer" },
];

describe("tracker", () => {
  it("creates a pending application from a match", () => {
    const now = new Date("2026-06-15T10:00:00Z");
    expect(createApplication({ company: "Acme", jobTitle: "Product Owner", score: 77 }, { now })).toEqual({
      id: now.getTime(), company: "Acme", role: "Product Owner", date: "2026-06-15", score: 77, status: "Pending",
    });
  });

  it("updates status immutably and ignores unknown statuses", () => {
    const next = updateStatus(apps, 2, "Interview");
    expect(next[1].status).toBe("Interview");
    expect(apps[1].status).toBe("Applied");
    expect(updateStatus(apps, 2, "Ghosted")).toBe(apps);
  });

  it("removes an application", () => {
    expect(removeApplication(apps, 1).map(a => a.id)).toEqual([2, 3]);
  });

  it("computes stats", () => {
    expect(computeStats(apps)).toEqual({ total: 3, interviews: 1, offers: 1, avgScore: 77 });
    expect(computeStats([])).toEqual({ total: 0, interviews: 0, offers: 0, avgScore: 0 });
  });

  it("round-trips through storage", () => {
    const storage = memoryStorage();
    saveApplications(apps, storage);
    expect(loadApplications(storage)).toEqual(apps);
  });

  it("survives corrupt or tampered storage", () => {
    expect(loadApplications(memoryStorage({ [STORAGE_KEY]: "{oops" }))).toEqual([]);
    expect(loadApplications(memoryStorage({ [STORAGE_KEY]: '{"not":"a list"}' }))).toEqual([]);
    const mixed = JSON.stringify([apps[0], { id: 9, company: "X", status: "Unknown" }, null]);
    expect(loadApplications(memoryStorage({ [STORAGE_KEY]: mixed }))).toEqual([apps[0]]);
  });

  it("does not throw when storage is unavailable", () => {
    const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("full"); } };
    expect(loadApplications(broken)).toEqual([]);
    expect(() => saveApplications(apps, broken)).not.toThrow();
  });
});
