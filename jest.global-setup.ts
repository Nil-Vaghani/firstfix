// Global test setup - configure test database.
//
// Preserves a disposable PostgreSQL URL (this job's localhost/loopback
// service) so real-database integration coverage can run against the
// isolated CI service. Anything else (missing, Neon/Preview-like, file:)
// falls back to the unit-test placeholder so mocked suites never touch a
// real database. Never logs connection details.
export default async function globalSetup() {
  const current = (process.env.DATABASE_URL ?? "").trim();
  const isDisposablePostgres =
    current.startsWith("postgresql://") &&
    (current.includes("localhost") || current.includes("127.0.0.1"));
  if (!isDisposablePostgres) {
    process.env.DATABASE_URL = "file:./dev.db";
  }
  // Ensure NEXTAUTH_SECRET is available for auth-dependent tests.
  if (!process.env.NEXTAUTH_SECRET) {
    process.env.NEXTAUTH_SECRET = "test-secret-key-at-least-32-chars";
  }
}