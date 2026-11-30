import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { parse } from "dotenv";

// Test runner only: never changes environment files, database credentials or the database schema.
const development = parse(await readFile(".env.development"));
const accounts = parse(await readFile(".env.e2e.local"));
const url = new URL(development.POSTGRES_DATABASE_URL);
if (
  development.POSTGRES_ENVIRONMENT !== "local" ||
  !["127.0.0.1", "localhost"].includes(url.hostname) ||
  url.pathname !== "/feline_blog_dev"
)
  throw new Error("Only the local development database is allowed");
let userId = "";
const live = process.env.AGENT_LIVE_E2E === "true";
if (live) {
  process.env.POSTGRES_DATABASE_URL = development.POSTGRES_DATABASE_URL;
  process.env.POSTGRES_ENVIRONMENT = "local";
  const { default: db } = await import("../../src/db/postgres/runtime");
  try {
    const user = await db.user.findUnique({
      where: { email: accounts.E2E_USER_EMAIL },
      select: { id: true },
    });
    if (!user) throw new Error("Local E2E account is unavailable");
    userId = user.id;
  } catch (error) {
    console.error(
      JSON.stringify({
        phase: "local-agent",
        status: "failed",
        code: typeof error === "object" && error && "code" in error ? error.code : "configuration",
      })
    );
    process.exitCode = 1;
    throw new Error("Cannot start the local agent verification server");
  } finally {
    await db.$disconnect();
  }
}
const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Run through pnpm exec tsx");
const env = {
  ...process.env,
  PORT: "3112",
  ASSISTANT_ENABLED: String(live),
  ASSISTANT_ALLOWED_USER_IDS: userId,
  ASSISTANT_COMPATIBILITY_VERIFIED: development.MINIMAX_MODEL || "MiniMax-M2.7",
  MINIMAX_BASE_URL: development.MINIMAX_BASE_URL || "https://api.minimaxi.com/anthropic/v1",
};
// The normal dev command loads and verifies local DB configuration itself.
for (const name of Object.keys(development))
  if (name.startsWith("POSTGRES_") || name.startsWith("DATABASE_"))
    delete env[name as keyof typeof env];
const child = spawn(process.execPath, [pnpm, "dev"], { env, stdio: "inherit", windowsHide: true });
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
