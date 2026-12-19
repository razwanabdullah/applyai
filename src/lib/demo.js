// Demo mode (the public GitHub Pages build, VITE_DEMO=1): no API key and no AI calls.
// A sample CV and job are filled in, and the replies below stand in for Claude's.

export const DEMO = Boolean(import.meta.env.VITE_DEMO);

export const SAMPLE_RESUME = `Nadia Karim
Product Analyst · nadia.karim@example.com · Dhaka

SUMMARY
Product analyst with 4 years in digital banking. Built dashboards and ran experiments that grew mobile wallet sign-ups.

EXPERIENCE
Product Analyst, Meghna Digital Bank (2022 to now)
- Ran A/B tests on the onboarding flow; completion rose from 61% to 74%.
- Built Power BI dashboards for the payments team.
Business Analyst, Padma Fintech (2020 to 2022)
- Wrote requirements for a merchant QR payments launch with 3 partner banks.

SKILLS
SQL, Power BI, Python, A/B testing, Jira, Requirements writing, Stakeholder management

EDUCATION
BBA, University of Dhaka`;

export const SAMPLE_JOB = `Senior Product Manager, Payments
Northwind Pay, Dhaka (hybrid)

We are looking for a product manager to own our wallet and merchant payments roadmap.
You will work with engineering, design, compliance and partner banks.

Requirements
- 5+ years in product or analytics, ideally in payments or fintech
- Comfortable with SQL and data-driven decisions
- Experience launching products with banking partners
- Experience managing a team of product managers is a plus`;

const PROFILE = {
  name: "Nadia Karim",
  title: "Product Analyst",
  email: "nadia.karim@example.com",
  skills: ["SQL", "Power BI", "Python", "A/B testing", "Jira", "Requirements writing", "Stakeholder management"],
  experience: [
    { company: "Meghna Digital Bank", role: "Product Analyst", years: "2022 to now" },
    { company: "Padma Fintech", role: "Business Analyst", years: "2020 to 2022" },
  ],
  education: [{ institution: "University of Dhaka", degree: "BBA" }],
  summary: "Product analyst with 4 years in digital banking. Grew mobile wallet onboarding completion from 61% to 74% through A/B testing.",
};

const MATCH = {
  score: 78,
  strengths: [
    "Payments and digital banking experience",
    "Strong SQL and data-driven decisions",
    "Launched merchant QR payments with partner banks",
  ],
  gaps: ["About 4 years against the 5+ asked for", "No experience managing product managers yet"],
  verdict: "A strong fit on payments and data; the gaps are seniority and people management.",
  jobTitle: "Senior Product Manager, Payments",
  company: "Northwind Pay",
};

const COVER_LETTER = `Dear Northwind Pay hiring team,

I am applying for the Senior Product Manager, Payments role. For the past four years I have worked on digital banking products, most recently at Meghna Digital Bank, where I ran A/B tests on our onboarding flow that lifted completion from 61% to 74%.

At Padma Fintech I wrote the requirements for a merchant QR payments launch with three partner banks, so I know how much of a payments roadmap depends on clear work with compliance and bank partners. I use SQL and Power BI daily to decide what to build next and to show whether it worked.

I have not yet managed other product managers, and I would welcome the chance to grow into that at Northwind Pay. I would be glad to talk about how I can help grow your wallet and merchant payments.

Kind regards,
Nadia Karim`;

/** The sample reply for one prompt, picked by the job its system prompt describes. */
export function demoReply(systemPrompt) {
  if (/resume parser/i.test(systemPrompt)) return JSON.stringify(PROFILE);
  if (/job match/i.test(systemPrompt)) return JSON.stringify(MATCH);
  return COVER_LETTER;
}
