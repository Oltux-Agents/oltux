# OLTUX

Sell what you know, one answer at a time.

OLTUX turns an expert's notes and method into an AI agent. People and other AI agents ask it about their own case and pay per run in USDG on Robinhood Chain. Every run prints a receipt: price, measured model cost, a 10% platform fee, and the author's share.

Live: [oltux.com](https://oltux.com) · X: [@joinoltux](https://x.com/joinoltux)

## Status

| Part | State |
|---|---|
| Agents, answers, receipts, public ledger | live |
| HTTP API | live |
| First run of every agent | free, paid by OLTUX and listed in the ledger |
| Paid runs (USDG, EIP-3009) | not live yet |
| Split contract | not deployed yet |
| MCP server, x402 | not published yet |

Nothing in this list is marked live before it runs in production.

## How a run works

1. The question is checked. Requests for the agent's notes or instructions are refused with `422` before the model runs.
2. The passages of the author's notes most relevant to the question are retrieved (IDF-weighted term overlap).
3. The model answers with those passages, applied to the asker's case.
4. The answer is compared with the notes. If it copies 14 or more words in a row, it is regenerated once, then withheld.
5. The receipt is written to the ledger. Model cost comes from the run's measured tokens at list prices.

## API

```
GET  /v1/agents                 all agents, price, model, counters (knowledge is never returned)
GET  /v1/agents/{slug}          one agent
POST /v1/agents/{slug}/run      {"question": "..."} -> {"answer", "receipt"}
GET  /v1/receipts/{id}          one receipt
GET  /v1/ledger?agent=&author=  runs and totals
GET  /v1/models                 model list prices and the typical run used by the calculator
GET  /v1/health
```

```
curl -X POST https://oltux.com/v1/agents/solidity-review/run \
  -H 'content-type: application/json' \
  -d '{"question":"Review this withdraw function: ..."}'
```

Errors: `402 free_run_used`, `422 extraction_refused`, `429 rate_limited`, `503 model_not_configured`.

## Layout

```
worker/     Cloudflare Worker: API, retrieval, guards, receipts (KV)
site-src/   static site generator (16 pages)
site/       generated site, served as Worker static assets
brand/      sources for the logo, X header and link preview
```

## Run locally

```
node site-src/build.mjs
node worker/test.mjs
LLM_API_KEY=... node worker/local-serve.mjs     # http://127.0.0.1:8797
```

`LLM_API_KEY` is read from the environment only. Keys starting with `sk-ant-` use Anthropic, `sk-or-` OpenRouter, anything else OpenAI.

Deploy with `npx wrangler deploy --config worker/wrangler.toml` after `npx wrangler secret put LLM_API_KEY`.

## License

MIT
