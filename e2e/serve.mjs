import { spawn, spawnSync } from "node:child_process";
import { startDatabase } from "../tests/database.mjs";

/**
 * Builds the app and starts it twice for the browser tests: without accounts on
 * port 3100, and with accounts and an empty test database on port 3101.
 */
const next = "node_modules/next/dist/bin/next";
const run = (args, env) => ({ stdio: "inherit", env: { ...process.env, ...env }, args });

// Set even when empty, so that nothing is read from the owner's .env.local.
const base = {
  AZURE_SPEECH_KEY: "test", AZURE_SPEECH_REGION: "test",
  DATABASE_URL: "", BETTER_AUTH_SECRET: "", BETTER_AUTH_URL: "",
  GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", ALLOWED_EMAILS: "",
};

if (!process.env.SKIP_BUILD) {
  for (const args of [["node_modules/prisma/build/index.js", "generate"], [next, "build"]]) {
    const { status } = spawnSync(process.execPath, args, run(args, base));
    if (status) process.exit(status);
  }
}

const database = await startDatabase(54329);
const servers = [
  [3100, base],
  [3101, {
    ...base,
    DATABASE_URL: database.url,
    BETTER_AUTH_SECRET: "a-secret-used-only-by-these-tests-0123456789",
    BETTER_AUTH_URL: "http://localhost:3101",
    GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: "test-secret",
    ALLOWED_EMAILS: "asha@example.com,ravi@example.com",
  }],
].map(([port, env]) => {
  const args = [next, "start", "-p", String(port)];
  return spawn(process.execPath, args, run(args, env));
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    servers.forEach((server) => server.kill());
    process.exit(0);
  });
}
