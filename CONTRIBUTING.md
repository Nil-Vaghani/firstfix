# Contributing to FirstFix

Thank you for your interest in contributing to FirstFix!

## Local Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/Nil-Vaghani/firstfix.git
   cd firstfix
   npm install
   ```
2. Create your local environment file from the template:
   ```bash
   cp .env.example .env
   ```
   Set `DATABASE_URL` and `NEXTAUTH_SECRET` in `.env`. Cloudflare R2 variables are optional for local development.
3. Initialize the database and seed demo data:
   ```bash
   npm run db:migrate:dev
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

## Pull Request Requirements

Install Git hooks locally (optional, matches CI checks):

```bash
npx lefthook install
```

Before opening a pull request, ensure all checks pass locally:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

- Keep changes focused and scoped to the task.
- Follow the project conventions in [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md).
- Never commit secrets, `.env` files, or local database dumps.
