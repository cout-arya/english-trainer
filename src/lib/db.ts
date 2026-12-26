import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Kept on globalThis so a code change during development reuses the connection.
const kept = globalThis as unknown as { db?: PrismaClient };

/** Connections to keep open. Add `connection_limit` to the address to change it. */
function connectionLimit(address: string): number {
  return Number(URL.parse(address)?.searchParams.get("connection_limit")) || 5;
}

/**
 * Neon's address says "require", which this driver already treats as the
 * strictest check. Saying so plainly stops a long warning at every start.
 */
const strict = (address: string) => address.replace(/([?&]sslmode=)(?:require|prefer|verify-ca)\b/, "$1verify-full");

export function db(): PrismaClient {
  const connectionString = strict(process.env.DATABASE_URL ?? "");
  return (kept.db ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: connectionLimit(connectionString),
      // Connecting to a distant database can take over a second, so connections
      // stay open between answers in a talk, and dead ones are noticed.
      idleTimeoutMillis: 4 * 60_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    }),
  }));
}
