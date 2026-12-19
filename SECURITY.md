# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in FirstFix, **please do not open a public GitHub issue**.

Instead, report it privately using GitHub's **Private Vulnerability Reporting** ("Security" tab -> "Advisories" -> "Report a vulnerability") on [Nil-Vaghani/firstfix](https://github.com/Nil-Vaghani/firstfix/security/advisories/new).

Please include:
- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Affected routes, files, or configuration (if known)

## What to Expect

- We aim to acknowledge reports within 72 hours and provide a remediation plan once verified.
- Please allow reasonable time to investigate and patch the issue before any public disclosure.

## Accepted Build/CLI Advisories

The following transitive advisories are tracked and accepted until the next planned Prisma major upgrade:

| Package | Advisory | Severity | Dependency Path | Reason Accepted | Review Date |
|---|---|---|---|---|---|
| `deepmerge-ts` (`<8.0.0`) | `GHSA-ggr8-5vv4-36mx` | High | `@prisma/client` -> `prisma@6.19.3` -> `@prisma/config@6.19.3` -> `deepmerge-ts@7.1.5` | Build/CLI-only (`@prisma/config`); not reachable from Next.js runtime code. Remediation requires major upgrade to `prisma@7.x`. | `2027-03-18` |
| `effect` (`<=3.22.0`) | `GHSA-7589-6fvf-x4pw` | High | `@prisma/client` -> `prisma@6.19.3` -> `@prisma/config@6.19.3` -> `effect@3.21.0` | Build/CLI-only (`@prisma/config`); not reachable from Next.js runtime code. Remediation requires major upgrade to `prisma@7.x`. | `2027-03-18` |
