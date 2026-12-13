import { useState, useRef, useCallback } from "react";

const TABS = ["Profile", "Find & Match", "Apply", "Tracker"];

const STATUS_COLORS = {
  "Applied": "#3b82f6",
  "Interview": "#f59e0b",
  "Offer": "#10b981",
  "Rejected": "#ef4444",
  "Pending": "#8b5cf6",
};

// ─── Anthropic API helper ────────────────────────────────────────────────────
// The key comes from a local .env file (never committed) or is entered in the app
// and kept in this browser only.
function getApiKey() {
  const fromEnv = import.meta.env.VITE_ANTHROPIC_API_KEY;
  if (fromEnv) return fromEnv;
  let key = "";
  try { key = localStorage.getItem("applyai_api_key") || ""; } catch {}
  if (!key) {
    key = (window.prompt("Enter your Anthropic API key (stored only in this browser):") || "").trim();
    if (key) { try { localStorage.setItem("applyai_api_key", key); } catch {} }
  }
  return key;
}

async function callClaude(systemPrompt, userMessage, onChunk) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("No Anthropic API key set. See README.");
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5-5",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `API error ${response.status}`);
  const text = data.content?.map(b => b.text || "").join("") || "";
  if (onChunk) onChunk(text);
  return text;
}

async function callClaudeJSON(systemPrompt, userMessage) {
  const text = await callClaude(systemPrompt + "\n\nRespond ONLY with valid JSON. No markdown, no backticks, no extra text.", userMessage);
  try { return JSON.parse(text.replace(/```json|```/g, "").trim()); }
  catch { return null; }
}

// ─── Components ───────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div style={{ display: "inline-block", width: 18, height: 18, border: "2px solid #ffffff44", borderTop: "2px solid #fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
  );
}

function Tag({ children, color = "#3b82f6" }) {
  return (
    <span style={{ background: color + "22", color, border: `1px solid ${color}44`, borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 600, letterSpacing: "0.04em" }}>
      {children}
    </span>
  );
}

function ScoreBadge({ score }) {
  const color = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ position: "relative", width: 64, height: 64 }}>
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#ffffff11" strokeWidth="6" />
        <circle cx="32" cy="32" r="27" fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={`${(score / 100) * 170} 170`}
          strokeLinecap="round"
          transform="rotate(-90 32 32)" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color }}>
        {score}%
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function JobApp() {
  const [tab, setTab] = useState(0);
  const [profile, setProfile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [jobInput, setJobInput] = useState("");
  const [matchResult, setMatchResult] = useState(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [coverLetter, setCoverLetter] = useState("");
  const [loadingCover, setLoadingCover] = useState(false);
  const [applications, setApplications] = useState([
    { id: 1, company: "Stripe", role: "Senior Engineer", date: "2026-05-28", score: 88, status: "Interview" },
    { id: 2, company: "Linear", role: "Product Designer", date: "2026-06-01", score: 74, status: "Applied" },
    { id: 3, company: "Vercel", role: "DX Engineer", date: "2026-06-05", score: 91, status: "Pending" },
  ]);
  const fileRef = useRef();

  // ── Resume parse ──
  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoadingProfile(true);
    try {
      const text = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsText(file);
      });
      setResumeText(text);
      const parsed = await callClaudeJSON(
        "You are a resume parser. Extract structured information from the resume text.",
        `Parse this resume and return JSON with keys: name, title, email, skills (array), experience (array of {company, role, years}), education (array of {institution, degree}), summary (2 sentences max).\n\nRESUME:\n${text.slice(0, 4000)}`
      );
      if (parsed) setProfile(parsed);
      else setProfile({ name: "Your Profile", title: "Professional", skills: [], experience: [], education: [], summary: "Resume uploaded successfully." });
    } catch {
      setProfile({ name: "Your Profile", title: "Professional", skills: [], experience: [], education: [], summary: "Could not parse resume — try pasting text below." });
    }
    setLoadingProfile(false);
  };

  // ── Match job ──
  const handleMatch = async () => {
    if (!jobInput.trim()) return;
    setLoadingMatch(true);
    setMatchResult(null);
    setCoverLetter("");
    const profileStr = profile ? JSON.stringify(profile) : resumeText.slice(0, 2000);
    let result = null;
    try {
    result = await callClaudeJSON(
      "You are a job match analyst. Be precise and data-driven.",
      `Given this candidate profile and job posting, return JSON with:
- score (0-100 integer)
- strengths (array of 3 short strings)
- gaps (array of 2-3 short strings)
- verdict (one sentence, honest assessment)
- jobTitle (extracted from posting)
- company (extracted from posting, or "Unknown")

CANDIDATE: ${profileStr}
JOB POSTING: ${jobInput.slice(0, 3000)}`
    );
    } catch (err) { console.error(err); }
    setMatchResult(result || { score: 0, strengths: [], gaps: [], verdict: "Could not analyze. Check your API key and try again.", jobTitle: "Role", company: "Company" });
    setLoadingMatch(false);
  };

  // ── Cover letter ──
  const handleCoverLetter = async () => {
    if (!matchResult) return;
    setLoadingCover(true);
    setCoverLetter("");
    const profileStr = profile ? JSON.stringify(profile) : resumeText.slice(0, 2000);
    let letter = "";
    try {
    letter = await callClaude(
      "You are an expert career coach who writes compelling, specific, non-generic cover letters. Write in first person. Be concise (3 paragraphs). Reference specific details from both the resume and job posting.",
      `Write a tailored cover letter for:\nCANDIDATE: ${profileStr}\nJOB: ${jobInput.slice(0, 2000)}`
    );
    } catch (err) { letter = "Could not generate the cover letter: " + err.message; }
    setCoverLetter(letter);
    setLoadingCover(false);
  };

  // ── Save application ──
  const handleSaveApplication = () => {
    if (!matchResult) return;
    const newApp = {
      id: Date.now(),
      company: matchResult.company || "Unknown",
      role: matchResult.jobTitle || "Role",
      date: new Date().toISOString().slice(0, 10),
      score: matchResult.score || 0,
      status: "Pending",
    };
    setApplications(prev => [newApp, ...prev]);
    setTab(3);
  };

  const updateStatus = (id, status) => {
    setApplications(prev => prev.map(a => a.id === id ? { ...a, status } : a));
  };

  // ── Stats ──
  const stats = {
    total: applications.length,
    interviews: applications.filter(a => a.status === "Interview").length,
    offers: applications.filter(a => a.status === "Offer").length,
    avgScore: applications.length ? Math.round(applications.reduce((s, a) => s + a.score, 0) / applications.length) : 0,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#09090f", color: "#e8e8f0", fontFamily: "'DM Sans', 'Segoe UI', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Syne:wght@700;800&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        textarea, input { font-family: inherit; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #ffffff22; border-radius: 3px; }
        .tab-btn { background: none; border: none; cursor: pointer; padding: 10px 20px; border-radius: 10px; font-size: 14px; font-weight: 500; transition: all 0.2s; }
        .tab-btn:hover { background: #ffffff0d; }
        .tab-btn.active { background: #ffffff15; color: #fff; }
        .btn-primary { background: linear-gradient(135deg, #6366f1, #8b5cf6); border: none; color: #fff; padding: 12px 24px; border-radius: 12px; font-size: 14px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: all 0.2s; }
        .btn-primary:hover { opacity: 0.9; transform: translateY(-1px); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .btn-ghost { background: #ffffff0d; border: 1px solid #ffffff15; color: #e8e8f0; padding: 10px 18px; border-radius: 10px; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.2s; }
        .btn-ghost:hover { background: #ffffff18; }
        .card { background: #13131f; border: 1px solid #ffffff0f; border-radius: 16px; padding: 24px; }
        .input-field { background: #0d0d18; border: 1px solid #ffffff15; border-radius: 12px; color: #e8e8f0; padding: 12px 16px; font-size: 14px; width: 100%; transition: border-color 0.2s; outline: none; }
        .input-field:focus { border-color: #6366f144; }
        .fade-up { animation: fadeUp 0.4s ease forwards; }
        select { background: #0d0d18; border: 1px solid #ffffff15; border-radius: 8px; color: #e8e8f0; padding: 6px 10px; font-size: 12px; outline: none; cursor: pointer; }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #ffffff0a", padding: "0 32px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
            <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 18, letterSpacing: "-0.02em" }}>ApplyAI</span>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            {TABS.map((t, i) => (
              <button key={t} className={`tab-btn ${tab === i ? "active" : ""}`} style={{ color: tab === i ? "#fff" : "#888" }} onClick={() => setTab(i)}>{t}</button>
            ))}
          </div>
          {profile && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 30, height: 30, borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700 }}>
                {(profile.name || "U")[0]}
              </div>
              <span style={{ fontSize: 13, color: "#aaa" }}>{profile.name || "Profile"}</span>
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "32px 32px" }}>

        {/* ── TAB 0: Profile ── */}
        {tab === 0 && (
          <div className="fade-up">
            <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Your Profile</h2>
            <p style={{ color: "#666", marginBottom: 28, fontSize: 14 }}>Upload your resume to get started. We'll extract your skills and experience automatically.</p>

            {!profile ? (
              <div className="card" style={{ textAlign: "center", padding: 48 }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>📄</div>
                <div style={{ fontWeight: 600, fontSize: 18, marginBottom: 8 }}>Drop your resume</div>
                <div style={{ color: "#666", fontSize: 13, marginBottom: 24 }}>Supports .txt, .pdf (text-based), .md</div>
                <input ref={fileRef} type="file" accept=".txt,.md,.pdf" style={{ display: "none" }} onChange={handleFile} />
                <button className="btn-primary" onClick={() => fileRef.current.click()} disabled={loadingProfile}>
                  {loadingProfile ? <><Spinner /> Parsing…</> : "Upload Resume"}
                </button>
                <div style={{ margin: "24px 0", color: "#333", fontSize: 13 }}>— or paste your resume text below —</div>
                <textarea className="input-field" rows={8} placeholder="Paste resume text here…" value={resumeText} onChange={e => setResumeText(e.target.value)} style={{ resize: "vertical" }} />
                {resumeText && <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => { setProfile({ name: "Your Profile", title: "Professional", skills: [], experience: [], education: [], summary: "Resume text provided." }); setLoadingProfile(false); }}>Use This Text</button>}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 16 }}>
                <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800 }}>{profile.name}</div>
                    <div style={{ color: "#8b5cf6", fontSize: 14, fontWeight: 500, marginTop: 4 }}>{profile.title}</div>
                    {profile.email && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{profile.email}</div>}
                    {profile.summary && <p style={{ color: "#aaa", fontSize: 14, marginTop: 12, lineHeight: 1.6, maxWidth: 540 }}>{profile.summary}</p>}
                  </div>
                  <button className="btn-ghost" onClick={() => { setProfile(null); setResumeText(""); }}>Re-upload</button>
                </div>

                {profile.skills?.length > 0 && (
                  <div className="card">
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#555", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>Skills</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {profile.skills.map(s => <Tag key={s}>{s}</Tag>)}
                    </div>
                  </div>
                )}

                {profile.experience?.length > 0 && (
                  <div className="card">
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#555", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16 }}>Experience</div>
                    {profile.experience.map((e, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < profile.experience.length - 1 ? "1px solid #ffffff08" : "none" }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{e.role}</div>
                          <div style={{ color: "#666", fontSize: 13 }}>{e.company}</div>
                        </div>
                        {e.years && <div style={{ color: "#555", fontSize: 12 }}>{e.years}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 1: Find & Match ── */}
        {tab === 1 && (
          <div className="fade-up">
            <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Match a Job</h2>
            <p style={{ color: "#666", marginBottom: 28, fontSize: 14 }}>Paste a job posting below and we'll score how well you fit — instantly.</p>

            {!profile && (
              <div style={{ background: "#f59e0b11", border: "1px solid #f59e0b33", borderRadius: 12, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: "#f59e0b" }}>
                ⚠️ Upload your resume in the Profile tab for more accurate matching.
              </div>
            )}

            <div className="card" style={{ marginBottom: 16 }}>
              <textarea className="input-field" rows={10} placeholder="Paste job description here…&#10;&#10;e.g. 'We're looking for a Senior Frontend Engineer at Stripe…'" value={jobInput} onChange={e => setJobInput(e.target.value)} style={{ resize: "vertical", background: "transparent", border: "none", padding: 0, fontSize: 14, lineHeight: 1.7 }} />
            </div>

            <button className="btn-primary" onClick={handleMatch} disabled={loadingMatch || !jobInput.trim()} style={{ marginBottom: 28 }}>
              {loadingMatch ? <><Spinner /> Analyzing…</> : "Analyze Match →"}
            </button>

            {matchResult && (
              <div className="fade-up" style={{ display: "grid", gap: 16 }}>
                <div className="card" style={{ display: "flex", gap: 24, alignItems: "center" }}>
                  <ScoreBadge score={matchResult.score} />
                  <div>
                    <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 18, fontWeight: 800 }}>{matchResult.jobTitle}</div>
                    <div style={{ color: "#8b5cf6", fontSize: 13, fontWeight: 500 }}>{matchResult.company}</div>
                    <div style={{ color: "#aaa", fontSize: 13, marginTop: 8, fontStyle: "italic" }}>{matchResult.verdict}</div>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div className="card">
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#10b981", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>✓ Strengths</div>
                    {matchResult.strengths?.map((s, i) => (
                      <div key={i} style={{ fontSize: 13, color: "#ccc", padding: "6px 0", borderBottom: "1px solid #ffffff06" }}>• {s}</div>
                    ))}
                  </div>
                  <div className="card">
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>△ Gaps</div>
                    {matchResult.gaps?.map((g, i) => (
                      <div key={i} style={{ fontSize: 13, color: "#ccc", padding: "6px 0", borderBottom: "1px solid #ffffff06" }}>• {g}</div>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12 }}>
                  <button className="btn-primary" onClick={() => setTab(2)}>Generate Cover Letter →</button>
                  <button className="btn-ghost" onClick={handleSaveApplication}>Save to Tracker</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: Apply ── */}
        {tab === 2 && (
          <div className="fade-up">
            <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Application Package</h2>
            <p style={{ color: "#666", marginBottom: 28, fontSize: 14 }}>AI-generated cover letter tailored to the job. Edit freely, then copy to apply.</p>

            {!matchResult ? (
              <div className="card" style={{ textAlign: "center", padding: 48, color: "#555" }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
                Match a job first to generate your cover letter.
                <br />
                <button className="btn-ghost" style={{ marginTop: 16 }} onClick={() => setTab(1)}>Go to Find & Match</button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 16 }}>
                <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{matchResult.jobTitle}</span>
                    <span style={{ color: "#555", margin: "0 8px" }}>@</span>
                    <span style={{ color: "#8b5cf6", fontWeight: 500 }}>{matchResult.company}</span>
                  </div>
                  <ScoreBadge score={matchResult.score} />
                </div>

                <div className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#555", letterSpacing: "0.1em", textTransform: "uppercase" }}>Cover Letter</div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn-ghost" style={{ fontSize: 12, padding: "6px 14px" }} onClick={handleCoverLetter} disabled={loadingCover}>
                        {loadingCover ? <><Spinner /> Writing…</> : coverLetter ? "Regenerate" : "Generate ✦"}
                      </button>
                      {coverLetter && (
                        <button className="btn-ghost" style={{ fontSize: 12, padding: "6px 14px" }} onClick={() => navigator.clipboard.writeText(coverLetter)}>Copy</button>
                      )}
                    </div>
                  </div>
                  {coverLetter ? (
                    <textarea className="input-field" rows={14} value={coverLetter} onChange={e => setCoverLetter(e.target.value)} style={{ resize: "vertical", lineHeight: 1.7, fontSize: 14 }} />
                  ) : (
                    <div style={{ textAlign: "center", padding: "32px 0", color: "#444", fontSize: 14 }}>Click "Generate" to write a tailored cover letter</div>
                  )}
                </div>

                {coverLetter && (
                  <div className="card" style={{ background: "#6366f111", border: "1px solid #6366f133" }}>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>📋 How to apply</div>
                    <div style={{ color: "#aaa", fontSize: 13, lineHeight: 1.8 }}>
                      1. Copy the cover letter above<br />
                      2. Head to <strong>LinkedIn / Indeed / company careers page</strong><br />
                      3. Paste during application — your cover letter is ready to go<br />
                      4. Save the application to your tracker below
                    </div>
                    <button className="btn-ghost" style={{ marginTop: 14, fontSize: 13 }} onClick={handleSaveApplication}>Save to Tracker →</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: Tracker ── */}
        {tab === 3 && (
          <div className="fade-up">
            <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Application Tracker</h2>
            <p style={{ color: "#666", marginBottom: 28, fontSize: 14 }}>Your complete job search history and success metrics.</p>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
              {[
                { label: "Total Applied", value: stats.total, color: "#6366f1" },
                { label: "Interviews", value: stats.interviews, color: "#f59e0b" },
                { label: "Offers", value: stats.offers, color: "#10b981" },
                { label: "Avg Match", value: `${stats.avgScore}%`, color: "#8b5cf6" },
              ].map(s => (
                <div key={s.label} className="card" style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontFamily: "'Syne',sans-serif", fontWeight: 800, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: 11, color: "#555", marginTop: 4, letterSpacing: "0.06em", textTransform: "uppercase" }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Applications list */}
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 100px 80px 120px", gap: 0, padding: "12px 20px", borderBottom: "1px solid #ffffff08", fontSize: 11, color: "#444", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                <div>Company</div><div>Role</div><div>Date</div><div>Match</div><div>Status</div>
              </div>
              {applications.map((a, i) => (
                <div key={a.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 100px 80px 120px", gap: 0, padding: "14px 20px", borderBottom: i < applications.length - 1 ? "1px solid #ffffff06" : "none", alignItems: "center" }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{a.company}</div>
                  <div style={{ color: "#aaa", fontSize: 13 }}>{a.role}</div>
                  <div style={{ color: "#555", fontSize: 12 }}>{a.date}</div>
                  <div>
                    <span style={{ color: a.score >= 75 ? "#10b981" : a.score >= 50 ? "#f59e0b" : "#ef4444", fontWeight: 700, fontSize: 14 }}>{a.score}%</span>
                  </div>
                  <div>
                    <select value={a.status} onChange={e => updateStatus(a.id, e.target.value)} style={{ color: STATUS_COLORS[a.status] || "#aaa" }}>
                      {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              ))}
              {applications.length === 0 && (
                <div style={{ textAlign: "center", padding: "48px 0", color: "#444" }}>No applications yet. Start by matching a job!</div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
