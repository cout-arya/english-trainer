import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Kept on globalThis so a code change during development reuses the connection.
const kept = globalThis as unknown as { db?: PrismaClient };

export function db(): PrismaClient {
  return (kept.db ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 }),
  }));
}
