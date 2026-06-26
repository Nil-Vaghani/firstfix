# FirstFix — સંપૂર્ણ પ્રોજેક્ટ ડોક્યુમેન્ટેશન (ગુજરાતી)

> FirstFix કોડબેઝનું સંપૂર્ણ, maintainer-સ્તરનું વિવરણ: આ શું છે, કેવી રીતે કામ કરે છે,
> દરેક ફાઇલ, દરેક ફીચર, બિઝનેસ લોજિક, સિક્યુરિટી, પરફોર્મન્સ, શીખવાનો રસ્તો, અને
> "હવે આગળ શું કરવું" તેનો વ્યવહારુ એન્જિનિયરિંગ રોડમેપ.
>
> આ એક વાર વાંચી લો અને તમે આખા કોડબેઝને ફરી વાંચ્યા વગર પ્રોજેક્ટને maintain, વિસ્તૃત
> અને deploy કરી શકશો.

---

## અનુક્રમણિકા (Table of Contents)

1. [પ્રોજેક્ટ ઓવરવ્યૂ](#1-પ્રોજેક્ટ-ઓવરવ્યૂ)
2. [આર્કિટેક્ચર](#2-આર્કિટેક્ચર)
3. [ફોલ્ડર અને ફાઇલ સ્ટ્રક્ચર](#3-ફોલ્ડર-અને-ફાઇલ-સ્ટ્રક્ચર)
4. [ટેક્નોલોજી સ્ટેક](#4-ટેક્નોલોજી-સ્ટેક)
5. [કોડ ફ્લો](#5-કોડ-ફ્લો)
6. [ફીચર બ્રેકડાઉન](#6-ફીચર-બ્રેકડાઉન)
7. [ડેટાબેઝ વિશ્લેષણ](#7-ડેટાબેઝ-વિશ્લેષણ)
8. [API વિશ્લેષણ (સર્વર એક્શન્સ)](#8-api-વિશ્લેષણ-સર્વર-એક્શન્સ)
9. [બિઝનેસ લોજિક](#9-બિઝનેસ-લોજિક)
10. [ડિપેન્ડન્સીઝ](#10-ડિપેન્ડન્સીઝ)
11. [સિક્યુરિટી](#11-સિક્યુરિટી)
12. [એન્વાયર્નમેન્ટ કોન્ફિગરેશન](#12-એન્વાયર્નમેન્ટ-કોન્ફિગરેશન)
13. [કોડ ક્વોલિટી રિવ્યૂ](#13-કોડ-ક્વોલિટી-રિવ્યૂ)
14. [પરફોર્મન્સ વિશ્લેષણ](#14-પરફોર્મન્સ-વિશ્લેષણ)
15. [લર્નિંગ ગાઇડ](#15-લર્નિંગ-ગાઇડ)
16. [વિઝ્યુઅલ ડાયાગ્રામ્સ](#16-વિઝ્યુઅલ-ડાયાગ્રામ્સ)
17. [ડીપ એક્સપ્લેનેશન મોડ (ફાઇલ-બાય-ફાઇલ)](#17-ડીપ-એક્સપ્લેનેશન-મોડ-ફાઇલ-બાય-ફાઇલ)
18. [ડેવલપર ઇન્ટરવ્યૂ મોડ (50 પ્રશ્નોત્તર)](#18-ડેવલપર-ઇન્ટરવ્યૂ-મોડ-50-પ્રશ્નોત્તર)
19. [પ્રોજેક્ટ સારાંશ (30s / 2m / 5m / ઇન્ટરવ્યૂ)](#19-પ્રોજેક્ટ-સારાંશ)
20. [છુપાયેલું જ્ઞાન (Hidden Knowledge)](#20-છુપાયેલું-જ્ઞાન)
21. [હવે મારે આગળ શું કરવું](#21-હવે-મારે-આગળ-શું-કરવું)

---

## 1. પ્રોજેક્ટ ઓવરવ્યૂ

### આ પ્રોજેક્ટ શું છે?

**FirstFix** એ **હીટ-પંપ (અને સામાન્ય હીટિંગ) ઇન્સ્ટોલેશન રોલઆઉટ માટેના કોન્ટ્રાક્ટર
ક્વોલિટી મેનેજમેન્ટ SaaS ટૂલ**નો ચાલતો ડેમો છે. તે [Next.js](https://nextjs.org) 16 વેબ
એપ્લિકેશન છે, જેમાં એક જ કોડબેઝમાં બે અલગ યુઝર સપાટીઓ છે:

1. **ઇન્સ્ટોલર એપ** (`/install`) — મોબાઇલ-ફર્સ્ટ, **જર્મન ભાષામાં** ફિલ્ડ ટૂલ. દરેક જોબ માટે
   ઇન્સ્ટોલરને એક માર્ગદર્શિત ચેકલિસ્ટ દેખાય છે (ફોટા, મીટર રીડિંગ્સ, સાઇન-ઓફ). જ્યાં સુધી
   દરેક જરૂરી ચેક પાસ ન થાય ત્યાં સુધી "submit/close" બટન **લોક** રહે છે. મીટર રીડિંગ્સ ત્યાં
   જ રેન્જ-વેલિડેટ થાય છે (દા.ત. સિસ્ટમ પ્રેશર 1.0–2.0 bar હોવું જોઈએ).

2. **ઓપ્સ ડેશબોર્ડ** (`/ops`) — HQ ખરીદનાર માટે **અંગ્રેજી ભાષામાં** મેનેજમેન્ટ વ્યૂ. તે
   first-time-fix રેટ, રિપીટ વિઝિટની સંખ્યા, રીવર્કનો યુરો ખર્ચ, સબકોન્ટ્રાક્ટર-દીઠ સ્કોરકાર્ડ,
   અને જોબ-દીઠ ડ્રિલ-ડાઉન દર્શાવે છે, જ્યાં ઓપ્સ જોબને **Verify & close** કરી શકે અથવા
   **Request rework** (જે રિટર્ન વિઝિટ શેડ્યૂલ કરે છે અને સબકોન્ટ્રાક્ટર સામે ગણાય છે).

હોમ પેજ (`/`) એ **પિચ / લેન્ડિંગ સપાટી** છે જે સમસ્યાને રજૂ કરે છે અને બંને એપ્સ સાથે લિંક કરે છે.

### આ કઈ સમસ્યા હલ કરે છે?

મુખ્ય સમસ્યા છે **સબકોન્ટ્રાક્ટર રીવર્ક અને રિપીટ સાઇટ વિઝિટ** — જર્મનમાં
*Nacharbeiten und Mehrfachanfahrten*. જ્યારે ફિલ્ડ ઇન્સ્ટોલર નક્કર પુરાવા વગર જોબને "done"
માર્ક કરે, ત્યારે પાછળથી ખામીઓ બહાર આવે છે અને એક **બીજી (ટાળી શકાય તેવી) વિઝિટ** શેડ્યૂલ
કરવી પડે છે. દરેક રિટર્ન ટ્રિપ પૈસા ખર્ચે છે (ડેમોમાં તે **રિટર્ન વિઝિટ દીઠ €280** તરીકે મોડેલ
કરેલ છે). જેમ ઇન્સ્ટોલ વોલ્યુમ હજારો કે લાખો યુનિટ સુધી વધે છે, આ એક મોટો, શાંત માર્જિન-લીક
બની જાય છે.

FirstFix આને **એક કેન્દ્રિય વિચાર** સાથે હુમલો કરે છે:

> ઇન્સ્ટોલર જોબને "done" ત્યાં સુધી માર્ક ન કરી શકે જ્યાં સુધી દરેક જરૂરી ફોટો, મીટર રીડિંગ
> અને સાઇન-ઓફ સાઇટ પર જ એક **વેરિફિકેશન ગેટ** પાસ ન કરે — જેથી બીજી વિઝિટ પહેલેથી જ
> શેડ્યૂલ ન થાય. પછી ઓપ્સને first-time-fix રેટ, રિપીટ વિઝિટનો યુરો ખર્ચ, અને કયા
> સબકોન્ટ્રાક્ટર તેને ચલાવી રહ્યા છે તે દેખાય છે.

### આ શા માટે બનાવાયું?

તે એક **સેલ્સ / આઉટરીચ પ્રોટોટાઇપ** તરીકે બનાવાયું — એક નક્કર, ચાલતો આર્ટિફેક્ટ જે જર્મન
હીટ-પંપ ઇન્સ્ટોલેશન કંપનીઓના ઓપરેશન્સ લીડર્સ સાથે 15-મિનિટની મીટિંગ મેળવવા માટે છે. સહાયક
ડોક્સ (`OUTREACH.md`, `YOUR-ACTION-PLAN.md`, `DEPLOY.md`, `pitch/index.html`) બિઝનેસ ઇરાદો
સ્પષ્ટ કરે છે: README ખાસ કરીને **PAUL Tech AG** તરફ ઇશારો કરે છે, જેણે પોતાના ઓડિટ થયેલા
FY2024 રિપોર્ટમાં સબકોન્ટ્રાક્ટર રીવર્ક અને રિપીટ વિઝિટને ખર્ચ-લીક તરીકે નામ આપ્યું. FirstFix
એ "તમારી નામ આપેલી સમસ્યાને હું બરાબર આ રીતે ઠીક કરીશ" એવો ડેમો છે.

એટલે તે એક સાથે બે પ્રેક્ષકોને સેવા આપે છે: તે એક **પ્રોડક્ટ ડેમો** છે અને સાથોસાથ ફ્રીલાન્સ કે
પ્રોડક્ટ-વેચાણની વાતચીત માટે એક **પોર્ટફોલિયો / પિચ પીસ** છે.

### લક્ષ્ય યુઝર્સ કોણ છે?

- **મુખ્ય ઇન-પ્રોડક્ટ યુઝર્સ:**
  - *ફિલ્ડ ઇન્સ્ટોલર / સબકોન્ટ્રાક્ટર ક્રૂ* — સાઇટ પર ફોન પર જર્મન ઇન્સ્ટોલર એપ વાપરે છે.
  - *HQ ખાતે ઓપરેશન્સ / ક્વોલિટી મેનેજર* — ગુણવત્તા, ખર્ચ અને સબકોન્ટ્રાક્ટર પ્રદર્શન મોનિટર
    કરવા, અને જોબ verify/reject કરવા અંગ્રેજી ઓપ્સ ડેશબોર્ડ વાપરે છે.
- **મુખ્ય વ્યાપારી પ્રેક્ષક (જેને ડેમો વેચાય છે):** PAUL Tech AG, thermondo, 1KOMMA5°, Enpal,
  અને Viessmann/Vaillant સર્વિસ પાર્ટનર્સ જેવી કંપનીઓના Heads/VPs of Operations, Field
  Service, Rollout, અથવા COOs (જુઓ `OUTREACH.md`).

---

## 2. આર્કિટેક્ચર

### એકંદર આર્કિટેક્ચર

FirstFix એક **સિંગલ Next.js App Router એપ્લિકેશન** છે જે **React Server Components** ઉપરાંત
થોડા **Client Components** વાપરે છે, એકમાત્ર write API તરીકે **React Server Actions** અને
ડેટા લેયર તરીકે **Prisma + SQLite** વાપરે છે. કોઈ અલગ બેકએન્ડ સર્વિસ નથી, કોઈ REST/GraphQL
લેયર નથી, અને (હાલમાં) કોઈ auth નથી.

આર્કિટેક્ચરમાં ત્રણ સ્વચ્છ લેયર છે:

```
┌───────────────────────────────────────────────────────────────┐
│  પ્રેઝન્ટેશન (React)                                          │
│  - Server Components: પેજ સર્વર પર રેન્ડર થાય, Prisma દ્વારા DB │
│    સીધું વાંચે (page.tsx ફાઇલો)                                 │
│  - Client Components: ઇન્ટરેક્ટિવ વિજેટ ("use client")          │
│    InstallerJob, OpsJobActions                                 │
├───────────────────────────────────────────────────────────────┤
│  ડોમેન / લોજિક (શુદ્ધ TypeScript)                            │
│  - src/lib/domain.ts: વેરિફિકેશન GATE અને METRICS.            │
│    Prisma નહીં, React નહીં — સર્વર અને ક્લાયન્ટ બંને પર સમાન.  │
├───────────────────────────────────────────────────────────────┤
│  ડેટા એક્સેસ                                                  │
│  - Server Actions (src/app/actions.ts): એકમાત્ર writers.       │
│  - Prisma client (src/lib/db.ts) → SQLite (prisma/dev.db)     │
└───────────────────────────────────────────────────────────────┘
```

### સૌથી મહત્વનો આર્કિટેક્ચરલ નિર્ણય

વેરિફિકેશન ગેટ અને બધા મેટ્રિક્સ **[src/lib/domain.ts](src/lib/domain.ts) માં શુદ્ધ ફંક્શન્સ**
તરીકે રહે છે — Prisma અને React થી સંપૂર્ણ મુક્ત. આ ઇરાદાપૂર્વકનું છે અને ડિઝાઇનનું હૃદય છે:

- **ક્લાયન્ટ** (`InstallerJob`) દરેક કીસ્ટ્રોક પર `gateState()` કોલ કરે છે જેથી ઇન્સ્ટોલરને
  **લાઇવ ફીડબેક** મળે અને submit બટન enable/disable થાય.
- **સર્વર** (`actions.ts` માં `submitJob`) એ **એ જ** `gateState()` કોલ કરે છે જેથી DB માં
  `SUBMITTED` લખતા પહેલા નિયમ **અધિકૃત રીતે લાગુ** કરી શકે.

એટલે નિયમ એક વાર લખાય છે, બે જગ્યાએ ચાલે છે, અને ક્લાયન્ટ તેને ક્યારેય બાયપાસ ન કરી શકે —
છેડછાડ થયેલી ક્લાયન્ટ request પણ સર્વર-સાઇડ ગેટ પર અટકે છે. આ ક્લાસિક "shared domain logic,
server is source of truth" પેટર્ન છે.

### ભાગો કેવી રીતે ઇન્ટરેક્ટ કરે છે

- **પેજ** (`page.tsx`) એ async Server Components છે. તે `await prisma.job.findMany(...)` કરે,
  સાદો ડેટા ડોમેન ફંક્શન્સ (`metrics`, `scorecards`, `gateState`) માં પાસ કરે, અને રેન્ડર કરે.
- **ક્લાયન્ટ કમ્પોનન્ટ** initial ડેટા props તરીકે મેળવે, snappy UI માટે લોકલ state રાખે, અને
  ફેરફાર persist કરવા **server actions** કોલ કરે.
- **સર્વર એક્શન્સ** ડોમેન લેયર સામે validate કરે, Prisma દ્વારા mutate કરે, પછી
  `revalidatePath(...)` કોલ કરી સંબંધિત cached routes invalidate કરે જેથી આગળનું રેન્ડર તાજો
  ડેટા બતાવે.
- **ડોમેન ફંક્શન્સ** એ બધાનો સહિયારો ગુંદર છે — UI અને actions બંને `@/lib/domain` માંથી import કરે.

### ડેટા ફ્લો શરૂથી અંત સુધી (એક જોબનું જીવન)

```
ASSIGNED ──(ઇન્સ્ટોલર પ્રથમ ચેક એડિટ કરે)──▶ IN_PROGRESS
   │                                            │
   │                            (ઇન્સ્ટોલર બધા જરૂરી ચેક ભરે)
   │                                            ▼
   │                                        ગેટ પાસ થાય
   │                                            │
   │                                   submitJob() સર્વર એક્શન
   │                                            ▼
   │                                       SUBMITTED ──────────────┐
   │                                            │                  │
   │                              ઓપ્સ /ops/jobs/[id] ખોલે         │
   │                          ┌─────────────────┴────────────┐    │
   │                   verifyJob()                     requestRework(reason)
   │                          ▼                                ▼
   │                       CLOSED                           REWORK
   │                  (closedAt સેટ)              (+ નવી Visit row = Mehrfachanfahrt)
   │                                                           │
   └───────────────────────── REWORK ફરી એડિટ થઈ શકે ◀─────────┘
                              (ઇન્સ્ટોલર ઠીક કરી, ફરી submit કરે)
```

દરેક `requestRework` એક `Visit` row ઉમેરે છે. **એક કરતાં વધુ વિઝિટ વાળી જોબ એટલે રિપીટ
વિઝિટ (Mehrfachanfahrt)** — આ એક હકીકત ઓપ્સ ડેશબોર્ડના દરેક મેટ્રિકને ચલાવે છે.

---

## 3. ફોલ્ડર અને ફાઇલ સ્ટ્રક્ચર

```
firstfix/
├── AGENTS.md                  # AI-એજન્ટ નિયમો: "આ Next.js માં breaking changes છે, ડોક્સ વાંચો"
├── CLAUDE.md                  # એક લાઇન: @AGENTS.md (Claude માટે નિયમો import કરે)
├── README.md                  # પ્રોડક્ટ સ્ટોરી + ચલાવવાની સૂચનાઓ + 3-મિનિટ ડેમો પાથ
├── DEPLOY.md                  # સ્ટેપ-બાય-સ્ટેપ Vercel + Neon Postgres ડિપ્લોયમેન્ટ ગાઇડ
├── OUTREACH.md                # સેલ્સ ટાર્ગેટ યાદી + કોલ્ડ-આઉટરીચ મેસેજ ટેમ્પ્લેટ
├── YOUR-ACTION-PLAN.md        # પ્રોજેક્ટ માલિક માટે નોન-ટેક્નિકલ ટૂ-ડૂ યાદી (deploy/record/pitch)
├── .env                       # DATABASE_URL="file:./dev.db"  (SQLite પાથ)
├── .gitignore                 # સ્ટાન્ડર્ડ Next.js ignores (.next, node_modules, .env*, વગેરે)
├── package.json               # સ્ક્રિપ્ટ્સ + ડિપેન્ડન્સીઝ
├── package-lock.json          # લોક કરેલ ડિપેન્ડન્સી ટ્રી
├── next.config.ts             # Next.js config (હાલમાં ખાલી/ડિફોલ્ટ)
├── next-env.d.ts              # Next.js જનરેટ કરેલ TS types (એડિટ ન કરો)
├── tsconfig.json              # TypeScript config; નોંધો path alias "@/*" -> "./src/*"
├── eslint.config.mjs          # ESLint flat config (next core-web-vitals + typescript)
├── postcss.config.mjs         # PostCSS: @tailwindcss/postcss લોડ કરે (Tailwind v4)
│
├── prisma/
│   ├── schema.prisma          # ★ ડેટા મોડેલ: Subcontractor, Building, Job, CheckItem, Visit
│   ├── seed.ts                # ★ વાસ્તવિક સિન્થેટિક જર્મન ડેમો ડેટા જનરેટ કરે
│   └── dev.db                 # SQLite ડેટાબેઝ ફાઇલ (prisma db push વડે બને)
│
├── public/                    # create-next-app ના સ્ટેટિક SVGs (next/vercel/globe/file/window)
│
├── pitch/
│   └── index.html             # સ્ટેન્ડઅલોન એક-પેજ પ્રિન્ટેબલ પિચ (ખોલો → Print → Save as PDF)
│
└── src/
    ├── lib/
    │   ├── db.ts              # ★ Prisma client સિંગલટન (dev hot-reload માં ટકે)
    │   └── domain.ts         # ★★★ કોર: વેરિફિકેશન ગેટ + બધા મેટ્રિક્સ (શુદ્ધ, સહિયારું)
    │
    ├── components/
    │   ├── InstallerJob.tsx   # ★ Client: ઇન્ટરેક્ટિવ ચેકલિસ્ટ + લોક કરેલ submit બટન
    │   ├── OpsJobActions.tsx  # Client: Verify & close / Request rework બટન
    │   ├── StatusBadge.tsx    # Server: રંગીન સ્ટેટસ pill
    │   └── ReworkChart.tsx    # Server: શુદ્ધ-SVG હોરિઝોન્ટલ બાર ચાર્ટ (કોઈ chart લાઇબ્રેરી નહીં)
    │
    └── app/
        ├── layout.tsx         # રૂટ લેઆઉટ: header nav, footer, ગ્લોબલ CSS
        ├── globals.css        # Tailwind import + બેઝ ફોન્ટ
        ├── page.tsx           # "/" લેન્ડિંગ/પિચ પેજ (લાઇવ નંબર માટે metrics વાંચે)
        ├── actions.ts         # ★★ બધા સર્વર એક્શન્સ (write API): 4 mutations
        ├── favicon.ico
        ├── install/
        │   ├── page.tsx       # "/install" જોબ યાદી (જર્મન, મોબાઇલ)
        │   └── [id]/page.tsx  # "/install/:id" સિંગલ-જોબ ચેકલિસ્ટ સ્ક્રીન
        └── ops/
            ├── page.tsx       # "/ops" ડેશબોર્ડ (KPIs, ચાર્ટ, સ્કોરકાર્ડ, all-jobs ટેબલ)
            └── jobs/[id]/page.tsx  # "/ops/jobs/:id" જોબ ડ્રિલ-ડાઉન + review actions
```

### કઈ ફાઇલો સૌથી મહત્વની છે?

પ્રાથમિકતા ક્રમમાં — જો તમે માત્ર પાંચ ફાઇલ વાંચો, તો આ વાંચો:

1. **[src/lib/domain.ts](src/lib/domain.ts)** — ગેટ અને દરેક મેટ્રિક. મગજ.
2. **[prisma/schema.prisma](prisma/schema.prisma)** — ડેટા મોડેલ જેને બધું મેપ થાય.
3. **[src/app/actions.ts](src/app/actions.ts)** — ડેટા બદલવાનો એકમાત્ર રસ્તો; સ્ટેટ મશીન.
4. **[src/components/InstallerJob.tsx](src/components/InstallerJob.tsx)** — લાઇવ ગેટ UX.
5. **[src/app/ops/page.tsx](src/app/ops/page.tsx)** — મેટ્રિક્સ કેવી રીતે ડેશબોર્ડ બને.

`prisma/seed.ts` *ડેમો સમજવા* માટે મહત્વનું છે કારણ કે આખી સ્ટોરી (એક મજબૂત સબકોન્ટ્રાક્ટર
vs. એક સમસ્યાવાળો સબકોન્ટ્રાક્ટર) ત્યાં હાથથી લખાયેલી છે.

---

## 4. ટેક્નોલોજી સ્ટેક

| ટેક્નોલોજી | વર્ઝન | ભૂમિકા | શા માટે પસંદ કરાઈ |
|---|---|---|---|
| **Next.js (App Router)** | 16.2.7 | ફુલ-સ્ટેક React ફ્રેમવર્ક — routing, SSR, server actions | UI + સર્વર લોજિક માટે એક જ ફ્રેમવર્ક; server actions અલગ API લેયરની જરૂર દૂર કરે; પોલિશ્ડ ડેમો ઝડપથી બને. **નોંધ: આ નવું Next.js છે જેમાં જૂના વર્ઝન કરતાં breaking changes છે (જુઓ AGENTS.md).** |
| **React** | 19.2.4 | UI લાઇબ્રેરી; Server + Client Components | Server Components પેજને DB સીધું વાંચવા દે; Client Components ઇન્ટરેક્ટિવિટી સંભાળે. v19 Next 16 માટે જરૂરી. |
| **TypeScript** | ^5 | આખા કોડબેઝમાં static typing | કમ્પાઇલ-ટાઇમે ભૂલો પકડે; સહિયારા ડોમેન types (`CheckLike`, `JobLike`) ગેટ/મેટ્રિક્સને ક્લાયન્ટ અને સર્વર બંને પર reusable અને સલામત બનાવે. |
| **Prisma** | ^6.19.3 | ORM + schema + migrations + seed runner | એક schema માંથી type-safe DB એક્સેસ; SQLite→Postgres સહેલો swap; relational reads માટે સરસ `include`. |
| **SQLite** | (Prisma દ્વારા) | લોકલ ડેટાબેઝ (`prisma/dev.db`) | ઝીરો-સેટઅપ લોકલ રન — કોઈ DB સર્વર ઇન્સ્ટોલ કરવાનું નહીં. હોસ્ટિંગ માટે Postgres swap README/DEPLOY માં. |
| **Tailwind CSS** | ^4 | utility-first સ્ટાઇલિંગ | JSX માં સીધી ઝડપી, consistent સ્ટાઇલિંગ; v4 નવો `@import "tailwindcss"` + PostCSS plugin મોડેલ વાપરે. |
| **@tailwindcss/postcss** | ^4 | Tailwind v4 કમ્પાઇલ કરતો PostCSS plugin | Tailwind v4 માટે જરૂરી entry point. |
| **tsx** | ^4.22.4 | `prisma/seed.ts` (TypeScript) સીધું ચલાવે | seed ને build સ્ટેપ વગર TS માં લખવા દે. |
| **ESLint** + eslint-config-next | ^9 / 16.2.7 | લિન્ટિંગ | Next.js + TS best practices લાગુ કરે. |
| **@prisma/client** | ^6.19.3 | જનરેટ થયેલ, રનટાઇમ DB ક્લાયન્ટ | એપ ખરેખર query માટે જે import કરે છે. |

**દરેકની ભૂમિકા એક વાક્યમાં:** Next.js પેજ રેન્ડર કરે અને server actions ચલાવે; React UI ગોઠવે;
TypeScript ડોમેન type કરે; Prisma SQLite સાથે વાત કરે; Tailwind બધું સ્ટાઇલ કરે; tsx seed ચલાવે;
ESLint કોડ સ્વચ્છ રાખે.

---

## 5. કોડ ફ્લો

### એપ્લિકેશન શરૂ થાય ત્યારે શું થાય છે

1. `npm run dev` એ `next dev` ચલાવે. Next.js App Router બૂટ થાય.
2. કોઈ પણ route ની પ્રથમ request પર **રૂટ લેઆઉટ** [src/app/layout.tsx](src/app/layout.tsx)
   રેન્ડર થાય: તે `<html>` સેટ કરે, `globals.css` import કરે (જે Tailwind લાવે), અને સહિયારો
   header (FirstFix લોગો + `/ops` અને `/install` nav) અને footer દોરે.
3. મેચ થયેલ **પેજ** (Server Component) સર્વર પર ચાલે. દરેક પેજ `export const dynamic =
   "force-dynamic"` જાહેર કરે છે, એટલે Next.js રેન્ડર ક્યારેય cache **ન કરે** — દરેક request
   DB ફરી વાંચે. આ ડેમો હંમેશા લાઇવ ડેટા બતાવે તેની ખાતરી આપે.
4. પેજ `prisma...findMany/findUnique` કોલ કરે. પ્રથમ DB એક્સેસ વખતે [src/lib/db.ts](src/lib/db.ts)
   નો Prisma client સિંગલટન બને (અને dev માં `globalThis` પર cache થાય જેથી hot-reload ઘણા
   ક્લાયન્ટ ન બનાવે).
5. પેજ rows ને `domain.ts` ફંક્શન્સ દ્વારા રૂપાંતરિત કરી HTML પાછું આપે. ટ્રીમાંના ક્લાયન્ટ
   કમ્પોનન્ટ (`InstallerJob`, `OpsJobActions`) બ્રાઉઝરમાં hydrate થાય.

### મુખ્ય યુઝર એક્શન્સ વખતે શું થાય છે

**A) ઇન્સ્ટોલર એક ચેક ભરે (દા.ત. પ્રેશર રીડિંગ દાખલ કરે):**
1. `InstallerJob` (ક્લાયન્ટ) માં દરેક ફેરફાર પર `onReading` ફાયર થાય.
2. તે `patchLocal(...)` કોલ કરે → લોકલ React state તરત અપડેટ થાય (UI લાઇવ લાગે; progress bar
   અને submit બટન `gateState(checks)` દ્વારા ફરી ગણાય).
3. તે `persist(...)` કોલ કરે → `updateCheck` **server action** ને `useTransition` માં wrap કરે.
4. `updateCheck` (સર્વર) ચેક લોડ કરે, જોબ editable status માં છે કે કેમ ખાતરી કરે, patch લખે,
   અને — જો જોબ `ASSIGNED` હતી — તેને `IN_PROGRESS` બનાવે. પછી `revalidatePath` `/install/:id`
   અને `/install` રિફ્રેશ કરે.

**B) ઇન્સ્ટોલર જોબ submit કરે:**
1. submit બટન `gate.canSubmit` ન હોય ત્યાં સુધી `disabled` (ક્લાયન્ટ ગેટ).
2. ક્લિક પર `onSubmit` એ `submitJob` server action કોલ કરે.
3. `submitJob` જોબના checks ફરી લોડ કરે અને `gateState` **સર્વર પર** ફરી ચલાવે. જો ગેટ સંતોષ
   ન થાય તો `{ ok: false, error }` પાછું આપે (defense in depth). સંતોષ થાય તો status `SUBMITTED`
   + `submittedAt` સેટ કરે, `/install/*` અને `/ops` revalidate કરે, `{ ok: true }` પાછું આપે.
4. સફળતા પર ક્લાયન્ટ route રિફ્રેશ કરે અથવા ભૂલ સંદેશ બતાવે.

**C) ઓપ્સ જોબ verify કરે:**
1. `/ops/jobs/:id` પર, status `SUBMITTED` હોય ત્યારે જ `OpsJobActions` બટન બતાવે.
2. "Verify & close" એ `verifyJob` કોલ કરે → `CLOSED` + `closedAt` સેટ કરે, ops routes revalidate કરે.

**D) ઓપ્સ rework request કરે:**
1. "Request rework" એક reason textarea બતાવે.
2. Confirm એ `requestRework(jobId, reason)` કોલ કરે → એક જ Prisma **transaction** માં status
   `REWORK` + `reworkReason` સેટ કરે **અને** નવી `Visit` row બનાવે (`"Nacharbeit: …"`).
3. તે વધારાની Visit જ જોબને બધા મેટ્રિક્સમાં રિપીટ વિઝિટ તરીકે ગણાવે છે.

---

## 6. ફીચર બ્રેકડાઉન

### ફીચર 1 — માર્ગદર્શિત જોબ-દીઠ ચેકલિસ્ટ (ઇન્સ્ટોલર)
- **શું:** દરેક જોબ પ્રકાર (SURVEY / INSTALL / COMMISSION) માટે જરૂરી ચેકની નિશ્ચિત યાદી:
  ફોટા, મીટર રીડિંગ્સ (અપેક્ષિત રેન્જ સાથે), અને boolean સાઇન-ઓફ.
- **કેવી રીતે:** ચેકલિસ્ટ ટેમ્પ્લેટ [prisma/seed.ts](prisma/seed.ts) (`TEMPLATES`) માં વ્યાખ્યાયિત
  અને જોબ-દીઠ `CheckItem` rows માં materialize થાય. ઇન્સ્ટોલર સ્ક્રીન
  [src/app/install/[id]/page.tsx](src/app/install/[id]/page.tsx) તેને `InstallerJob` ક્લાયન્ટ
  કમ્પોનન્ટ દ્વારા રેન્ડર કરે.
- **ફાઇલો:** `prisma/seed.ts`, `src/app/install/[id]/page.tsx`, `src/components/InstallerJob.tsx`,
  `src/lib/domain.ts`.

### ફીચર 2 — વેરિફિકેશન ગેટ (કોર ફીચર)
- **શું:** જ્યાં સુધી **બધા જરૂરી ચેક પાસ ન થાય** ત્યાં સુધી જોબ submit ન થઈ શકે. રીડિંગ્સ
  રેન્જ-વેલિડેટ થાય; ફોટા "લેવાયેલા" હોવા જોઈએ; booleans confirm થયેલા હોવા જોઈએ.
- **કેવી રીતે:** `domain.ts` માં `gateState(checks)` `canSubmit` ગણે. ક્લાયન્ટ તેને બટન લાઇવ
  લોક કરવા વાપરે; સર્વર તેને `submitJob` માં ફરી ચેક કરે જેથી બાયપાસ ન થઈ શકે.
- **ફાઇલો:** `src/lib/domain.ts` (`checkPasses`, `checkProblem`, `gateState`),
  `src/components/InstallerJob.tsx`, `src/app/actions.ts`.

### ફીચર 3 — ઓપરેશનલ KPIs
- **શું:** First-time-fix રેટ, રિપીટ-વિઝિટ સંખ્યા, અંદાજિત રીવર્ક ખર્ચ (€), અને 1,000 યુનિટ
  દીઠ અંદાજિત રીવર્ક ખર્ચ.
- **કેવી રીતે:** `domain.ts` માં `metrics(jobs)`. "finished" જોબ એટલે `VERIFIED` કે `CLOSED`;
  first-time-fix = ≤1 વિઝિટ વાળી finished જોબ; રીવર્ક ખર્ચ = (વધારાની વિઝિટ) × €280.
- **ફાઇલો:** `src/lib/domain.ts` (`metrics`), `src/app/ops/page.tsx`, `/` પર પણ બતાવાય.

### ફીચર 4 — Insight બેનર ("X તમારા રીવર્ક ખર્ચના N% ચલાવે છે")
- **શું:** એક જ, પૂર્વ-ગણાયેલ, કાર્યક્ષમ callout જે સૌથી ખરાબ સબકોન્ટ્રાક્ટરનું નામ આપે.
- **કેવી રીતે:** `topReworkDriver(jobs)` સબકોન્ટ્રાક્ટરોને રીવર્ક વિઝિટ પ્રમાણે રેન્ક કરી સૌથી
  ખરાબ + તેનો ખર્ચ-હિસ્સો પાછો આપે.
- **ફાઇલો:** `src/lib/domain.ts` (`topReworkDriver`), `src/app/ops/page.tsx`.

### ફીચર 5 — રીવર્ક-ખર્ચ ચાર્ટ (સબકોન્ટ્રાક્ટર-દીઠ)
- **શું:** સબકોન્ટ્રાક્ટર-દીઠ અંદાજિત રીવર્ક €નો હોરિઝોન્ટલ બાર ચાર્ટ, નબળા પ્રદર્શકો માટે
  લાલ બાર (first-time-fix < 60%).
- **કેવી રીતે:** શુદ્ધ inline **SVG** — કોઈ chart લાઇબ્રેરી નહીં, સર્વર-રેન્ડર.
- **ફાઇલો:** `src/components/ReworkChart.tsx`, `src/app/ops/page.tsx` માં `scorecards()` થી ભરાય.

### ફીચર 6 — સબકોન્ટ્રાક્ટર સ્કોરકાર્ડ ટેબલ
- **શું:** સબકોન્ટ્રાક્ટર-દીઠ rows: region, job count, first-time-fix %, રિપીટ વિઝિટ; નબળા rows
  rose રંગે હાઇલાઇટ.
- **કેવી રીતે:** `scorecards(jobs)` જોબને `subcontractorId` પ્રમાણે ગ્રૂપ કરી દરેક ગ્રૂપ પર
  `metrics` ચલાવે.
- **ફાઇલો:** `src/lib/domain.ts` (`scorecards`), `src/app/ops/page.tsx`.

### ફીચર 7 — જોબ ડ્રિલ-ડાઉન + review actions (ઓપ્સ)
- **શું:** pass/fail કારણો સાથેનું પૂર્ણ ચેકલિસ્ટ, વિઝિટ ઇતિહાસ (Erstanfahrt + Nacharbeiten),
  અને Verify/Rework actions.
- **કેવી રીતે:** [src/app/ops/jobs/[id]/page.tsx](src/app/ops/jobs/[id]/page.tsx) રેન્ડર કરે;
  `OpsJobActions` mutations કરે.
- **ફાઇલો:** `src/app/ops/jobs/[id]/page.tsx`, `src/components/OpsJobActions.tsx`, `src/app/actions.ts`.

### ફીચર 8 — રીવર્ક લૂપ (ખર્ચ જનરેટર)
- **શું:** submit થયેલ જોબ reject કરવાથી નવી વિઝિટ બને અને જોબ ઇન્સ્ટોલર માટે ફરી ખુલે.
- **કેવી રીતે:** `actions.ts` માં `requestRework` transaction; `REWORK` `EDITABLE_STATUSES` માં છે.
- **ફાઇલો:** `src/app/actions.ts`, `src/lib/domain.ts`.

### ફીચર 9 — પ્રેક્ષક પ્રમાણે દ્વિભાષી UX
- **શું:** ઇન્સ્ટોલર સ્ક્રીન જર્મન (ક્રૂ); ઓપ્સ સ્ક્રીન અંગ્રેજી (ખરીદનાર).
- **કેવી રીતે:** દરેક `CheckItem` `label` (EN) અને `labelDe` (DE) બંને સ્ટોર કરે; ઇન્સ્ટોલર UI
  `labelDe` વાપરે, ઓપ્સ UI `label` વાપરે. UI strings દરેક સપાટી પર hardcoded છે.
- **ફાઇલો:** `prisma/schema.prisma`, `prisma/seed.ts`, `InstallerJob.tsx` vs ops પેજ.

### ફીચર 10 — લેન્ડિંગ / પિચ પેજ
- **શું:** એ જ મેટ્રિક્સમાંથી લાઇવ KPI નંબર સાથે જાહેર સમસ્યા-રજૂઆત.
- **ફાઇલો:** `src/app/page.tsx`.

---

## 7. ડેટાબેઝ વિશ્લેષણ

Schema [prisma/schema.prisma](prisma/schema.prisma) માં છે. Provider **SQLite** છે
(`url = env("DATABASE_URL")`). બધા types Postgres-સુસંગત છે એટલે provider એક-લાઇન ફેરફાર સાથે
swap થઈ શકે (જુઓ `DEPLOY.md`).

### મોડેલ્સ / ટેબલ્સ

**Subcontractor** — એક ઇન્સ્ટોલેશન પાર્ટનર કંપની.
| ફીલ્ડ | પ્રકાર | નોંધ |
|---|---|---|
| id | String @id cuid | PK |
| name | String | દા.ત. "HeizProfi Montage UG" |
| region | String | દા.ત. "Berlin-Brandenburg" |
| contactName | String | |
| jobs | Job[] | one-to-many |

**Building** — જ્યાં કામ થાય તે ભૌતિક સાઇટ.
| ફીલ્ડ | પ્રકાર | નોંધ |
|---|---|---|
| id | String @id cuid | PK |
| street, city, postalCode | String | સરનામું |
| units | Int | બિલ્ડિંગમાં ફ્લેટ ("per 1,000 units" નો "units") |
| heatingType | String | દા.ત. "Gasheizung (Bestand)" |
| jobs | Job[] | one-to-many |

**Job** — બિલ્ડિંગ પર સબકોન્ટ્રાક્ટર દ્વારા એક ફિલ્ડ વિઝિટ જેટલું કામ. કેન્દ્રિય entity.
| ફીલ્ડ | પ્રકાર | નોંધ |
|---|---|---|
| id | String @id cuid | PK |
| jobNumber | String @unique | દા.ત. "PNZ-MA-1001" |
| type | String | SURVEY \| INSTALL \| COMMISSION |
| status | String @default("ASSIGNED") | સ્ટેટ મશીન |
| scheduledDate | DateTime | |
| installerName | String | વ્યક્તિગત ક્રૂ સભ્ય |
| buildingId / building | FK → Building | |
| subcontractorId / subcontractor | FK → Subcontractor | |
| checks | CheckItem[] | ચેકલિસ્ટ |
| visits | Visit[] | **count > 1 ⇒ રિપીટ વિઝિટ** |
| reworkReason | String? | rework શા માટે માગ્યું |
| createdAt, submittedAt?, closedAt? | DateTime | lifecycle timestamps |

**CheckItem** — જોબ પરની એક વેરિફિકેશન જરૂરિયાત. Job થી `onDelete: Cascade`.
| ફીલ્ડ | પ્રકાર | નોંધ |
|---|---|---|
| id | String @id cuid | PK |
| jobId / job | FK → Job (cascade delete) | |
| label / labelDe | String | EN (ops) / DE (ઇન્સ્ટોલર) |
| type | String | PHOTO \| READING \| BOOLEAN |
| required | Boolean @default(true) | માત્ર required આઇટમ ગેટ બ્લોક કરે |
| unit | String? | દા.ત. "bar", "°C" |
| expectedMin / expectedMax | Float? | READING માટે માન્ય રેન્જ |
| valueText | String? | રીડિંગ value અથવા "true"/"false" |
| photoData | String? | ડેમોમાં placeholder URL |
| done | Boolean @default(false) | ઇન્સ્ટોલરે done માર્ક કર્યું |
| order | Int @default(0) | ડિસ્પ્લે ક્રમ |

**Visit** — આ જોબ માટે બિલ્ડિંગ પર દરેક dispatch. Job થી `onDelete: Cascade`.
| ફીલ્ડ | પ્રકાર | નોંધ |
|---|---|---|
| id | String @id cuid | PK |
| jobId / job | FK → Job (cascade delete) | |
| date | DateTime @default(now()) | |
| reason | String | "Erstanfahrt" (પ્રથમ ટ્રિપ) \| "Nacharbeit: …" (rework ટ્રિપ) |

### સંબંધો (ER)

```
Subcontractor 1───* Job *───1 Building
                     │
                     ├───* CheckItem   (cascade delete)
                     └───* Visit       (cascade delete)
```

### ડેટા ફ્લો અને CRUD

- **Create:** માત્ર `prisma/seed.ts` Subcontractors, Buildings, Jobs, CheckItems અને પ્રારંભિક
  Visits બનાવે. રનટાઇમે `requestRework` નવી Visit **બનાવે** છે.
- **Read:** પેજ `include` સાથે વાંચે જેથી relations એક જ query માં આવે (દા.ત. ops પેજ
  `checks, visits, building, subcontractor` include કરે).
- **Update:** `updateCheck` (CheckItem + કદાચ Job status), `submitJob` / `verifyJob` /
  `requestRework` (Job status + timestamps).
- **Delete:** માત્ર seed ના clean-slate તબક્કામાં (dependency ક્રમમાં `deleteMany`).

જોબ કે સબકોન્ટ્રાક્ટર બનાવવા **કોઈ UI નથી** — કાર્યકારી ડેટા સંપૂર્ણપણે seed થયેલો છે.

---

## 8. API વિશ્લેષણ (સર્વર એક્શન્સ)

**કોઈ REST/GraphQL endpoints નથી.** આખું write API [src/app/actions.ts](src/app/actions.ts)
માં **ચાર Next.js Server Actions** છે (ફાઇલ `"use server"` થી શરૂ થાય). Reads સીધા Server
Component પેજમાં Prisma દ્વારા થાય.

| એક્શન | ઇનપુટ | ગાર્ડ | અસર | Revalidates | પાછું આપે |
|---|---|---|---|---|---|
| `updateCheck` | `checkId`, `patch{done?, valueText?, photoData?}` | check exists; job status ∈ EDITABLE | CheckItem update; ASSIGNED→IN_PROGRESS | `/install/:id`, `/install` | void (error પર throw) |
| `submitJob` | `jobId` | job exists; status ∈ EDITABLE; **gateState.canSubmit** | status→SUBMITTED, submittedAt સેટ | `/install/:id`, `/install`, `/ops` | `{ok:true}` કે `{ok:false,error}` |
| `verifyJob` | `jobId` | job exists; status === SUBMITTED | status→CLOSED, closedAt સેટ | `/ops/jobs/:id`, `/ops` | void |
| `requestRework` | `jobId`, `reason` | job exists; status === SUBMITTED | **transaction:** status→REWORK + reworkReason **અને** Visit બનાવે | `/ops/jobs/:id`, `/ops`, `/install` | void |

### Request → processing → response ફ્લો (ઉદાહરણ: submitJob)
1. **Request:** ક્લાયન્ટ એક્શન invoke કરે (POST પર RPC જે Next આપોઆપ wire કરે).
2. **Processing:** job + checks લોડ → editable status ચેક → `gateState` સર્વર-સાઇડ ફરી ગણે →
   blocked હોય તો error object પાછો; નહીંતર status અને timestamp update → `revalidatePath`.
3. **Response:** serializable result object; ક્લાયન્ટ `router.refresh()` કરે કે error બતાવે.

### Authentication અને validation લોજિક
- **Authentication / authorization: કંઈ નહીં.** કોઈ પણ મુલાકાતી કોઈ પણ એક્શન કોલ કરી શકે.
  ઇન્સ્ટોલર અને ઓપ્સ સપાટીઓ માત્ર URL થી અલગ પડે છે, identity કે role થી નહીં.
- **Validation:** માત્ર બિઝનેસ-નિયમ validation — existence checks, status-મશીન ગાર્ડ, અને ગેટ.
  `reason`/`valueText` પર કોઈ input schema validation (દા.ત. zod નહીં) નથી.

---

## 9. બિઝનેસ લોજિક

બધા કોર નિયમો [src/lib/domain.ts](src/lib/domain.ts) માં છે.

### નિયમ 1 — ચેક પાસ થાય (`checkPasses`)
- `done` હોવું જોઈએ. પછી type પ્રમાણે:
  - `BOOLEAN`: `valueText === "true"`.
  - `PHOTO`: `photoData` non-empty.
  - `READING`: `valueText` નંબરમાં parse થાય **અને** `[expectedMin, expectedMax]` માં હોય
    (દરેક bound હાજર હોય તો જ લાગુ).

### નિયમ 2 — ગેટ (`gateState`)
- માત્ર `required` checks ધ્યાનમાં. `blocking` = જે required checks પાસ ન થાય.
- `canSubmit = (blocking.length === 0) && (required.length > 0)`. (શૂન્ય required checks વાળી
  જોબ ક્યારેય submit ન થઈ શકે — ખાલી ચેકલિસ્ટ સામે ગાર્ડ.)

### નિયમ 3 — Finished અને first-time-fix (`metrics`)
- જોબ **finished** જો status ∈ `{VERIFIED, CLOSED}`.
- **First-time-fix** = `visits.length <= 1` વાળી finished જોબ.
- **firstTimeFixRate** = firstTimeFix / finishedJobs (કોઈ finished ન હોય તો 0).

### નિયમ 4 — રિપીટ વિઝિટ અને ખર્ચ
- `reworkVisits` = **બધી** જોબ પર `max(0, visits.length - 1)` નો સરવાળો — એટલે પ્રથમ વિઝિટ
  પછીની દરેક વિઝિટ, આખા dataset માં ગણાય (માત્ર finished જોબ નહીં).
- `estReworkCostEur = reworkVisits × 280` (`COST_PER_REVISIT_EUR = 280`).
- **Projection:** `reworkPerFinished = reworkVisits / finishedJobs`, પછી
  `reworkCostPer1000Units = round(reworkPerFinished × 1000 × 280)`. (§13 માં unit સૂક્ષ્મતા
  નોંધો — આ ખરેખર "per 1,000 finished jobs" છે, જે "per 1,000 units" તરીકે લેબલ થયેલ છે.)

### નિયમ 5 — સૌથી ખરાબ driver (`topReworkDriver`)
- scorecards બનાવો, રીવર્ક ખર્ચ ઉમેરો; શૂન્ય હોય તો null. નહીંતર સૌથી વધુ રીવર્ક વિઝિટ વાળો
  સબકોન્ટ્રાક્ટર પસંદ કરી તેનો ખર્ચ, કુલનો `costShare`, અને first-time-fix રેટ રિપોર્ટ કરો.

### નિયમ 6 — Scorecards (`scorecards`)
- જોબને `subcontractorId` પ્રમાણે ગ્રૂપ કરો, દરેક ગ્રૂપ પર `metrics` ચલાવો, finished count,
  first-time-fix rate, રીવર્ક વિઝિટ, અને કુલ જોબ બતાવો.

### Formatting helpers
- `fmtPct(x)` → `"73%"`; `fmtEur(x)` → જર્મન-locale યુરો, દશાંશ વગર (`"1.120 €"`).

### સ્ટેટ મશીન (`actions.ts` + `EDITABLE_STATUSES`)
```
ASSIGNED → IN_PROGRESS → SUBMITTED → (VERIFIED→implicit) / CLOSED
                              └────────────► REWORK ──► (ફરી editable)
EDITABLE_STATUSES = [ASSIGNED, IN_PROGRESS, REWORK]
```
(નોંધ: seed કેટલીક `VERIFIED` જોબ સીધી બનાવે; `SUBMITTED` થી એકમાત્ર રનટાઇમ રસ્તો
`verifyJob`→CLOSED કે `requestRework`→REWORK છે. `VERIFIED` મુખ્યત્વે seeded state તરીકે છે.)

---

## 10. ડિપેન્ડન્સીઝ

[package.json](package.json) માંથી:

### Runtime dependencies
- **next (16.2.7)** — ફ્રેમવર્ક. કાઢો તો કોઈ એપ નથી: કોઈ routing, rendering, server actions નહીં.
- **react (19.2.4) / react-dom (19.2.4)** — UI રનટાઇમ. Next માટે જરૂરી; કાઢો તો દરેક કમ્પોનન્ટ તૂટે.
- **@prisma/client (^6.19.3)** — જનરેટ થયેલ DB ક્લાયન્ટ જે દરેક query માટે import થાય. કાઢો
  તો બધો ડેટા એક્સેસ તૂટે.

### Dev dependencies
- **prisma (^6.19.3)** — CLI + generator + migration/seed engine. `db push`, ક્લાયન્ટ generate,
  અને seed ચલાવવા જરૂરી. તેના વગર DB બનાવી કે evolve ન કરી શકાય.
- **tsx (^4.22.4)** — `prisma/seed.ts` (TS) સીધું ચલાવે (`prisma.seed` config). કાઢો તો
  `db:seed` નિષ્ફળ જાય.
- **typescript (^5), @types/node, @types/react, @types/react-dom** — typing. કાઢો તો
  type-checking અને build નું type સ્ટેપ તૂટે.
- **tailwindcss (^4) + @tailwindcss/postcss (^4)** — સ્ટાઇલિંગ pipeline. કાઢો તો UI ની બધી
  સ્ટાઇલિંગ જાય (raw unstyled HTML).
- **eslint (^9) + eslint-config-next (16.2.7)** — માત્ર લિન્ટિંગ; કાઢો તો રનટાઇમ ન તૂટે પણ
  lint સલામતી જાય.

**કાઢો તો શું તૂટે (સારાંશ):** `next/react/react-dom/@prisma/client` → એપ બિલકુલ ન ચાલે.
`prisma/tsx` → ડેટાબેઝ બનાવી/seed ન કરી શકાય. `tailwind*` → કોઈ સ્ટાઇલ નહીં.
`typescript/@types` → build type errors. `eslint*` → લિન્ટિંગ નહીં (રનટાઇમે સલામત).

---

## 11. સિક્યુરિટી

> ⚠️ આ એક **ડેમો** છે. સિક્યુરિટી ઇરાદાપૂર્વક ન્યૂનતમ છે. કોઈ પણ વાસ્તવિક deployment પહેલા
> નીચેનાને સંબોધવા જરૂરી audit તરીકે ગણો.

### વર્તમાન સ્થિતિ
- **Authentication: કંઈ નહીં.** કોઈ login, sessions કે users ટેબલ નહીં.
- **Authorization: કંઈ નહીં.** URL સુધી પહોંચનાર કોઈ પણ ઇન્સ્ટોલર અને ઓપ્સ બંને તરીકે કામ કરી
  શકે — jobs submit, verify, અને rework request. `DEPLOY.md` આ સ્પષ્ટ સ્વીકારે છે: "the demo
  lets anyone with the link click Verify/Rework/submit. That's fine for a sales demo."
- **Input validation:** માત્ર બિઝનેસ નિયમો (status ગાર્ડ, ગેટ). Free-text `reason` અને
  `valueText` sanitization કે schema validation વગર સ્ટોર થાય. React render વખતે escape કરે,
  એટલે in-app stored-XSS જોખમ ઓછું, પણ length/format ગાર્ડ નથી.
- **ગેટની સર્વર-સાઇડ enforcement:** ✅ સારું — `submitJob` `gateState` ફરી ચેક કરે, એટલે
  છેડછાડ થયેલી ક્લાયન્ટ અધૂરી જોબ submit ન કરી શકે.
- **ડેટાબેઝ:** SQLite ફાઇલ `prisma/dev.db`. Prisma queries parameterize કરે, એટલે **SQL
  injection ચિંતા નથી**.
- **Secrets:** માત્ર `.env` માં `DATABASE_URL`, જે git-ignored છે (`.env*`).

### પ્રોડક્શન માટે સંભવિત નબળાઈઓ / જોખમો ઠીક કરવા
1. **કોઈ auth/roles નથી** — #1 સમસ્યા. ઇન્સ્ટોલર માત્ર પોતાની જોબ જુએ/કરે; ઓપ્સ એક્શન્સ
   (verify/rework) ઓપ્સ યુઝર્સ સુધી મર્યાદિત હોવા જોઈએ.
2. **Next defaults ઉપરાંત કોઈ rate limiting / CSRF hardening નથી** — server actions POST RPCs
   છે; auth ઉમેરો + mutations પર rate limits વિચારો.
3. **કોણે કાર્ય કર્યું તેનો કોઈ audit trail નથી** — `verifyJob`/`requestRework` actor ન નોંધે.
4. **કોઈ input validation લાઇબ્રેરી નથી** — boundary પર action inputs (reason length, numeric
   readings, allowed status transitions) validate કરવા `zod` ઉમેરો.
5. **ફોટો કેપ્ચર નકલી છે** (`cam://…` / `seed://…`) — વાસ્તવિક વર્ઝનને authenticated,
   access-controlled blob storage અને content validation જોઈએ.
6. **બધે `force-dynamic`** — ડેમો માટે ઠીક, પણ દરેક request DB ને hit કરે; auth ન હોવા સાથે
   તે સહેલાઈથી DoS-able છે.

---

## 12. એન્વાયર્નમેન્ટ કોન્ફિગરેશન

### એન્વાયર્નમેન્ટ વેરિએબલ્સ
- **`DATABASE_URL`** — એકમાત્ર વેરિએબલ. લોકલમાં તે `file:./dev.db` (SQLite, `.env` માં).
  હોસ્ટિંગ માટે Vercel માં તેને Postgres connection string (Neon) પર સેટ કરો.

### લોકલ સેટઅપ (README માંથી)
```bash
npm install            # "postinstall": prisma generate પણ ચલાવે
npx prisma db push     # schema.prisma માંથી SQLite DB બનાવે
npm run db:seed        # સિન્થેટિક જર્મન ડેમો ડેટા લોડ કરે (tsx prisma/seed.ts)
npm run dev            # http://localhost:3000
```
ગમે ત્યારે reset: `npm run db:reset` (`prisma db push --force-reset && prisma db seed`).

### સ્ક્રિપ્ટ્સ (package.json)
- `dev` → `next dev`
- `build` → `prisma generate && next build`
- `start` → `next start`
- `postinstall` → `prisma generate` (જેથી install પછી / Vercel પર ક્લાયન્ટ હાજર રહે)
- `lint` → `eslint`
- `db:reset` → wipe + reseed
- `db:seed` → માત્ર seed

### Deployment (DEPLOY.md માંથી) — Vercel + Neon Postgres, ~15 મિનિટ
1. Neon Postgres project બનાવો; pooled connection string કૉપી કરો.
2. `schema.prisma` માં `provider = "sqlite"` → `provider = "postgresql"` બદલો (એકમાત્ર કોડ
   ફેરફાર; Prisma env var દ્વારા provider switch ન કરી શકે).
3. તમારા મશીનથી: `export DATABASE_URL=…` પછી `npx prisma db push` અને `npm run db:seed`.
4. `vercel`, `DATABASE_URL` env var ઉમેરો, `vercel --prod`. Build command:
   `prisma generate && next build` (`postinstall` Vercel પર generate ની ખાતરી આપે).
5. `/`, `/ops`, `/install` smoke-test કરો.

**Gotchas (DEPLOY.md માંથી):** populated DB સામે seed ફરી ચલાવવાથી rows duplicate થાય
(`db:reset` વાપરો); ફોટા simulated છે એટલે blob storage જરૂરી નથી; link વાળો કોઈ પણ ડેટા
બદલી શકે (demos વચ્ચે re-seed કરી pristine રાખો); Neon free + Vercel Hobby = €0.

---

## 13. કોડ ક્વોલિટી રિવ્યૂ

### મજબૂતીઓ
- **ચિંતાઓનું સ્વચ્છ વિભાજન.** Prisma/React થી અલગ શુદ્ધ ડોમેન લોજિક અનુકરણીય છે અને ગેટને
  testable અને reusable બનાવે છે.
- **સર્વર-અધિકૃત ગેટ.** ક્લાયન્ટ `submitJob` ની ફરી-ચેક બાયપાસ ન કરી શકે.
- **બિનજરૂરી ડિપેન્ડન્સી નથી.** ચાર્ટ હાથથી બનાવેલ SVG છે; કોઈ chart લાઇબ્રેરી, state
  manager નહીં — scope માટે યોગ્ય.
- **સારી comments** જે *શા માટે* સમજાવે (દા.ત. singleton Prisma client, ગેટનો ઇરાદો).
- **Consistent styling idiom** Tailwind utilities સાથે; દ્વિભાષી labels schema માં model થયેલ.

### કોડ smells / ટેક્નિકલ ડેબ્ટ
1. **બધે `as unknown as JobLike[]` / `as unknown as CheckLike[]` casts.** Prisma row types અને
   ડોમેન `*Like` types અલગ રાખવાથી દરેક પેજ અને action માં double cast થાય છે. *ઠીક:* `*Like`
   types ને Prisma types માંથી derive કરો, અથવા ડોમેન signatures માં સીધા Prisma types વાપરો.
2. **Magic number `280` duplicate.** `COST_PER_REVISIT_EUR = 280` `domain.ts` અને
   `ReworkChart.tsx` બંનેમાં વ્યાખ્યાયિત. *ઠીક:* `domain.ts` માંથી એક વાર export કરી import કરો.
3. **Metric label vs. ગણિત mismatch.** `reworkCostPer1000Units` **finished job** દીઠ ગણાય
   (`reworkVisits / finishedJobs × 1000`) પણ "per 1,000 **units**" તરીકે લેબલ. Units (ફ્લેટ)
   અને jobs અલગ છે. *ઠીક:* કાં તો summed `building.units` સામે ગણો કે "per 1,000 jobs" નામ આપો.
4. **`reworkVisits` બધી જોબ ગણે પણ `firstTimeFix` માત્ર finished જોબ.** સહેજ asymmetry જે
   દર્શાવેલા નંબર ગૂંચવી શકે (ખુલ્લી REWORK જોબ ખર્ચ ઉમેરે પણ finished denominator માં નહીં).
   એક population નક્કી કરી document કરો.
5. **કોઈ tests નથી.** શુદ્ધ ડોમેન લેયર unit tests માગે છે.
6. **કોઈ job/subcontractor creation UI નથી** — સંપૂર્ણ seed-driven (ડેમો માટે ઠીક, પ્રોડક્ટ માટે gap).
7. **Duplicate "editable status" literals.** `["ASSIGNED","IN_PROGRESS","REWORK"]`
   `install/page.tsx` માં inline છે જ્યારે `EDITABLE_STATUSES` `domain.ts` માં છે. *ઠીક:*
   constant import કરો.
8. **`next.config.ts` ખાલી છે** અને `public/` માં હજુ create-next-app ના default SVGs છે — નાનું cleanup.

### Best-practice સૂચનો
- action boundary પર `zod` validation ઉમેરો.
- `domain.ts` માટે unit tests (Vitest) અને actions માટે integration test ઉમેરો.
- schema usage અને domain વચ્ચે typed status enum (string-union type) introduce કરો.
- બધા tunable બિઝનેસ constants (cost per revisit, 60% weak threshold) એક config માં centralize કરો.

---

## 14. પરફોર્મન્સ વિશ્લેષણ

### વર્તમાન વર્તન
- દરેક પેજ `force-dynamic` છે, એટલે **દરેક request તાજો DB query ચલાવે**. લોકલમાં SQLite અને
  નાના dataset સાથે આ તરત છે; scale પર તે બધો caching ફાયદો કાઢી નાખે.
- Reads relations કાર્યક્ષમ joined queries માં લાવવા Prisma `include` વાપરે (પેજ કોડમાં કોઈ
  N+1 નથી — relations parent સાથે પાછા આવે).
- મેટ્રિક્સ આખી job list પર **એપ મેમરીમાં** ગણાય (`metrics`, `scorecards`, `topReworkDriver`).
  ડેમોની ~17 જોબ માટે આ trivial છે; તે કોલ દીઠ O(jobs) છે પણ `scorecards` દરેક સબકોન્ટ્રાક્ટર
  દીઠ `metrics` કોલ કરે અને `topReworkDriver` ફરી `scorecards` કોલ કરે — દરેક request દીઠ
  કેટલીક redundant recomputation.

### Scale પર bottlenecks (કાલ્પનિક પ્રોડક્શન)
1. **કોઈ caching + force-dynamic** → દરેક dashboard load બધું DB માંથી ફરી ગણે.
2. **મેટ્રિક્સ માટે full-table scans** → pagination વગર `findMany()` *બધી* જોબ + relations
   મેમરીમાં લાવી aggregates ગણે. હજારો જોબ સાથે આ મુખ્ય bottleneck.
3. **Repeated metric computation** → `metrics` `scorecards` અંદર અને ફરી `topReworkDriver`
   દ્વારા એ જ render પર ગણાય.

### Optimization તકો
- **Aggregates SQL માં push કરો** (Prisma `groupBy`/`count`, કે raw SQL) બધી rows લોડ કરવાને
  બદલે — first-time-fix અને rework counts ડેટાબેઝમાં ગણો.
- **"All jobs" ટેબલ paginate કરો** અને એક પેજ જ લોડ કરો.
- **Dashboard cache કરો** Next ની incremental caching / `revalidateTag` સાથે `force-dynamic`
  ને બદલે, mutations પર invalidate (actions પહેલેથી `revalidatePath` કોલ કરે છે).
- સહિયારા `metrics`/`scorecards` result ને request દીઠ એક વાર **memoize** કરી નીચે પાસ કરો.
- aggregate queries માટે `Job.status`, `Job.subcontractorId`, `Visit.jobId` પર DB indexes ઉમેરો.

---

## 15. લર્નિંગ ગાઇડ

### a) પહેલા અભ્યાસ કરવાની ફાઇલો (કરોડરજ્જુ)
1. [prisma/schema.prisma](prisma/schema.prisma) — ડેટા આકાર અને status flow comment શીખો.
2. [src/lib/domain.ts](src/lib/domain.ts) — ગેટ + metrics; આ આખું મગજ છે.
3. [src/app/actions.ts](src/app/actions.ts) — state કેવી રીતે બદલાય અને ગેટ કેવી રીતે લાગુ થાય.

### b) પછી અભ્યાસ કરવાની ફાઇલો (કેવી રીતે દેખાય)
4. [src/components/InstallerJob.tsx](src/components/InstallerJob.tsx) — લાઇવ ક્લાયન્ટ ગેટ UX.
5. [src/app/ops/page.tsx](src/app/ops/page.tsx) — metrics ને dashboard માં ફેરવવું.
6. [src/app/ops/jobs/[id]/page.tsx](src/app/ops/jobs/[id]/page.tsx) + [OpsJobActions.tsx](src/components/OpsJobActions.tsx) — review loop.
7. [prisma/seed.ts](prisma/seed.ts) — ડેમો narrative સમજો (સારો vs. ખરાબ સબકોન્ટ્રાક્ટર).
8. [src/app/install/page.tsx](src/app/install/page.tsx), [src/app/page.tsx](src/app/page.tsx), [layout.tsx](src/app/layout.tsx), [ReworkChart.tsx](src/components/ReworkChart.tsx).

### c) જે concepts શીખવા જરૂરી છે
- **Next.js App Router**: Server vs. Client Components, `"use server"` server actions,
  `revalidatePath`, `dynamic = "force-dynamic"`, async params (`params: Promise<...>`).
- **React 19**: `useTransition`, `useState`, `router.refresh()`, optimistic-feeling local state.
- **Prisma**: schema modeling, relations, `include`, `findMany/findUnique/update`, transactions,
  dev singleton pattern, SQLite↔Postgres.
- **TypeScript**: સહિયારા ડોમેન types, type-only imports, `as unknown as` casts નો ખર્ચ.
- **Tailwind v4**: `@import "tailwindcss"` + PostCSS plugin મોડેલ.
- **ડોમેન વિચાર**: first-time-fix, રિપીટ વિઝિટ, વેરિફિકેશન-ગેટ પેટર્ન.

### d) ભલામણ કરેલ શીખવાનો ક્રમ
1. *શા માટે* સમજવા README વાંચો. 2. Schema → domain → actions (કોર ત્રિકોણ).
3. લોકલમાં ચલાવો અને README નો demo path ક્લિક કરો. 4. નેટવર્ક/DB જોતા જોતા બે ક્લાયન્ટ
કમ્પોનન્ટ વાંચો. 5. ops પેજ વાંચો અને એક metric ને end-to-end trace કરો. 6. સ્ટોરી કેવી રીતે
બને તે જોવા seed વાંચો. 7. પછી નાનો ફેરફાર (ચેક type કે KPI ઉમેરો) અજમાવો જેથી સમજ પાક્કી થાય.

---

## 16. વિઝ્યુઅલ ડાયાગ્રામ્સ

### આર્કિટેક્ચર (ઉચ્ચ સ્તર)
```mermaid
flowchart TB
  subgraph Browser
    LP["/ landing (page.tsx)"]
    INST["/install list + /install/:id"]
    OPS["/ops dashboard + /ops/jobs/:id"]
    IJ["InstallerJob (client)"]
    OJA["OpsJobActions (client)"]
  end
  subgraph Server["Next.js server"]
    ACT["actions.ts (server actions)"]
    DOM["lib/domain.ts (pure gate + metrics)"]
    DB["lib/db.ts (Prisma singleton)"]
  end
  SQLITE[("SQLite prisma/dev.db")]

  LP --> DOM
  OPS --> DOM
  INST --> DOM
  IJ -->|updateCheck / submitJob| ACT
  OJA -->|verifyJob / requestRework| ACT
  ACT --> DOM
  ACT --> DB
  LP --> DB
  OPS --> DB
  INST --> DB
  DB --> SQLITE
```

### ડેટા ફ્લો — ઇન્સ્ટોલર જોબ submit કરે
```mermaid
sequenceDiagram
  participant U as Installer (browser)
  participant C as InstallerJob (client)
  participant A as submitJob (server action)
  participant G as domain.gateState
  participant DB as Prisma/SQLite
  U->>C: checks ભરો (reading/photo/bool)
  C->>C: gateState(checks) live → બટન enable
  U->>C: "Abschließen & abschicken" ક્લિક
  C->>A: submitJob(jobId)
  A->>DB: job + checks લોડ
  A->>G: gateState(checks) [server-authoritative]
  alt ગેટ સંતોષ નથી
    A-->>C: { ok:false, error }
    C-->>U: error બતાવો
  else ગેટ સંતોષ
    A->>DB: status=SUBMITTED, submittedAt=now
    A->>A: revalidatePath(/install*, /ops)
    A-->>C: { ok:true }
    C->>U: router.refresh()
  end
```

### જોબ સ્ટેટ મશીન
```mermaid
stateDiagram-v2
  [*] --> ASSIGNED
  ASSIGNED --> IN_PROGRESS: પ્રથમ updateCheck
  IN_PROGRESS --> SUBMITTED: submitJob (ગેટ પાસ)
  SUBMITTED --> CLOSED: verifyJob
  SUBMITTED --> REWORK: requestRework (+ નવી Visit)
  REWORK --> IN_PROGRESS: ફરી checks એડિટ
  REWORK --> SUBMITTED: ફરી submit
  VERIFIED --> [*]
  CLOSED --> [*]
```

### ફીચર ઇન્ટરેક્શન
```mermaid
flowchart LR
  SEED[seed.ts templates] --> CHECKS[CheckItem rows]
  CHECKS --> GATE[gateState]
  GATE --> SUBMIT[submitJob]
  SUBMIT --> REVIEW[ops review]
  REVIEW -->|verify| CLOSED
  REVIEW -->|rework| VISIT[નવી Visit]
  VISIT --> METRICS[metrics/scorecards]
  METRICS --> KPI[KPIs + Insight banner + chart]
```

### ER ડાયાગ્રામ
```mermaid
erDiagram
  Subcontractor ||--o{ Job : has
  Building ||--o{ Job : hosts
  Job ||--o{ CheckItem : requires
  Job ||--o{ Visit : logs
```

---

## 17. ડીપ એક્સપ્લેનેશન મોડ (ફાઇલ-બાય-ફાઇલ)

### src/lib/domain.ts ★★★
- **હેતુ:** આખું બિઝનેસ મગજ — ગેટ અને બધા metrics, શુદ્ધ અને dependency-free.
- **મુખ્ય exports:**
  - Types: `CheckLike`, `VisitLike`, `JobLike` (લોજિકને જોઈતા ન્યૂનતમ આકાર).
  - Lookups: `STATUS_LABEL`, `STATUS_TONE`, `TYPE_LABEL`, `EDITABLE_STATUSES`.
  - `checkPasses(c)` → boolean: એક ચેક પોતાની જરૂરિયાત સંતોષે કે કેમ.
  - `checkProblem(c)` → string|null: ચેક નિષ્ફળ થવાનું માનવ-વાંચ્ય કારણ.
  - `gateState(checks)` → `{requiredTotal, requiredPassing, blocking, canSubmit}`.
  - `metrics(jobs)` → બધા KPIs.
  - `topReworkDriver(jobs)` → સૌથી ખરાબ સબકોન્ટ્રાક્ટર + ખર્ચ હિસ્સો, કે null.
  - `scorecards(jobs)` → સબકોન્ટ્રાક્ટર-દીઠ metrics.
  - `fmtPct`, `fmtEur` formatters.
- **Inputs/outputs:** `*Like` objects ની સાદી arrays → સાદા numbers/objects. કોઈ I/O નહીં.
- **Dependencies:** કોઈ નહીં. **Execution:** પેજ (read path) અને `submitJob` (write path) થી કોલ.

### prisma/schema.prisma ★★
- **હેતુ:** DB tables, relations, status flow (comments માં), cascade deletes વ્યાખ્યાયિત કરે.
- **મુખ્ય models:** Subcontractor, Building, Job, CheckItem, Visit (જુઓ §7).
- **Execution:** `prisma generate` (`@prisma/client` બનાવે) અને `prisma db push` દ્વારા વપરાય.

### prisma/seed.ts ★★
- **હેતુ:** આખો ડેમો dataset અને તેની narrative બનાવે.
- **મુખ્ય ભાગો:** `TEMPLATES` (જોબ type દીઠ ચેકલિસ્ટ); `checksFor(type, fill, badReading)`
  CheckItems materialize કરે અને ઇરાદાપૂર્વક out-of-range reading બનાવી શકે; `job(opts)` helper
  Job + checks + visits બનાવે. સબકોન્ટ્રાક્ટર 1 (HeizProfi) ઇરાદાપૂર્વક "problem performer"
  છે જેમાં ઘણી Nacharbeit visits; subs 0 અને 3 મજબૂત છે.
- **Inputs/outputs:** DB માં લખે; counts print કરે.
- **Execution:** `db:seed`/`db:reset` દ્વારા `tsx prisma/seed.ts`.

### src/lib/db.ts ★
- **હેતુ:** એક સહિયારો `PrismaClient`, production બહાર `globalThis` પર cache જેથી dev hot-reload
  ઘણા connections ન ખોલે.
- **Output:** બધે વપરાતો `prisma` export. **Dependency:** `@prisma/client`.

### src/app/actions.ts ★★
- **હેતુ:** એકમાત્ર write API — `updateCheck`, `submitJob`, `verifyJob`, `requestRework`.
- **મુખ્ય flows:** જુઓ §8. `requestRework` `prisma.$transaction` વાપરી atomically status બદલે
  અને Visit ઉમેરે. દરેક action cached routes refresh કરવા `revalidatePath` કોલ કરે.
- **Inputs/outputs:** ids + patches → DB mutations; `submitJob` ok/error object પાછું આપે.
- **Dependencies:** `prisma`, `domain` (`gateState`, `EDITABLE_STATUSES`), `revalidatePath`.

### src/app/layout.tsx ★
- **હેતુ:** રૂટ HTML shell, ગ્લોબલ CSS import, header nav (logo + /ops + /install), footer,
  page metadata. બધા પેજને wrap કરે.

### src/app/page.tsx ★
- **હેતુ:** લેન્ડિંગ/પિચ. બધી જોબ વાંચે, `metrics` ચલાવે, લાઇવ KPI cards અને "per 1,000 installs"
  scaling statement બતાવે. `Stat`/`Step` લોકલ presentational components છે.

### src/app/install/page.tsx ★
- **હેતુ:** ઇન્સ્ટોલર જોબ યાદી (જર્મન). જોબને "Offen" (editable) અને "Abgeschlossen/in Prüfung"
  માં વિભાજે, `gateState` દ્વારા જોબ-દીઠ `requiredPassing/requiredTotal` count બતાવે. દરેક જોબ
  સાથે link.

### src/app/install/[id]/page.tsx ★
- **હેતુ:** સિંગલ જોબ. job + checks (ordered) લોડ કરે, header + rework banner બતાવે; status
  editable ન હોય તો locked message; નહીંતર `InstallerJob` રેન્ડર કરે.
- **નોંધ:** Next 16 async `params: Promise<{id}>` વાપરે (તમારે `await params` કરવું પડે).

### src/components/InstallerJob.tsx ★★ (client)
- **હેતુ:** ઇન્ટરેક્ટિવ ચેકલિસ્ટ + locked submit. તરત feedback માટે લોકલ state checks ને mirror
  કરે; `gateState(checks)` progress bar અને submit બટનની disabled state ચલાવે.
  `onReading/onToggle/onPhoto` લોકલ update પછી `useTransition` અંદર `updateCheck` દ્વારા
  `persist` કરે. `onSubmit` `submitJob` કોલ કરી result સંભાળે.
- **Inputs:** `jobId`, `initialChecks`, `locked`. **Outputs:** persisted check updates + submit.

### src/app/ops/page.tsx ★★
- **હેતુ:** ડેશબોર્ડ. બધી relations સાથે જોબ વાંચે; `metrics`, `scorecards`, `topReworkDriver`
  ગણે; Insight banner, 4 KPI cards, `ReworkChart`, scorecards ટેબલ (worst-first sorted, નબળા
  rows હાઇલાઇટ), અને all-jobs ટેબલ (visits>1 લાલ) રેન્ડર કરે.

### src/app/ops/jobs/[id]/page.tsx ★
- **હેતુ:** જોબ ડ્રિલ-ડાઉન. `checkPasses`/`checkProblem` badges સાથે પૂર્ણ ચેકલિસ્ટ, visits>1
  હોય તો repeat-visit ચેતવણી, વિઝિટ ઇતિહાસ timeline, અને `OpsJobActions` બતાવે.

### src/components/OpsJobActions.tsx ★ (client)
- **હેતુ:** review controls, માત્ર status SUBMITTED હોય ત્યારે. "Verify & close" → `verifyJob`.
  "Request rework" reason box બતાવે → `requestRework`. `useTransition` + `router.refresh` વાપરે.

### src/components/ReworkChart.tsx ★
- **હેતુ:** સબકોન્ટ્રાક્ટર-દીઠ રીવર્ક €નો શુદ્ધ-SVG હોરિઝોન્ટલ બાર ચાર્ટ; નબળા પ્રદર્શકો માટે
  લાલ બાર; સર્વર-રેન્ડર, કોઈ chart dependency નહીં.

### src/components/StatusBadge.tsx
- **હેતુ:** `STATUS_LABEL`/`STATUS_TONE` વાપરી રંગીન સ્ટેટસ pill.

### Config ફાઇલો
- `tsconfig.json` (path alias `@/* → src/*`, strict), `eslint.config.mjs`, `postcss.config.mjs`
  (Tailwind v4), `next.config.ts` (ખાલી), `.env` (`DATABASE_URL`).

---

## 18. ડેવલપર ઇન્ટરવ્યૂ મોડ (50 પ્રશ્નોત્તર)

1. **FirstFix શું છે?** હીટ-પંપ ઇન્સ્ટોલમાં કોન્ટ્રાક્ટર ક્વોલિટી મેનેજમેન્ટ માટેનો ડેમો SaaS —
   રિપીટ સાઇટ વિઝિટ બંધ કરવા વેરિફિકેશન ગેટ + ops analytics.
2. **એક-લાઇન value prop શું?** ઇન્સ્ટોલર સાઇટ પર દરેક જરૂરી ચેક પાસ ન થાય ત્યાં સુધી જોબને
   "done" ન કરી શકે, એટલે ટાળી શકાય તેવી બીજી વિઝિટ ક્યારેય શેડ્યૂલ ન થાય.
3. **કયો જર્મન શબ્દ કેન્દ્રિય છે?** *Mehrfachanfahrt* (રિપીટ વિઝિટ) / *Nacharbeiten* (rework).
4. **ડેમો કોના માટે છે?** જર્મન ઇન્સ્ટોલર્સ (PAUL Tech AG વગેરે) ના ops/field-service લીડર્સ.
5. **કયું ફ્રેમવર્ક?** Next.js 16 App Router with React 19.
6. **બિઝનેસ લોજિક ક્યાં?** `src/lib/domain.ts`, શુદ્ધ ફંક્શન્સ તરીકે.
7. **ડોમેન લોજિક શુદ્ધ કેમ રાખ્યું?** જેથી એ જ ગેટ ક્લાયન્ટ પર લાઇવ અને સર્વર પર અધિકૃત રીતે ચાલે.
8. **Write API શું?** `src/app/actions.ts` માં ચાર server actions. કોઈ REST/GraphQL નહીં.
9. **કયો ડેટાબેઝ?** લોકલમાં Prisma દ્વારા SQLite; હોસ્ટિંગ માટે Postgres swap.
10. **Postgres માં કેવી રીતે swap?** `schema.prisma` માં એક લાઇન (`provider`), `DEPLOY.md` પ્રમાણે.
11. **જોબ statuses શું?** ASSIGNED, IN_PROGRESS, SUBMITTED, VERIFIED, REWORK, CLOSED.
12. **કયા statuses editable?** `EDITABLE_STATUSES = [ASSIGNED, IN_PROGRESS, REWORK]`.
13. **જોબ IN_PROGRESS કેવી રીતે બને?** પ્રથમ `updateCheck` ASSIGNED→IN_PROGRESS કરે.
14. **જોબ રિપીટ વિઝિટ કેમ ગણાય?** `visits.length > 1`.
15. **રીવર્ક ખર્ચ કેવી રીતે ગણાય?** `reworkVisits × €280` (`COST_PER_REVISIT_EUR`).
16. **First-time-fix શું?** finished જોબ (VERIFIED/CLOSED) ≤1 વિઝિટ સાથે ÷ finished જોબ.
17. **`gateState` શું પાછું આપે?** requiredTotal, requiredPassing, blocking[], canSubmit.
18. **ચેક optional હોઈ શકે?** હા (`required=false`); માત્ર required checks ગેટ બ્લોક કરે.
19. **READING કેવી રીતે validate થાય?** Numeric અને `[expectedMin, expectedMax]` માં.
20. **PHOTO કેવી રીતે validate થાય?** `photoData` non-empty (ડેમોમાં નકલી `cam://`/`seed://` URL).
21. **Submit ગેટ સર્વર-સાઇડ કેવી રીતે લાગુ?** `submitJob` `gateState` ફરી ચલાવે; blocked → error object.
22. **ક્લાયન્ટ અને સર્વર બંને ગેટ કેમ?** UX (લાઇવ feedback) + integrity (બાયપાસ ન થાય).
23. **`requestRework` atomically શું કરે?** REWORK + reason સેટ કરે અને Visit બનાવે, transaction માં.
24. **ત્યાં transaction કેમ?** જેથી status ફેરફાર અને નવી visit હંમેશા સાથે થાય.
25. **Mutation પછી cache શું invalidate કરે?** દરેક action માં `revalidatePath(...)`.
26. **પેજ પર `dynamic = "force-dynamic"` કેમ?** હંમેશા તાજો DB ડેટા વાંચવા (demo freshness).
27. **Relations કેવી રીતે લોડ થાય?** Prisma `include` (એક જ joined query, N+1 નહીં).
28. **ચેકલિસ્ટ ટેમ્પ્લેટ ક્યાં?** `prisma/seed.ts` માં `TEMPLATES`.
29. **ત્રણ જોબ types કયા?** SURVEY, INSTALL, COMMISSION.
30. **Range ચેકનું ઉદાહરણ?** Commissioning system pressure 1.0–2.0 bar હોવું જોઈએ.
31. **દ્વિભાષી UX કેવી રીતે?** CheckItem `label` (EN) + `labelDe` (DE) સ્ટોર કરે; ઇન્સ્ટોલર DE, ops EN.
32. **ચાર્ટ શું રેન્ડર કરે?** `ReworkChart.tsx` — શુદ્ધ inline SVG, કોઈ લાઇબ્રેરી નહીં.
33. **Insight banner શું?** `topReworkDriver` સૌથી ખરાબ સબકોન્ટ્રાક્ટર + ખર્ચ હિસ્સો નામ આપે.
34. **Scorecards કેવી રીતે બને?** જોબ સબકોન્ટ્રાક્ટર પ્રમાણે ગ્રૂપ, દરેક ગ્રૂપ પર `metrics`.
35. **"per 1,000 units" નંબર શું?** `reworkPerFinished × 1000 × €280` (scaling projection).
36. **Auth છે?** ના — link વાળો કોઈ પણ બધું કરી શકે (DEPLOY.md માં documented).
37. **SQL injection જોખમ?** ના — Prisma queries parameterize કરે.
38. **XSS જોખમ?** ઓછું — React escape કરે; પણ કોઈ input sanitization/validation લાઇબ્રેરી નહીં.
39. **Dev માં Prisma client કેવી રીતે reuse?** `globalThis` પર singleton cache (`src/lib/db.ts`).
40. **Seed શું ચલાવે?** `prisma.seed` config દ્વારા `tsx prisma/seed.ts`.
41. **DB કેવી રીતે reset?** `npm run db:reset` (force-reset push + seed).
42. **`public/` માં શું?** Default create-next-app SVGs (વણવપરાયેલ branding).
43. **Path alias શું?** `@/*` → `src/*` (tsconfig).
44. **કયું Tailwind version?** v4, `@import "tailwindcss"` + `@tailwindcss/postcss` દ્વારા.
45. **AGENTS.md Next.js વિશે કેમ ચેતવે?** આ Next version માં જૂના docs કરતાં breaking changes છે.
46. **સૌથી મોટું code smell?** Prisma અને `*Like` types વચ્ચે વ્યાપક `as unknown as` casts.
47. **Duplicate constant?** `280` `domain.ts` અને `ReworkChart.tsx` બંનેમાં.
48. **Tests છે?** કોઈ નહીં — શુદ્ધ ડોમેન લેયર unit-test થવો જોઈએ.
49. **મુખ્ય scaling bottleneck?** `force-dynamic` + બધી જોબ લોડ કરી મેમરીમાં metrics ગણવી.
50. **પ્રથમ પ્રોડક્શન must-do?** Authentication અને role-based authorization ઉમેરવી.

---

## 19. પ્રોજેક્ટ સારાંશ

### 30 સેકન્ડ
FirstFix એ હીટ-પંપ ઇન્સ્ટોલેશન ક્વોલિટી ટૂલ છે: ઇન્સ્ટોલર જ્યાં સુધી દરેક જરૂરી ફોટો, રીડિંગ
અને સાઇન-ઓફ સાઇટ પર વેરિફિકેશન ગેટ પાસ ન કરે ત્યાં સુધી જોબ બંધ ન કરી શકે, એટલે મોંઘી "બીજી
વિઝિટ" ક્યારેય ન થાય. ઓપ્સને first-time-fix રેટ, રીવર્ક ખર્ચ, અને કયા સબકોન્ટ્રાક્ટર સૌથી
ખરાબ છે તેનું લાઇવ ડેશબોર્ડ મળે.

### 2 મિનિટ
આ Next.js 16 / React 19 / Prisma + SQLite ડેમો છે જેમાં એક કોડબેઝમાં બે સપાટીઓ છે: મોબાઇલ
જર્મન ઇન્સ્ટોલર એપ (`/install`) અને અંગ્રેજી ઓપ્સ ડેશબોર્ડ (`/ops`), ઉપરાંત પિચ લેન્ડિંગ પેજ
(`/`). કોર છે `src/lib/domain.ts` માં શુદ્ધ વેરિફિકેશન ગેટ જે ક્લાયન્ટ (લાઇવ submit-બટન
લોકિંગ) અને સર્વર (`submitJob` action માં અધિકૃત enforcement) બંને પર ચાલે છે. જોબ status
મશીન દ્વારા ફરે (ASSIGNED→IN_PROGRESS→SUBMITTED→CLOSED/REWORK); rework માગવાથી વધારાની
"Visit" બને, અને એક કરતાં વધુ વિઝિટ વાળી કોઈ પણ જોબ રિપીટ વિઝિટ ગણાય. મેટ્રિક્સ (first-time-fix,
રીવર્ક €, 1,000 યુનિટ દીઠ projection, સબકોન્ટ્રાક્ટર-દીઠ scorecards, worst-driver Insight banner)
તે visits માંથી derive થાય. એક-લાઇન provider ફેરફાર સાથે Vercel + Neon Postgres પર deployable.

### 5 મિનિટ
*શા માટે* અને *કેવી રીતે wire થયેલ* ઉમેરો: તે PAUL Tech AG ને ટાર્ગેટ કરતો sales પ્રોટોટાઇપ
તરીકે બનાવાયો, જેણે સબકોન્ટ્રાક્ટર રીવર્કને ખર્ચ-લીક તરીકે નામ આપ્યું. ડેટા મોડેલ (Subcontractor,
Building, Job, CheckItem, Visit) બે વસ્તુ first-class બનાવે: first-time-fix અને લાગુ કરી શકાય
તેવો ગેટ. દરેક જોબ type ને ચેકલિસ્ટ ટેમ્પ્લેટ (seed માં) હોય જે CheckItems માં materialize થાય;
ઇન્સ્ટોલર `gateState` થી લાઇવ feedback સાથે ભરે; સર્વર submission સ્વીકારતા પહેલા ગેટ ફરી ચેક
કરે. ઓપ્સ submit થયેલ જોબ review કરી verify (→CLOSED) કે rework (→REWORK + નવી Visit,
transaction માં) કરે. ડેશબોર્ડ `metrics`/`scorecards`/`topReworkDriver` દ્વારા job list માંથી
મેમરીમાં બધું ગણે અને KPIs, હાથથી બનાવેલ SVG ખર્ચ ચાર્ટ, અને scorecards રેન્ડર કરે. કોઈ auth
નથી (ડેમો માટે ઇરાદાપૂર્વક), દરેક પેજ `force-dynamic`, અને README 3-મિનિટ demo script આપે છે.
જાણીતું debt: Prisma અને ડોમેન types વચ્ચે casts, duplicate cost constant, projection માં
label/units mismatch, અને કોઈ tests નહીં.

### ટેક્નિકલ ઇન્ટરવ્યૂ સ્તર
"FirstFix એ સિંગલ Next.js 16 App Router એપ છે. આર્કિટેક્ચર શુદ્ધ ડોમેન લેયર (`domain.ts`) ને
ડેટા એક્સેસ (Prisma server actions) અને પ્રેઝન્ટેશન (Server Components + બે Client Components)
થી અલગ કરે છે. મુખ્ય ડિઝાઇન નિર્ણય વેરિફિકેશન ગેટને શુદ્ધ ફંક્શન્સ તરીકે અલગ કરવાનો છે જેથી તે
ક્લાયન્ટ (UX) અને સર્વર (integrity) પર સમાન ચાલે — સર્વર source of truth છે કારણ કે `submitJob`
`gateState` ફરી ચલાવે છે. Writes ફક્ત ચાર server actions દ્વારા જાય જે status સ્ટેટ મશીન ગાર્ડ
કરે અને `revalidatePath` કોલ કરે. `requestRework` Prisma transaction વાપરી atomically status
બદલે અને Visit ઉમેરે, અને Visit count બધા rework metrics પાછળનો એકમાત્ર સંકેત છે. મેટ્રિક્સ
લેયર job set પર in-memory aggregation છે — ડેમો માટે ઠીક, પણ સ્પષ્ટ scaling refactor એટલે
aggregates SQL માં push કરવા અને `force-dynamic` ને tag-based caching થી બદલવું. પ્રોડક્શન gaps
છે auth/authz, input validation (zod ઉમેરો), ફોટા માટે real blob storage, અને શુદ્ધ ડોમેન
લેયર માટે tests."

---

## 20. છુપાયેલું જ્ઞાન (Hidden Knowledge)

કોડ ઉપરછલ્લો જોવાથી સ્પષ્ટ ન થતી બાબતો:

1. **આખો ડેમો માત્ર એપ નહીં, sales artifact છે.** `OUTREACH.md`, `YOUR-ACTION-PLAN.md`,
   `DEPLOY.md`, અને `pitch/index.html` અસલ ધ્યેય બતાવે: PAUL Tech AG સાથે 15-મિનિટની કૉલ
   મેળવવી (જેણે પોતાના FY2024 રિપોર્ટમાં આ જ ખર્ચ-લીકને નામ આપ્યું). €280 આંકડો અને "per 1,000
   units" framing sales ROI દલીલ બનાવવા માટે છે.
2. **ડેટા ઇરાદાપૂર્વકની સ્ટોરી કહે છે.** `seed.ts` માં, સબકોન્ટ્રાક્ટર 1 ("HeizProfi Montage UG",
   Berlin) ને હાથથી villain બનાવાયો છે — ઘણી Nacharbeit visits, ઇરાદાપૂર્વક out-of-range
   reading વાળી REWORK જોબ (`badReading: true`). Insight banner ડેમો દરમ્યાન તેના તરફ ઇશારો
   કરવા *engineered* છે. Subs 0 અને 3 "સારા" foils છે.
3. **`badReading` ઇરાદાપૂર્વક ગેટ નિષ્ફળતા વાવે છે.** `checksFor` માં, `badReading` સેટ હોય
   ત્યારે પ્રથમ reading ને `max + (max-min)` પર ધકેલાય — range બહાર પણ `done`, એટલે ગેટ flag
   કરે. ડેમો script માં "submit બટન લોક રહે છે તે જુઓ" નો આ લાઇવ ક્ષણ છે.
4. **ગેટની `required.length > 0` શરત સૂક્ષ્મ safety net છે** — કોઈ required checks ન હોય તેવી
   જોબ ક્યારેય submit ન થઈ શકે, "ખાલી ચેકલિસ્ટ = તરત closeable" bug અટકાવે.
5. **`reworkVisits` બધી જોબ પર ગણાય, પણ first-time-fix માત્ર finished જોબ પર.** આ asymmetry
   નો અર્થ ખુલ્લી REWORK જોબ FTF denominator અસર કર્યા વગર ખર્ચ વધારે — ઇરાદાપૂર્વક (ખર્ચ "હમણાં
   થયેલ" છે), પણ નંબર વિચિત્ર લાગે ત્યારે જાણવા જેવું.
6. **"per 1,000 units" KPI ખરેખર 1,000 finished *jobs* દીઠ છે,** 1,000 બિલ્ડિંગ યુનિટ દીઠ નહીં.
   `Building.units` ફીલ્ડ તે ગણતરીમાં ક્યારેય વપરાતું નથી. તે presentational સરળીકરણ છે.
7. **ફોટા અને DB સંપૂર્ણપણે નકલી/synthetic છે.** `photoData` `cam://timestamp` (ક્લાયન્ટ) કે
   `seed://photo-placeholder` (seed); `checkPasses` માત્ર string non-empty ચેક કરે. કોઈ upload,
   કોઈ storage નહીં.
8. **Next.js 16 એ `params` ને Promise બનાવ્યું.** બંને dynamic પેજ `await params` કરે — જૂના
   Next.js થી વાસ્તવિક breaking change જે `AGENTS.md` ચેતવે છે.
9. **Postgres જવા માટે provider swap એકમાત્ર કોડ ફેરફાર છે** — Prisma env var દ્વારા provider
   switch ન કરી શકે, એટલે `DEPLOY.md` એક-લાઇન edit document કરે છે. લોકલ zero-setup માટે
   sqlite branch રાખો.
10. **દરેક પેજ પર `force-dynamic` ઇરાદાપૂર્વકનું demo વર્તન છે** — તે તાજો seeded ડેટા તરત
    બતાવવાની ખાતરી આપે, બધા caching ના ભોગે.

---

## 21. હવે મારે આગળ શું કરવું

આ વ્યવહારુ એન્જિનિયરિંગ રોડમેપ છે. લગભગ આ ક્રમમાં કરો.

### Step 0 — ચલાવો અને trace કરો (આજે, ~1 કલાક)
1. `npm install && npx prisma db push && npm run db:seed && npm run dev`.
2. README demo path ચાલો. `/ops` ખોલો, Insight banner વાંચો; REWORK જોબ ખોલો; `/install` પર
   જાઓ, ASSIGNED Commissioning જોબ ખોલો, out-of-range reading સાથે submit કરવાનો પ્રયાસ કરો
   અને બટન લોક રહે તે જુઓ; પૂર્ણ કરો; `/ops` માં verify કરો.
3. ગેટ બે વાર ફાયર થાય તે *જોવા* `gateState` અને `submitJob` માં breakpoint / `console.log` મૂકો.

### Step 1 — સલામત ટેક્નિકલ debt ચૂકવો (½ દિવસ)
- **`COST_PER_REVISIT_EUR` de-duplicate કરો:** `domain.ts` માંથી export કરી `ReworkChart.tsx` માં import કરો.
- `src/app/install/page.tsx` માં inline literal ને બદલે **`EDITABLE_STATUSES`** વાપરો.
- **Metric label ઠીક કરો:** કાં તો summed `building.units` સામે projection ગણો કે KPI ને
  "per 1,000 jobs" નામ આપો. `reworkVisits` કયું population વાપરે તે નક્કી કરી document કરો.
- **`as unknown as` casts કાઢો:** `JobLike`/`CheckLike` ને Prisma ના generated types માંથી
  derive કરો (દા.ત. `Prisma.JobGetPayload<{include: {...}}>`) જેથી reads end-to-end type-safe થાય.

### Step 2 — tests ઉમેરો (½–1 દિવસ)
- **Vitest** ઉમેરો. `domain.ts` ને સંપૂર્ણ unit-test કરો: દરેક type અને edge ranges માટે
  `checkPasses`, `gateState` (empty-required case સહિત), `metrics` (FTF math, cost, projection),
  `scorecards`, `topReworkDriver` (no-rework null case સહિત).
- throwaway SQLite DB સામે દરેક server action માટે એક integration test ઉમેરો.

### Step 3 — તેને real બનાવો: authentication અને roles (1–2 દિવસ)
- auth ઉમેરો (દા.ત. Auth.js / Clerk). roles સાથે `User` મોડેલ: `INSTALLER`, `OPS`.
- ઇન્સ્ટોલરને પોતાની જોબ સુધી મર્યાદિત કરો; `verifyJob`/`requestRework` ને OPS સુધી.
- દરેક mutation પર acting user નોંધો (audit trail) — `actedBy`/timestamps ઉમેરો.

### Step 4 — inputs hardening (½ દિવસ)
- દરેક server action ની ટોચે validate થતી **zod** schemas ઉમેરો (ids, `reason` length, numeric
  `valueText`, allowed status transitions). DB ને અડતા પહેલા ખરાબ input reject કરો.

### Step 5 — real ફોટો કેપ્ચર (1–2 દિવસ)
- `cam://` placeholder ને blob storage (Vercel Blob / S3) પર authenticated uploads થી બદલો.
  URL ને `photoData` માં સ્ટોર કરો; content type/size validate કરો; real, retrievable asset પર ગેટ કરો.

### Step 6 — scale માટે પરફોર્મન્સ (1–2 દિવસ)
- in-memory aggregation ને SQL થી બદલો: FTF અને rework counts માટે Prisma `groupBy`/`count`.
- "All jobs" ટેબલ paginate કરો.
- `force-dynamic` ને cached pages + `revalidateTag` થી બદલો, હાલના mutations દ્વારા invalidate.
  `Job.status`, `Job.subcontractorId`, `Visit.jobId` પર DB indexes ઉમેરો.

### Step 7 — પ્રોડક્ટ ફીચર્સ (ગ્રાહક feedback પ્રમાણે પસંદ કરો)
- જોબ અને સબકોન્ટ્રાક્ટર **creation/management UI** (આજે બધું seed-only).
- procurement માટે scorecards નો **CSV / PDF export**.
- ડેશબોર્ડ પર **date-range અને region filters**.
- ગ્રાહક-દીઠ **configurable ચેકલિસ્ટ ટેમ્પ્લેટ** (`TEMPLATES` ને DB માં લઈ જાઓ).
- rework માગે ત્યારે સબકોન્ટ્રાક્ટરને **notifications**.
- યોગ્ય **i18n** (hardcoded strings extract કરો; ડેટા પહેલેથી DE/EN labels ધરાવે છે).

### Step 8 — યોગ્ય રીતે deploy કરો (½ દિવસ)
- `DEPLOY.md` અનુસરો: Neon Postgres + Vercel, Prisma provider switch, `DATABASE_URL` સેટ.
- `prisma db push` થી **migrations** (`prisma migrate`) પર જાઓ જેથી real schema history મળે.
- seed ડેટાને production થી અલગ રાખો; prod ને ક્યારેય auto-seed ન કરો.

### Step 9 — CI/CD અને quality gates (½ દિવસ)
- GitHub Actions: દરેક PR પર install → `prisma generate` → typecheck → `eslint` → `vitest` → build.
- Prettier ઉમેરો; CI માં lint+format ચલાવો. red પર merge block કરો.
- PR-દીઠ preview deployments ઉમેરો (link થયા પછી Vercel આ આપોઆપ કરે).

### Step 10 — Observability અને ops (ચાલુ)
- error tracking (Sentry) અને બેઝિક request/DB metrics ઉમેરો.
- server actions માં structured logging ઉમેરો.

### આગળ શીખવાના advanced concepts (આ પ્રોજેક્ટ આધારે)
- **SQL aggregation અને query performance** (અહીં સૌથી મૂલ્યવાન આગળનું skill).
- **Next.js caching model** (`revalidateTag`, ISR) vs. `force-dynamic`.
- **AuthN/AuthZ patterns** (sessions, RBAC, row-level security).
- **Prisma migrations** અને multi-environment DB workflows.
- **Schema-driven validation** (zod) અને end-to-end type safety.
- **File uploads અને object storage** with access control.
- RSC એપ્સ માટે **testing strategy**.

### આને production-grade system માં કેવી રીતે ફેરવવું (સારાંશ)
Auth + roles + audit → input validation → real photo storage → SQL-side metrics + caching +
pagination → migrations + CI/CD + preview deploys → observability → configurable, multi-tenant
ચેકલિસ્ટ ટેમ્પ્લેટ. દરેક step સ્વતંત્ર અને shippable છે; ઉપરના ક્રમમાં કરો અને ડેમો એક
defensible પ્રોડક્ટ બની જાય.

---

*FirstFix સંપૂર્ણ ડોક્યુમેન્ટેશનનો અંત (ગુજરાતી).*
