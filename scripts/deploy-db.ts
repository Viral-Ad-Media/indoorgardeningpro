/**
 * Runs before `next build` (see the "build" script in package.json).
 *
 * On Vercel production builds it:
 *   1. applies any pending migrations in /drizzle (safe to repeat: applied ones are skipped), and
 *   2. loads /content into the database, but only while it holds no posts yet, so edits made
 *      in /admin/ are never overwritten by a later deploy.
 *
 * Everywhere else (local builds, preview deployments, which share the production database)
 * it does nothing, unless DB_SETUP_ON_BUILD=1 is set.
 *
 * Set DB_SETUP_ON_BUILD=0 in Vercel to switch it off.
 */
import { execSync } from "node:child_process";
import { Pool } from "pg";

const flag = process.env.DB_SETUP_ON_BUILD;
const enabled = flag === "1" || (flag !== "0" && process.env.VERCEL_ENV === "production");
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

async function main() {
  if (!enabled) return;
  if (!url) {
    console.warn("[deploy-db] DATABASE_URL is not set, skipping migrations and seed.");
    return;
  }

  console.log("[deploy-db] Applying migrations…");
  execSync("npx drizzle-kit migrate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });

  const pool = new Pool({ connectionString: url });
  const { rows } = await pool.query<{ n: number }>("select count(*)::int as n from posts");
  await pool.end();

  if (rows[0].n > 0) {
    console.log(`[deploy-db] ${rows[0].n} posts already in the database, skipping seed.`);
    return;
  }
  console.log("[deploy-db] Database has no posts yet, loading /content…");
  execSync("npx tsx scripts/seed.ts", { stdio: "inherit" });
}

main().catch((e) => {
  console.error("[deploy-db] failed:", e);
  process.exit(1);
});
