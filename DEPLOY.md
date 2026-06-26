# FirstFix — Deploy to a public URL (Vercel + Neon Postgres)

The local demo uses SQLite for zero setup. To put a **shareable link** in your outreach
message, deploy to Vercel with a hosted Postgres (Neon's free tier is enough). ~15 minutes.

The schema uses only Postgres-compatible types — the *only* code change is the datasource
provider line below.

## 1. Create a Postgres database (Neon — free)

1. Go to https://neon.tech → sign up (GitHub login is fine) → **New Project**.
2. Copy the **connection string** (looks like `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`).
   - Use the **pooled** connection string for the app, the **direct** one for migrations.

## 2. Point Prisma at Postgres

In `prisma/schema.prisma`, change the datasource block from:

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}
```

to:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

> Keep a `sqlite` copy on a local branch if you still want zero-setup local runs.
> Prisma can't switch provider via env var, so this one line is the toggle.

## 3. Push the schema + seed the hosted DB (from your machine, once)

```bash
export DATABASE_URL="<your Neon connection string>"
npx prisma db push      # creates tables in Neon
npm run db:seed         # loads the synthetic German demo data
```

Verify in the Neon SQL console that `Job` has rows.

## 4. Deploy to Vercel

```bash
npm i -g vercel         # if not installed
vercel                  # link/create the project (accept defaults)
vercel env add DATABASE_URL   # paste the Neon pooled connection string, select all envs
vercel --prod
```

Or via the dashboard: **Import** the Git repo at https://vercel.com/new, add the
`DATABASE_URL` environment variable, deploy.

### Build settings (Vercel auto-detects Next.js)
- Build command: `prisma generate && next build`
- Install command: `npm install`

> `prisma generate` must run on Vercel. The simplest way is a `postinstall` script —
> see step 5.

## 5. Make Prisma generate on Vercel

Add this to `package.json` `scripts` (so the client is generated on every Vercel build):

```json
"postinstall": "prisma generate"
```

## 6. Result

You get a URL like `https://firstfix.vercel.app`. Smoke-test:

- `/` landing
- `/ops` dashboard (KPIs + scorecards)
- `/install` installer app

Put that URL (or, better, a short Loom recorded over it) in `OUTREACH.md`'s `[link]`.

## Notes / gotchas

- **Data resets:** the seed is idempotent-ish but re-running `npm run db:seed` against a
  populated DB will duplicate rows — run `npm run db:reset` to wipe + reseed.
- **Photo capture** is simulated (`cam://…` placeholder) — no blob storage needed for the demo.
- **Read-only viewers:** the demo lets anyone with the link click Verify/Rework/submit.
  That's fine for a sales demo; if you want it pristine between calls, just re-seed before each.
- **Cost:** Neon free tier + Vercel Hobby = $0 for a demo of this size.
