import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// The Prisma command line does not read .env.local by itself.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Neon's shared "-pooler" address cannot run migrations, so use the direct one.
    url: (process.env.DATABASE_URL ?? "").replace("-pooler.", "."),
  },
});
