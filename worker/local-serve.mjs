// Serves ../site and the worker API from Node on http://127.0.0.1:8797, with an in-memory KV.
// The model key is read from the LLM_API_KEY environment variable only (LLM_PROVIDER=openai|anthropic).
// node oltux/worker/local-serve.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import worker from "./src/index.js";

const PORT = Number(process.env.PORT || 8797);

// MOCK_LLM=1: local layout testing only, never deployed. Returns a canned answer instead of calling a model.
if (process.env.MOCK_LLM === "1") {
  process.env.LLM_API_KEY = "mock";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (!String(url).includes("api.openai.com")) return realFetch(url, init);
    const content = "## What a first-time visitor sees\nA headline that could belong to any tool. Nothing says what it does.\n\n## Fix first\n1. **Name the outcome.** Replace the headline with what changes for the reader.\n2. **Say how, in one line.** The subheadline should name the product and the reader.\n3. **One button.** `Start a free trial` instead of `Get started`.\n\n| Before | After |\n|---|---|\n| The future of team collaboration | Standups your team reads in 2 minutes |";
    return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 3120, completion_tokens: 164 } }), { status: 200 });
  };
}
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "site");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
const store = new Map();
const env = {
  KV: { get: async (k) => store.get(k) ?? null, put: async (k, v) => void store.set(k, v) },
  LLM_PROVIDER: process.env.LLM_PROVIDER || "openai",
  LLM_API_KEY: process.env.LLM_API_KEY || "",
  RUNS_PER_IP_HOUR: process.env.RUNS_PER_IP_HOUR || "50",
  ASSETS: {
    fetch: async (req) => {
      let p = decodeURIComponent(new URL(req.url).pathname);
      if (p.endsWith("/")) p += "index.html";
      else if (!path.extname(p)) p += "/index.html";
      const f = path.join(SITE, p);
      if (!f.startsWith(SITE) || !fs.existsSync(f)) return new Response(fs.readFileSync(path.join(SITE, "404.html")), { status: 404, headers: { "content-type": TYPES[".html"] } });
      return new Response(fs.readFileSync(f), { headers: { "content-type": TYPES[path.extname(f)] || "application/octet-stream" } });
    },
  },
};

http
  .createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const r = await worker.fetch(new Request(`http://127.0.0.1:${PORT}${req.url}`, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body }), env, { waitUntil: () => {} });
    const out = {};
    r.headers.forEach((v, k) => (out[k] = v));
    res.writeHead(r.status, out);
    res.end(Buffer.from(await r.arrayBuffer()));
  })
  .listen(PORT, "127.0.0.1", () => console.log(`serving http://127.0.0.1:${PORT} · model ${env.LLM_API_KEY ? "connected" : "NOT connected (set LLM_API_KEY)"}`));
