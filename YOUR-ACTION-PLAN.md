# Your Action Plan — Everything *You* Need to Do

This is your single to-do list. I (Claude) have finished building the product. What's left
are the steps only you can do — putting it online, recording a short video, and reaching out
to companies. Follow this top to bottom. Don't skip ahead.

**Time needed:** about 2–3 hours total, spread over a few days. None of it is hard.

---

## The big picture (so you know where this is going)

You built **FirstFix** — software that stops heat-pump installers from leaving a job until
it's verifiably done, so companies stop paying for wasted "second visits." Your goal is to
get a **15-minute call** with someone at PAUL Tech (and similar companies) by showing them a
**live demo link** and a **short video**. That call can turn into remote freelance work, a
product sale, or a job.

The plan has 4 stages:

1. **Put the demo online** (so it has a public link anyone can open)
2. **Record a 3-minute video** of you walking through it
3. **Find the right people** to contact
4. **Send the message** and handle replies

---

## STAGE 1 — Put the demo online (≈ 45 min, one time)

Right now the demo only runs on your computer. We need a public link like
`https://firstfix.vercel.app` that you can paste into a message. We'll use two free services:
**Neon** (the database) and **Vercel** (the hosting). Both have free plans — this costs €0.

> 💡 **You don't have to do this alone.** When you reach the command-line parts, open a chat
> with me, tell me you're ready, and I'll walk you through each command one at a time.

### Step 1.1 — Create the database (Neon)
1. Go to **https://neon.tech** and sign up (you can log in with your GitHub or Google account).
2. Click **New Project**. Give it any name (e.g. "firstfix"). Accept the defaults and create it.
3. Find the **connection string**. It looks like this:
   `postgresql://user:password@ep-something.neon.tech/neondb?sslmode=require`
4. **Copy it and paste it somewhere safe** (a notes file). You'll need it twice.

### Step 1.2 — Load the demo data into that database
This is the command-line part. Open your terminal in the project folder
(`/home/useer/E/firstfix`) and tell me you're ready — I'll guide you. In short, it's:
- one tiny edit to a settings file (changing the database type to "postgresql"),
- three commands that create the tables and load the sample data.

(Full details are in `DEPLOY.md`, but you don't need to read it — I'll walk you through it.)

### Step 1.3 — Put the website online (Vercel)
1. Go to **https://vercel.com** and sign up (again, GitHub/Google login is fine).
2. Connect this project. The easiest way: push the code to a GitHub repo, then in Vercel click
   **Add New → Project → Import** that repo. (If you've never used GitHub, tell me — I'll set
   this up with you.)
3. During import, Vercel will ask for an **Environment Variable**. Add one:
   - **Name:** `DATABASE_URL`
   - **Value:** the Neon connection string you saved in Step 1.1
4. Click **Deploy** and wait ~2 minutes.

### Step 1.4 — Test your live link
Vercel gives you a URL (e.g. `https://firstfix-xxxx.vercel.app`). Open it and check all three:
- `your-url/` — the landing page
- `your-url/ops` — the dashboard (you should see the yellow **Insight** banner)
- `your-url/install` — the installer app (in German)

✅ **When all three open, Stage 1 is done.** Save that URL — it's the heart of your outreach.

---

## STAGE 2 — Record a 3-minute video (≈ 30 min)

A short screen recording builds trust instantly — it proves the software is real and shows you
can explain it. Use **Loom** (free at **https://loom.com**) or any screen recorder.

### What to say (follow this script — it's also in `README.md`)
Open your live dashboard and talk for ~3 minutes:

1. **(0:00) The problem.** "As heat-pump rollouts scale, money leaks through the *return visit* —
   the rework trip that happens when a job is marked done without proof."
2. **(0:30) The Insight banner.** Point at it: "The tool has already found the problem — this one
   subcontractor is driving most of the rework cost."
3. **(1:00) The numbers.** First-time-fix rate, repeat visits, and the **projected cost per
   1,000 installs** — "this grows as you scale to a hundred thousand units."
4. **(1:30) The chart + scorecards.** "Procurement can finally act on data, not anecdotes."
5. **(2:00) The installer app.** Switch to `/install`, open a job, try to submit with a missing
   photo or an out-of-range reading → **show the submit button stays locked.** "This is why the
   second visit never gets booked."
6. **(2:45) Close.** "I'd love 15 minutes to hear how you manage subcontractor quality today."

### Tips
- Speak in English, calmly. It doesn't need to be perfect — one or two takes is fine.
- Keep it under 3.5 minutes. Shorter is better.
- At the end, Loom gives you a **shareable link.** Save it.

✅ **When you have a video link, Stage 2 is done.**

---

## STAGE 3 — Find the right people (≈ 30 min)

You're looking for the person who *owns install throughput and cost* — not generic HR.

### Job titles to search for (on LinkedIn)
- Head of Operations / VP Operations
- Head of Field Service / Head of Rollout / Head of Installation
- COO or Head of Engineering (at smaller companies)

### Companies, in priority order (from `OUTREACH.md`)
1. **PAUL Tech AG** (Mannheim) — your main target
2. **thermondo** (Berlin)
3. **1KOMMA5°** (Hamburg)
4. **Enpal** (Berlin)
5. **Viessmann / Vaillant** service partners

### How to do it
1. On LinkedIn, search e.g. `PAUL Tech AG` → click the company → **People** tab.
2. Filter by the titles above. Find 1–2 real people per company.
3. Make a simple list: name, title, company, LinkedIn profile link.

> 🎯 Aim for **4–5 people total** across the companies. Never rely on just one — people are busy.

✅ **When you have a list of 4–5 names, Stage 3 is done.**

---

## STAGE 4 — Send the message (≈ 20 min, then ongoing)

### Before you send — fill in the blanks
Open `OUTREACH.md` and `pitch/index.html` and replace these placeholders:
- `[link]` / `[your demo URL]` → your live Vercel URL (and/or the Loom link)
- `[your name]` → your name
- `[email]` → your email

> To turn `pitch/index.html` into a PDF: open it in your browser → **Print** → **Save as PDF.**
> You can attach this PDF later if someone asks for "more detail."

### The message (copy from `OUTREACH.md`)
It's short, in English, and leads with *their* goal (scaling installs) — **never** mention their
finances. Send it as a LinkedIn connection note or direct message. Include your demo link and/or
the Loom video.

### After you send
- Send to **all 4–5 people**, not one at a time.
- If someone replies positively, offer a **small fixed-scope paid trial** (4–6 weeks, one region).
- If nobody replies in ~1 week, send one polite follow-up. Then move on to the next batch.

✅ **When messages are sent, you've completed the whole plan.** The rest is conversations —
and I can help you prepare for any call.

---

## Quick checklist (print this)

- [ ] **1.1** Neon account + database created, connection string saved
- [ ] **1.2** Demo data loaded into Neon (with my help in the terminal)
- [ ] **1.3** Deployed to Vercel with the `DATABASE_URL` variable
- [ ] **1.4** Live link works: `/`, `/ops`, `/install` all open
- [ ] **2** 3-minute Loom video recorded, link saved
- [ ] **3** List of 4–5 contacts (name, title, company, LinkedIn)
- [ ] **4** Placeholders filled in `OUTREACH.md` + pitch PDF created
- [ ] **4** Messages sent to all contacts
- [ ] **4** Follow-up sent after ~1 week if needed

---

## Where to find things

| You need… | It's here |
|---|---|
| Detailed deploy commands | `DEPLOY.md` |
| The outreach message + target list | `OUTREACH.md` |
| The one-page pitch (→ PDF) | `pitch/index.html` |
| How to run the demo locally + the video script | `README.md` |
| This plan | `YOUR-ACTION-PLAN.md` (you're reading it) |

## When you're stuck
At **any** step — especially Stage 1 (the technical part) — just open a chat with me, tell me
which step number you're on, and paste any error you see. I'll get you unstuck. You do **not**
need to figure the technical parts out alone.
