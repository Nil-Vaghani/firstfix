# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.1](https://github.com/Nil-Vaghani/firstfix/compare/v0.2.0...v0.2.1) (2026-12-19)


### Bug Fixes

* standardize remaining API errors on RFC 9457 and remove placeholder badge ([#23](https://github.com/Nil-Vaghani/firstfix/issues/23)) ([769ae0d](https://github.com/Nil-Vaghani/firstfix/commit/769ae0ddaecc5627daceaaccc727ef1fc706510d))

## [0.2.0](https://github.com/Nil-Vaghani/firstfix/compare/v0.1.0...v0.2.0) (2026-12-19)


### Features

* **auth:** add ALLOW_PUBLIC_REGISTRATION toggle with first-org bootstrap (F-06) ([d6194a5](https://github.com/Nil-Vaghani/firstfix/commit/d6194a54a0db872dadb7a4bbdf01dd8199d2c699))
* **auth:** add User.tokenVersion to revoke active JWTs on password reset (F-05) ([7d1f810](https://github.com/Nil-Vaghani/firstfix/commit/7d1f81007f791aab2f4dcbf949c8d3645819bf4b))
* **auth:** expose CSRF-protected logout in shared shell ([9402481](https://github.com/Nil-Vaghani/firstfix/commit/9402481e71c61c0cbac3cc93fab9dc67b14008d4))
* **auth:** implement email verification flow using VerificationToken (F-01) ([f599a9f](https://github.com/Nil-Vaghani/firstfix/commit/f599a9f4a2208a73399d534470e997922fb37cbd))
* **auth:** implement production authentication foundation with NextAuth v5 ([b364b95](https://github.com/Nil-Vaghani/firstfix/commit/b364b95dccd18fbebef15166bee8c23b2442e048))
* automatic resilient self-seeding for demo auth on serverless environments ([f5e26ee](https://github.com/Nil-Vaghani/firstfix/commit/f5e26ee22b38b669afb299587de764c032dd7770))
* **contact:** introduce getContactEmail helper without fallbacks and hide links when unset ([d638703](https://github.com/Nil-Vaghani/firstfix/commit/d638703d864b48b54e63417a1e3e0fd298251f6a))
* **contact:** introduce getContactEmail helper without fallbacks and hide links when unset ([59a7d59](https://github.com/Nil-Vaghani/firstfix/commit/59a7d59bc471aecf9f7b9aa2827fb20dcc178a64))
* **db:** prepare Neon PostgreSQL production workflow ([276a20c](https://github.com/Nil-Vaghani/firstfix/commit/276a20c372f5fe8df5563d554aa930ccd09150e6))
* **gdpr:** add data export, user anonymization, org deletion, and configurable retention (F-04) ([89fc78f](https://github.com/Nil-Vaghani/firstfix/commit/89fc78fb758800a55f1a4364da8dea287bb122ab))
* harden security, observability, white-labeling, and OSS release automation ([7ea9375](https://github.com/Nil-Vaghani/firstfix/commit/7ea937564c76c1ea2324a1a58403eace8e6dfdee))
* **ops:** add multi-stage Dockerfile, docker-compose with MinIO/cron, and CI docker-smoke (F-11) ([de3df98](https://github.com/Nil-Vaghani/firstfix/commit/de3df9855eb67af7607451cc439872219ae9f698))
* polish verification gate, auth flows, and enterprise SaaS UI to production grade ([370eb87](https://github.com/Nil-Vaghani/firstfix/commit/370eb872e33068b66240734674d81f373ac7e0e1))
* production-readiness hardening (Phases 7.1-7.8) ([9c7a751](https://github.com/Nil-Vaghani/firstfix/commit/9c7a75151a5294ea7681a3f3bcf81c3cba72d95f))
* **rbac:** enforce multi-tenancy and resource-level authorization ([65257dd](https://github.com/Nil-Vaghani/firstfix/commit/65257dd5d9744060338587bd20201884329b7ba4))
* **storage:** add secure R2 photo storage with upload/confirm/view/delete flows ([c61f8fa](https://github.com/Nil-Vaghani/firstfix/commit/c61f8fa09fdd10612028fa7594bbbd8b6c7bce80))
* **storage:** support generic S3-compatible endpoints with R2 fallback (F-02) ([a90903b](https://github.com/Nil-Vaghani/firstfix/commit/a90903b87f801a83f3d6a34d759b9a6940b6e30b))
* **ui:** add subtle landing micro-interactions and hover polish ([bfa0185](https://github.com/Nil-Vaghani/firstfix/commit/bfa0185e886f3f575e844255d703032f3597397a))
* **ui:** polish ops and installer experiences ([1cf830e](https://github.com/Nil-Vaghani/firstfix/commit/1cf830e2805c16d0e9b4a717ffe5033ce991994c))


### Bug Fixes

* **a11y:** elevate badge and table header text contrast to meet WCAG AA (&gt;4.5:1) ([b4339f4](https://github.com/Nil-Vaghani/firstfix/commit/b4339f4ae6c20f65998be13e4b9bbbe68c90f862))
* **a11y:** elevate badge and table header text contrast to meet WCAG AA (&gt;4.5:1) ([69ab3c3](https://github.com/Nil-Vaghani/firstfix/commit/69ab3c3a08e3e1acf2a383f52a33ebc4b5b47691))
* **a11y:** elevate disabled submit button to &gt;=3:1 and reason text to full contrast ([2cab880](https://github.com/Nil-Vaghani/firstfix/commit/2cab88088bfee4a63644abd8b2eab4c2e73a18c1))
* **a11y:** elevate disabled submit button to &gt;=3:1 and reason text to full contrast ([4e786c5](https://github.com/Nil-Vaghani/firstfix/commit/4e786c5f796289a4ae95ad0253c71c42a705058f))
* **a11y:** raise sub-12px text to &gt;=12px and darken slate-300/400 labels to token colors ([cefc08b](https://github.com/Nil-Vaghani/firstfix/commit/cefc08be5fd0411c7f29b55b7d1ce7da3bb36d57))
* **auth,layout:** enforce role-based login redirect, ops 375px overflow, scroll-padding-top, and e2e baseURL ([7afa0d9](https://github.com/Nil-Vaghani/firstfix/commit/7afa0d91a51e4ce336aa9912212213d62b28ea37))
* **auth:** enable JWT sessions for credentials provider ([c2d69c8](https://github.com/Nil-Vaghani/firstfix/commit/c2d69c8222be5ebb2916c1136f4b050270d4b58a))
* **auth:** make failedLoginAttempts increment atomic (F-07) ([c7f7e08](https://github.com/Nil-Vaghani/firstfix/commit/c7f7e0896626dcb3ef2347a3cbaa212b0e962b74))
* **auth:** use Serializable isolation for first-org bootstrap in /api/register (F-06) ([3bf2e9d](https://github.com/Nil-Vaghani/firstfix/commit/3bf2e9d8bfc98e4bb3a05c2b171b599fa3c92cb3))
* **auth:** wrap shared shell header to prevent mobile overflow ([02178ae](https://github.com/Nil-Vaghani/firstfix/commit/02178ae65996b3e7f6ec11943ab20b46f9c95442))
* **authz:** scope SUBCONTRACTOR_MANAGER to assigned jobs and photos (F-08) ([d9b6cb6](https://github.com/Nil-Vaghani/firstfix/commit/d9b6cb6613cf77da051f038b25b62b4990f7ecd9))
* **ci:** filter documented CLI-only @prisma/config advisories in dependency-audit ([e94f376](https://github.com/Nil-Vaghani/firstfix/commit/e94f3763a768280058405fb65fecc539ecad71f7))
* **ci:** invoke production build through npm script ([42d3277](https://github.com/Nil-Vaghani/firstfix/commit/42d32778f48fd1098073a55a55d5e73ebb9a8a27))
* **ci:** provide placeholder database URL for Prisma generation ([2d51be2](https://github.com/Nil-Vaghani/firstfix/commit/2d51be2e28b488fa0029fde4b66638d7ce840b28))
* **ci:** replace unavailable cancellation action with native concurrency ([8ae4257](https://github.com/Nil-Vaghani/firstfix/commit/8ae4257e85163c4626edff4d3fb0ed6ca88ec3db))
* **ci:** resolve npm audit & docker-compose minio/mc pull error ([27a433d](https://github.com/Nil-Vaghani/firstfix/commit/27a433d768dd4fe3f2da8abe0f29d7677fc347b1))
* **compliance:** make Privacy & Terms disclosures accurate and env-configurable (F-21) ([4c9e7a6](https://github.com/Nil-Vaghani/firstfix/commit/4c9e7a6168c3acfa12f26ed2d8c1174b9e0e70ac))
* **contact:** unify NEXT_PUBLIC_CONTACT_EMAIL variable across footer, landing, and pilot form ([aec15ad](https://github.com/Nil-Vaghani/firstfix/commit/aec15ad5749064928674da5a370dc1f5472d8019))
* **contact:** unify NEXT_PUBLIC_CONTACT_EMAIL variable across footer, landing, and pilot form ([984c451](https://github.com/Nil-Vaghani/firstfix/commit/984c4515c59e86bfb9081d13a1fd9cb19dddddd4))
* **copy,ops:** remove 'Global ... SaaS' login subtitle and scale /ops mobile h1 ([2161e80](https://github.com/Nil-Vaghani/firstfix/commit/2161e80fb8fa3b0102fb3c8380caa2531b0ff053))
* **copy:** replace 'immutable' with validated unique server-generated keys copy ([0fdf0a7](https://github.com/Nil-Vaghani/firstfix/commit/0fdf0a77a88719aca9a61b920031a3ea5a457909))
* **dates:** unify date formatting via fmtDate ('3 Jun 2026') across app ([787dfe8](https://github.com/Nil-Vaghani/firstfix/commit/787dfe8aa69c12d9213fe3502e4656983aeb4d18))
* **db:** pass NODE_ENV into seedTargetVerdict in assertSafeDbTarget (F-03) ([883f54f](https://github.com/Nil-Vaghani/firstfix/commit/883f54f9b8bf0690f33e0a0c4cc6d3404d859c12))
* **demo:** restore backward-compatible DEMO_MODE fallback with ENABLE_DEMO_MODE preferred ([bfd985b](https://github.com/Nil-Vaghani/firstfix/commit/bfd985b8f3a8309ab8dee22a2d6951d2f23f5919))
* **docker:** replace restricted MinIO images with pinned chrislusf/seaweedfs:3.80 (F-11) ([ebbed16](https://github.com/Nil-Vaghani/firstfix/commit/ebbed16d97b41496cd710e8b69c3b3a9f19bc7a8))
* **docker:** use quay.io/minio/mc:RELEASE.2025-08-13T08-35-41Z in docker-compose.yml (F-11) ([d9b53fd](https://github.com/Nil-Vaghani/firstfix/commit/d9b53fd809b09c51ea20187d7611db6ef3d9814d))
* **docker:** use quay.io/minio/minio:RELEASE.2024-11-07T00-52-20Z in docker-compose.yml (F-11) ([40a9f0f](https://github.com/Nil-Vaghani/firstfix/commit/40a9f0f27c477d8e912b79f6fe74e2bc72ea9a9d))
* **docs,i18n:** remove stale Stripe CSP doc and wire NEXT_PUBLIC_LOCALE catalogs (F-16, F-17) ([aa163f3](https://github.com/Nil-Vaghani/firstfix/commit/aa163f3478f83db69c675c1d69df725a5d6e2564))
* **installer:** allow long status hints to wrap (Phase 7.10 follow-up) ([844e7f8](https://github.com/Nil-Vaghani/firstfix/commit/844e7f8c0bf3c5222a73a582f1dd6d5669c4c0a2))
* **installer:** honest photo-upload status when R2 is disabled (Phase 7.10) ([9941ccf](https://github.com/Nil-Vaghani/firstfix/commit/9941ccfad7e233f3b46e31ccea767c8bb9a9eb12))
* **install:** import dePhoto in InstallerJob ([8ab2758](https://github.com/Nil-Vaghani/firstfix/commit/8ab2758ad829ba8c7598ff26fa62003c8b7fd31a))
* **install:** move status chip above address and remove orphan dot separator on job cards ([b284faa](https://github.com/Nil-Vaghani/firstfix/commit/b284faaaf9bfd15559655d4d9307954bd8958b9b))
* **install:** remove redundant 'Required' suffix from installer checklist items ([5627403](https://github.com/Nil-Vaghani/firstfix/commit/562740346d623490d533b054a48a2b04e0af256e))
* **install:** remove repeated title from photo-unavailable body copy ([716091b](https://github.com/Nil-Vaghani/firstfix/commit/716091be428d10132ddacd27484ae8183a2c5cf6))
* **install:** remove trailing dot, align To do badges/rose rows, and neutralize storage copy ([8b7647d](https://github.com/Nil-Vaghani/firstfix/commit/8b7647d0abf6bde1a35326e4562c0ed66106608a))
* **install:** restore bottom padding on submit summary card so button is not flush ([4f28187](https://github.com/Nil-Vaghani/firstfix/commit/4f28187d0b502f3c81e529cd06f9777cbb476bc3))
* **install:** shorten 'Open required items' label to 'Open' with nowrap ([3ec3f70](https://github.com/Nil-Vaghani/firstfix/commit/3ec3f70fe3925c56ec66593373dd65e24932cda3))
* **install:** shorten check pills to 'Open' and 'Out of range' with nowrap, rename 'To do' ([ec91b18](https://github.com/Nil-Vaghani/firstfix/commit/ec91b1874a6795ee4576e7e5a93482af537b505e))
* **landing:** make pilot CTA optional via env and honest when unconfigured (F-14, F-22) ([30c952c](https://github.com/Nil-Vaghani/firstfix/commit/30c952c959f19f4508b1ac3ea8ade35d26fcd5de))
* **landing:** remove scroll/tab motion glitches and polish visual evidence card ([f631ce4](https://github.com/Nil-Vaghani/firstfix/commit/f631ce44137d94b50699542afedf89ad0d1722d5))
* **landing:** show 45-55 target band on temp bar, unbox Who it's for band, and use env contact email ([e0243bf](https://github.com/Nil-Vaghani/firstfix/commit/e0243bfef4caafcf8baed71363c46653529bd04d))
* **landing:** single temperature track with 45-55 band and marker; remove R2 jargon ([89ab301](https://github.com/Nil-Vaghani/firstfix/commit/89ab3019600b9d93501447755bc815c66fc8a6ef))
* **login:** reserve green for PASS only; use brand-navy links and neutral demo card borders ([1fc4213](https://github.com/Nil-Vaghani/firstfix/commit/1fc421309d16f4744580d4ce0d4ac582819ba709))
* make firstfix vercel postgres ready ([e2f2e31](https://github.com/Nil-Vaghani/firstfix/commit/e2f2e315b57c1f7d632d0467c1fde64ed5bf1fc1))
* **monitoring:** align error-tracking webhook config, validation, and docs (F-09) ([e6662d2](https://github.com/Nil-Vaghani/firstfix/commit/e6662d2c07205912c4ab77e635d445923f68a79a))
* **nav:** hide Ops and Installer links from logged-out auth header ([b7bb54d](https://github.com/Nil-Vaghani/firstfix/commit/b7bb54d9b84c882b545a7845888ff3994966fccc))
* **nav:** keep 375px header compact and sync scroll-padding-top to measured header height ([ecf1b49](https://github.com/Nil-Vaghani/firstfix/commit/ecf1b490372ffa774b0f147b0d1a87d143c5143e))
* **ops:** add relative positioning on ReworkChart so overflow-hidden clips sr-only table ([6e3f60c](https://github.com/Nil-Vaghani/firstfix/commit/6e3f60c4517e5135195a354319ac3a62d8a56337))
* **ops:** center-align photo status and compact thumbnail/placeholder in one row ([2d18657](https://github.com/Nil-Vaghani/firstfix/commit/2d1865742e43c4555027150fac63a20a852e73ea))
* **ops:** clip sr-only chart table to prevent 375px horizontal overflow ([15be62f](https://github.com/Nil-Vaghani/firstfix/commit/15be62f17a4cc4ac6f963174eda5a50f4e67bb2f))
* **ops:** import REWORK_COST_USD from shared domain and guard rework cost calculation ([363883e](https://github.com/Nil-Vaghani/firstfix/commit/363883e329fb525b73eac8749291687452ac6503))
* **ops:** merge callback cost bar into ScorecardTable and unify header casing ([b1140ff](https://github.com/Nil-Vaghani/firstfix/commit/b1140ff1da21f457061d27c286d9dffc8b3ce943))
* **ops:** move 'Projected per 1,000 jobs' below main KPIs as subtle illustrative strip ([a922333](https://github.com/Nil-Vaghani/firstfix/commit/a9223330a6ed4de7b25ea76df29b61164ae29ecb))
* **ops:** prevent Target chip wrap and label Projected / 1,000 units as illustrative in neutral ink ([d462e00](https://github.com/Nil-Vaghani/firstfix/commit/d462e00bd8c1afe415f3717a8f076e32fff3ba59))
* **ops:** rebalance scorecard grid and compact columns so table fits at 1280 and 1440 ([3a890c5](https://github.com/Nil-Vaghani/firstfix/commit/3a890c54e1d70e389f5c5c6712cda3f06e59b5ba))
* **ops:** remove duplicate visibleJobs memo inside table map callbacks ([3064d53](https://github.com/Nil-Vaghani/firstfix/commit/3064d53f2d14ce6c6740143e574af152e37cf1c0))
* **ops:** rename KPI to 'Projected per 1,000 jobs' with finished-jobs basis ([26e87ec](https://github.com/Nil-Vaghani/firstfix/commit/26e87ecb414a3f98ea7c31ddd73a6e15141adf13))
* **ops:** show full sub names, align section headings, stretch cards, and align KPI baselines ([d4901cd](https://github.com/Nil-Vaghani/firstfix/commit/d4901cdf2e4c7e77c2d04c4338de850293c574d0))
* **ops:** show photo check thumbnails with explicit 'Preview unavailable' placeholder ([e231908](https://github.com/Nil-Vaghani/firstfix/commit/e231908ca6117a268ddd79d9cad941a53ef97c49))
* **ops:** tighten scorecard table padding and grid ratio to fit 1280 and 1440 ([e45cafa](https://github.com/Nil-Vaghani/firstfix/commit/e45cafad3e9b5dc2bf185e858fae0a15da031109))
* **ops:** use items-start so scorecard card keeps its natural height ([704c510](https://github.com/Nil-Vaghani/firstfix/commit/704c5101faa8b6b7bb9309fab322663f5d892dd1))
* **pre-ship:** gate demo credentials, resolve e2e test, unify print gating, audit claims ([8052432](https://github.com/Nil-Vaghani/firstfix/commit/8052432a2e6a7019c91126adc2cea9c5b4733662))
* **pre-ship:** gate demo credentials, resolve e2e test, unify print gating, audit claims ([7b0d669](https://github.com/Nil-Vaghani/firstfix/commit/7b0d66973d7c2f5e2cb3cfd95ae42824d733958e))
* **print:** gate protocol print to verified jobs, guard verified statement, and add A4 print stylesheet ([e4d3f4d](https://github.com/Nil-Vaghani/firstfix/commit/e4d3f4d2178d452efc112fee7f6c459303605a59))
* **print:** guard optional organization relation in protocol print header ([86d9de2](https://github.com/Nil-Vaghani/firstfix/commit/86d9de2110dd1451f788bd675283232b8bf10bb2))
* **print:** match certificate title to job type (Survey / Installation / Commissioning Protocol) ([b2b7693](https://github.com/Nil-Vaghani/firstfix/commit/b2b769385c3b1b2dbe0d35a001ba66f2fc249a61))
* **print:** use 'Job date:', 'Statement of verification', real verifier+role, and footer job ref + generated timestamp ([9402567](https://github.com/Nil-Vaghani/firstfix/commit/9402567bb18fe6282d1dbfac0631f9201c74af47))
* **print:** use factual check-based certificate wording, FirstFix header, verifier & timestamp ([7cc6f70](https://github.com/Nil-Vaghani/firstfix/commit/7cc6f709f54a548d40f23ac6142948534b540be4))
* production & open-source readiness hardening (F-01..F-22) ([1eb702b](https://github.com/Nil-Vaghani/firstfix/commit/1eb702b996bab7ca901967c5dbb67425aa716446))
* **rate-limit,cleanup:** enforce atomic shared limits and safe scheduled cleanup ([8f000d2](https://github.com/Nil-Vaghani/firstfix/commit/8f000d2ea3f8325d5c7104e324374f9ac918b562))
* **rate-limit:** widen windowStart to bigint ([410c281](https://github.com/Nil-Vaghani/firstfix/commit/410c281ff04475f7538d5a7426358887188dac7b))
* remove psql restrict meta-commands from neon_seed.sql for web SQL editor compatibility ([cdd4e89](https://github.com/Nil-Vaghani/firstfix/commit/cdd4e8918e1393c5fddeb0ce13686bda0e8a2534))
* **security:** collapse CSP header to single line ([107bf89](https://github.com/Nil-Vaghani/firstfix/commit/107bf8949cdd145852c403896dfc78a11375b5af))
* **security:** enforce CSRF and harden auth and storage recovery ([bd70109](https://github.com/Nil-Vaghani/firstfix/commit/bd701099015df0f64abc8df092346f3babb58bb8))
* **security:** enforce isProduction() and ENABLE_DEMO_MODE across non-Vercel hosts (F-03, F-19) ([6855224](https://github.com/Nil-Vaghani/firstfix/commit/685522464a12256f57a6537f5afb769ebb68bb1c))
* **security:** enforce verification gate before job closure ([09acf83](https://github.com/Nil-Vaghani/firstfix/commit/09acf83ab5d84ddbb878f3233f42ec0436383bd1))
* **security:** gate /api/health diagnostics behind cron secret and keep /api/healthz minimal (F-15) ([dc9df51](https://github.com/Nil-Vaghani/firstfix/commit/dc9df51812799e289c494f1ba7f293809df81e5d))
* **security:** harden logout and environment validation ([4a6c130](https://github.com/Nil-Vaghani/firstfix/commit/4a6c13091f6dedf2597a9ee8fcb0594a1cad0bb0))
* **security:** sanitize post-login redirect and run CI on fix branches ([a6ebfa9](https://github.com/Nil-Vaghani/firstfix/commit/a6ebfa9595371ac11e84420b3ab0c632c0b61808))
* **security:** use constant-time timingSafeEqual for cleanup cron secret (F-10) ([247c334](https://github.com/Nil-Vaghani/firstfix/commit/247c33402b8667a284610fc089701425bde0a43d))
* **security:** verify sequential lockout increments and document per-account DoS tradeoff ([16b4b2d](https://github.com/Nil-Vaghani/firstfix/commit/16b4b2ddcd65cee3c74bb6fdc67e10e811fc5b3d))
* **security:** verify sequential lockout increments and document per-account DoS tradeoff ([3565c18](https://github.com/Nil-Vaghani/firstfix/commit/3565c18a696050a280f7d2523c7d9b75f4920ef7))
* **seed:** align job subcontractors with building regions and update hero card to Austin, TX ([78502b0](https://github.com/Nil-Vaghani/firstfix/commit/78502b0eee8ccc6a665b2e0d68a29ab6d53af910))
* **seed:** assign each tech to one sub/city, use relative dates, and format US addresses ([fffeeef](https://github.com/Nil-Vaghani/firstfix/commit/fffeeefc87626cc14dd26e8440373942127ad8f4))
* **seed:** require DEMO_PASSWORD env var instead of hardcoded password (F-20) ([7a80335](https://github.com/Nil-Vaghani/firstfix/commit/7a803358856212d4564c647f5808946495aca4ec))
* **semantics:** use amber for incomplete checks and rose only for out-of-range/failed across /install and /ops ([368b153](https://github.com/Nil-Vaghani/firstfix/commit/368b1534cea3b8a3dadf2d5c37143f21bfdacf4c))
* **status:** make Closed status badge neutral instead of green ([e6190be](https://github.com/Nil-Vaghani/firstfix/commit/e6190be4dde71cc050f5bb8ebdbc3b9707188718))
* **storage:** harden photo verification and upload replay protection ([dce6830](https://github.com/Nil-Vaghani/firstfix/commit/dce6830d1944955ea487e54973afe5c69cd2eee7))
* **typography:** add 0.14em word-spacing on Clash Display headings ([41875c2](https://github.com/Nil-Vaghani/firstfix/commit/41875c21e16f5cc97c7f458258167970c0a50b66))
* **typography:** define --font-mono ui-monospace stack in [@theme](https://github.com/theme) ([7d7c103](https://github.com/Nil-Vaghani/firstfix/commit/7d7c103036fce3854cb075bc79ae8e23a9d13990))
* **typography:** use Satoshi with tabular-nums instead of monospace on hero, install, and ops views ([ec758b7](https://github.com/Nil-Vaghani/firstfix/commit/ec758b7518ec93fc9808557964d827298500f9d5))
* **typography:** use text-rendering: geometricPrecision to eliminate T/t letter gaps ([7e858d9](https://github.com/Nil-Vaghani/firstfix/commit/7e858d9b88a8a032599088e5fd837dd19f10411a))
* **ui:** add hover background states to landing header and footer links ([f7a7088](https://github.com/Nil-Vaghani/firstfix/commit/f7a70882fee65cc6ad58ce40760228e8942de54b))
* **ui:** add hover-only borders to landing header and footer links ([54f4814](https://github.com/Nil-Vaghani/firstfix/commit/54f481413a15062da11ec16b93950c463e75ae85))
* **ui:** align header and footer bob hover without borders ([1786d18](https://github.com/Nil-Vaghani/firstfix/commit/1786d18b3ce1e237c1e78f46ba19e64d3b396e25))
* **ui:** finalize mobile installer panel flow ([b5538bb](https://github.com/Nil-Vaghani/firstfix/commit/b5538bb3cc8d9701561e12a8cd96415da3b0d6c5))
* **ui:** improve desktop installer job layout ([35f777b](https://github.com/Nil-Vaghani/firstfix/commit/35f777b151e79e42232a1bd1ede50fb0436b5120))
* **ui:** prevent installer progress panel overlap ([506bbef](https://github.com/Nil-Vaghani/firstfix/commit/506bbef161842956636629b40f1ccb99dca6a399))


### Performance Improvements

* **fonts:** use font-display swap with size-adjusted fallbacks and preload weights ([0fc0f1c](https://github.com/Nil-Vaghani/firstfix/commit/0fc0f1c9dc96b1ef1b29d6bd80d38b38326f391e))
* **ops:** remove motion/react from modals and paginate initial OpsJobsTable rows ([205ce0f](https://github.com/Nil-Vaghani/firstfix/commit/205ce0fe9329679ae7ba86a6f18e7162b7c9073e))

## [Unreleased]

### Added
- Generic S3-compatible storage configuration (`S3_ENDPOINT`, `S3_REGION`, `S3_FORCE_PATH_STYLE`, `S3_PUBLIC_HOST`) with backward-compatible `R2_*` fallback.
- Email verification flow (`/verify-email`, `/api/verify-email`, `/api/verify-email/resend`) gated by `REQUIRE_EMAIL_VERIFICATION`.
- `ALLOW_PUBLIC_REGISTRATION` toggle with automatic first-organization bootstrap.
- `User.tokenVersion` JWT revocation on password reset and account erasure.
- GDPR data export (`GET /api/account/export`), user anonymization (`POST /api/account/delete`), organization deletion (`POST /api/organization/delete`), and configurable retention (`PHOTO_RETENTION_DAYS`, `AUDIT_LOG_RETENTION_DAYS`).
- Multi-stage non-root `Dockerfile`, `docker-compose.yml` (PostgreSQL, MinIO, cron cleanup), and CI `docker-smoke`, `secret-scan`, `dependency-audit`, and `sbom` jobs.

### Changed
- Production environment detection (`isProduction()`) now checks `NODE_ENV === "production" || VERCEL_ENV === "production"`.
- `/api/health` gates `capabilities`, `version`, and `commitSha` behind `CRON_SECRET` / `VERCEL_CRON_SECRET`.
- `SUBCONTRACTOR_MANAGER` scoped to assigned jobs/photos until `User.subcontractorId` is introduced.

## [0.1.0] - 2026-12-01

### Added
- Initial release of FirstFix Contractor Quality Management (`/install`, `/ops`, verification gate, R2 photo uploads, Auth.js v5, Prisma PostgreSQL).
