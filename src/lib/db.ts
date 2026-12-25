import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Kept on globalThis so a code change during development reuses the connection.
const kept = globalThis as unknown as { db?: PrismaClient };

/** Connections to keep open. Add `connection_limit` to the address to change it. */
function connectionLimit(address: string): number {
  return Number(URL.parse(address)?.searchParams.get("connection_limit")) || 5;
}

export function db(): PrismaClient {
  const connectionString = process.env.DATABASE_URL ?? "";
  return (kept.db ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: connectionLimit(connectionString) }),
  }));
}
