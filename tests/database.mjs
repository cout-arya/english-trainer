import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

/** Starts an empty Postgres inside this process, with every migration applied. */
export async function startDatabase(port = 0) {
  const db = await PGlite.create();
  const folder = path.resolve(import.meta.dirname, "../prisma/migrations");
  for (const entry of readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    await db.exec(readFileSync(path.join(folder, entry.name, "migration.sql"), "utf8"));
  }
  const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 20 });
  await server.start();
  const address = server.getServerConn();
  return {
    url: `postgresql://postgres@${address}/postgres?sslmode=disable`,
    stop: async () => {
      await server.stop();
      await db.close();
    },
  };
}
