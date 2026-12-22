import { createServer } from "node:http";
import { createApp } from "./app";
import { createDatabase } from "./db";

const db = createDatabase();
const app = createApp(db);
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
const server = createServer(app);

server.listen(port, host, () => {
  console.log(`RUZDEV API listening on http://${host}:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
