// Global test setup - configure test database
export default async function () {
  process.env.DATABASE_URL = "file:./dev.db";
}