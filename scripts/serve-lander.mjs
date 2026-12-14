// Serves lander/ on http://localhost:3200, a different address from the app, to test the embed the way it runs live.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
createServer(async (req, res) => {
  if (new URL(req.url, "http://x").pathname !== "/") { res.writeHead(404).end(); return; }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(await readFile("lander/index.html"));
}).listen(3200, () => console.log("Lander on http://localhost:3200"));
