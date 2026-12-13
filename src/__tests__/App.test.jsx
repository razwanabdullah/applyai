// End-to-end flow in a simulated browser: paste a job, get a match, save it, and
// check the tracker keeps it after a reload. Claude is replaced by a mocked fetch.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App.jsx";
import { STORAGE_KEY } from "../lib/tracker.js";

const reply = obj => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "text", text: JSON.stringify(obj) }] }) });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("applyai_api_key", "sk-test");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ApplyAI", () => {
  it("starts with an empty tracker (no sample data)", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Tracker" }));
    expect(screen.getByText(/No applications yet/)).toBeTruthy();
  });

  it("matches a job, saves it, and keeps it after a reload", async () => {
    const fetchMock = vi.fn(async () => reply({
      score: "84", strengths: ["Digital lending", "Payments", "Stakeholders"], gaps: ["Kotlin"],
      verdict: "Strong fit for the role.", jobTitle: "Product Manager, Payments", company: "Acme Bank",
    }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    const { unmount } = render(<App />);
    await user.click(screen.getByRole("button", { name: "Find & Match" }));
    await user.type(screen.getByPlaceholderText(/Paste job description/), "PM for payments at Acme Bank");
    await user.click(screen.getByRole("button", { name: /Analyze Match/ }));

    expect(await screen.findByText("Product Manager, Payments")).toBeTruthy();
    expect(screen.getByText("84%")).toBeTruthy();
    expect(screen.getByText("Strong fit for the role.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1].headers["x-api-key"]).toBe("sk-test");

    await user.click(screen.getByRole("button", { name: "Save to Tracker" }));
    expect(screen.getByText("Acme Bank")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toHaveLength(1);

    unmount();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Tracker" }));
    expect(screen.getByText("Acme Bank")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Remove Acme Bank" }));
    expect(screen.queryByText("Acme Bank")).toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual([]);
  });

  it("shows a clear message when the API call fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "invalid key" } }) })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Find & Match" }));
    await user.type(screen.getByPlaceholderText(/Paste job description/), "Any job");
    await user.click(screen.getByRole("button", { name: /Analyze Match/ }));
    expect(await screen.findByText(/Could not analyze/)).toBeTruthy();
  });
});
