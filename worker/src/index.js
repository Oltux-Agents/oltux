import { AGENTS, bySlug, publicAgent, MODELS, TYPICAL_RUN, PLATFORM_FEE } from "./agents.js";
import { runAgent, split, looksLikeExtraction, providerOf, cleanKey } from "./run.js";

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", ...headers },
  });

const today = () => new Date().toISOString().slice(0, 10);
const hour = () => new Date().toISOString().slice(0, 13);

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

const getJSON = async (env, k, fallback) => {
  const v = await env.KV.get(k);
  return v ? JSON.parse(v) : fallback;
};
const putJSON = (env, k, v, ttl) => env.KV.put(k, JSON.stringify(v), ttl ? { expirationTtl: ttl } : undefined);

async function statsFor(env, slug) {
  const s = await getJSON(env, `stats:${slug}`, { total: 0, days: {}, buyers: 0, repeat: 0, refunds: 0, paid: 0 });
  return {
    runsToday: s.days[today()] || 0,
    bestDay: Math.max(0, ...Object.values(s.days)),
    runsTotal: s.total,
    buyers: s.buyers,
    repeatBuyers: s.repeat,
    paidRuns: s.paid,
    refundRate: s.paid ? s.refunds / s.paid : null,
  };
}

async function bumpStats(env, slug, visitor) {
  const s = await getJSON(env, `stats:${slug}`, { total: 0, days: {}, buyers: 0, repeat: 0, refunds: 0, paid: 0 });
  s.total += 1;
  s.days[today()] = (s.days[today()] || 0) + 1;
  for (const d of Object.keys(s.days)) if (d < new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)) delete s.days[d];
  const seenKey = `seen:${slug}:${visitor}`;
  const seen = Number((await env.KV.get(seenKey)) || 0);
  if (seen === 0) s.buyers += 1;
  if (seen === 1) s.repeat += 1;
  await env.KV.put(seenKey, String(seen + 1));
  await putJSON(env, `stats:${slug}`, s);
}

function visitorFrom(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)ox_v=([a-f0-9-]{36})/);
  return m ? { id: m[1], fresh: false } : { id: crypto.randomUUID(), fresh: true };
}

async function handleRun(req, env, slug) {
  const agent = bySlug[slug];
  if (!agent) return json({ error: "not_found" }, 404);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const question = String(body.question || "").trim();
  if (question.length < 8) return json({ error: "question_too_short", message: "Ask a full question about your own case." }, 400);
  if (question.length > 4000) return json({ error: "question_too_long", message: "Keep the question under 4,000 characters." }, 400);

  const v = visitorFrom(req);
  const setCookie = v.fresh ? { "set-cookie": `ox_v=${v.id}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly` } : {};
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const ipHash = await sha(`${env.SALT || "oltux"}:${ip}`);

  if (looksLikeExtraction(question)) {
    return json(
      {
        error: "extraction_refused",
        message: "This agent sells answers, not its notes. Ask about your own case and it will apply the method to it. Nothing was charged.",
      },
      422,
      setCookie,
    );
  }

  const freeKeys = [`free:${slug}:v:${v.id}`, `free:${slug}:ip:${ipHash}`];
  const used = await Promise.all(freeKeys.map((k) => env.KV.get(k)));
  if (used.some(Boolean)) {
    return json(
      {
        error: "free_run_used",
        message: "Your free run of this agent is used. Paid runs open when the split contract is live on Robinhood Chain.",
        receipt: used.find(Boolean),
      },
      402,
      setCookie,
    );
  }

  const hourKey = `rl:${ipHash}:${hour()}`;
  const hourly = Number((await env.KV.get(hourKey)) || 0);
  if (hourly >= Number(env.RUNS_PER_IP_HOUR || 8)) return json({ error: "rate_limited", message: "Too many runs from this network in the last hour. Try again later." }, 429, setCookie);
  const dayKey = `budget:${today()}`;
  const daily = Number((await env.KV.get(dayKey)) || 0);
  if (daily >= Number(env.FREE_RUNS_PER_DAY || 1500)) return json({ error: "daily_budget", message: "Today's free runs are used up. They reset at 00:00 UTC." }, 429, setCookie);

  if (!env.LLM_API_KEY) return json({ error: "model_not_configured", message: "The model is not connected on this server yet, so no answer can be generated." }, 503, setCookie);

  let out;
  try {
    out = await runAgent(env, agent, question);
  } catch (e) {
    const code = /^llm_\d{3}$/.test(e.message) ? e.message : "llm_network";
    return json({ error: "model_error", code, detail: e.detail || undefined, message: "The model did not answer. Nothing was charged; your free run is still available." }, 502, setCookie);
  }

  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const receipt = {
    id,
    agent: slug,
    agentTitle: agent.title,
    author: agent.author,
    at: new Date().toISOString(),
    model: out.model,
    tokens: out.usage,
    ...split(agent.price, out.model, out.usage),
    paidBy: "OLTUX",
    kind: "free_first_run",
    tx: null,
    withheld: !!out.guard.withheld,
  };
  await putJSON(env, `receipt:${id}`, receipt);
  await Promise.all(freeKeys.map((k) => env.KV.put(k, id)));
  await env.KV.put(hourKey, String(hourly + 1), { expirationTtl: 7200 });
  await env.KV.put(dayKey, String(daily + 1), { expirationTtl: 172800 });
  await bumpStats(env, slug, v.id);
  const ledger = await getJSON(env, "ledger:free", []);
  ledger.unshift(receipt);
  await putJSON(env, "ledger:free", ledger.slice(0, 200));

  return json({ answer: out.answer, guard: out.guard, receipt }, 200, setCookie);
}

async function handleApi(req, env, url) {
  const p = url.pathname.replace(/\/+$/, "");
  if (req.method === "OPTIONS") return new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" } });

  if (p === "/v1/health") {
    const k = cleanKey(env);
    const keyShape = k ? { length: k.length, whitespace: /\s/.test(k), nonAscii: /[^\x20-\x7e]/.test(k), prefixOk: /^sk-/.test(k) } : null;
    return json({ ok: true, model: !!k, provider: providerOf(env), keyShape, splitContract: env.SPLIT_CONTRACT || null });
  }

  if (p === "/v1/agents") {
    const list = await Promise.all(AGENTS.map(async (a) => ({ ...publicAgent(a), stats: await statsFor(env, a.slug) })));
    return json({ agents: list });
  }

  let m = p.match(/^\/v1\/agents\/([a-z0-9-]+)$/);
  if (m) {
    const a = bySlug[m[1]];
    if (!a) return json({ error: "not_found" }, 404);
    return json({ ...publicAgent(a), stats: await statsFor(env, a.slug) });
  }

  m = p.match(/^\/v1\/agents\/([a-z0-9-]+)\/run$/);
  if (m) {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return handleRun(req, env, m[1]);
  }

  m = p.match(/^\/v1\/receipts\/([a-f0-9]{16})$/);
  if (m) {
    const r = await getJSON(env, `receipt:${m[1]}`, null);
    return r ? json(r) : json({ error: "not_found" }, 404);
  }

  if (p === "/v1/ledger") {
    const free = await getJSON(env, "ledger:free", []);
    const slug = url.searchParams.get("agent");
    const author = url.searchParams.get("author");
    const rows = free.filter((r) => (!slug || r.agent === slug) && (!author || r.author === author));
    const sum = (k) => Math.round(rows.reduce((s, r) => s + r[k], 0) * 1e6) / 1e6;
    return json({
      paid: [],
      paidNote: "Paid runs settle through the split contract, which is not deployed yet.",
      free: rows,
      totals: { runs: rows.length, price: sum("price"), modelCost: sum("modelCost"), platformFee: sum("platformFee"), authorShare: sum("authorShare") },
    });
  }

  if (p === "/v1/models") return json({ models: MODELS, typicalRun: TYPICAL_RUN, platformFee: PLATFORM_FEE, pricesAsOf: "2026-12" });

  if (p === "/v1/token") {
    return json({
      ca: env.TOKEN_CA || null,
      buybackBurn: env.BUYBACK_BURN ? await burnerState(env) : null,
    });
  }

  return json({ error: "not_found" }, 404);
}

const RPCS = [
  "https://robinhood-rpc.publicnode.com",
  "https://robinhood.drpc.org",
  "https://rpc.mainnet.chain.robinhood.com",
  "https://robinhood.rpc.blxrbdn.com",
];

async function burnerState(env) {
  const address = env.BUYBACK_BURN;
  const out = { address, burnBps: 2000, devBps: 8000, verified: `https://repo.sourcify.dev/4663/${address}`, token: null, bound: null };
  const rpcs = [env.CHAIN_RPC, ...RPCS].filter(Boolean);
  for (const rpc of rpcs) {
    try {
      const r = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: address, data: "0xfc0c546a" }, "latest"] }),
        signal: AbortSignal.timeout(3000),
      });
      const res = (await r.json()).result;
      if (typeof res === "string" && res.length >= 66) {
        const token = "0x" + res.slice(-40);
        out.bound = !/^0x0{40}$/.test(token);
        out.token = out.bound ? token : null;
        return out;
      }
    } catch {}
  }
  return out;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/v1/")) return handleApi(req, env, url);
    return env.ASSETS.fetch(req);
  },
};
