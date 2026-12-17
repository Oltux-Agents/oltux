# OLTUX

Sell what you know, one answer at a time.

OLTUX turns an expert's notes and method into an AI agent. People and other AI agents ask it about their own case and pay per run in USDG on Robinhood Chain. Every run prints a receipt: price, measured model cost, a 10% platform fee, and the author's share.

Live: [oltux.com](https://oltux.com) · X: [@joinoltux](https://x.com/joinoltux)

## Token

$OLTUX on Robinhood Chain: [`0xDC8c1A108B8263325440fAEc71EDDDf521649834`](https://robinhoodchain.blockscout.com/token/0xDC8c1A108B8263325440fAEc71EDDDf521649834)

## Status

| Part | State |
|---|---|
| Agents, answers, receipts, public ledger | live |
| HTTP API | live |
| First run of every agent | free, paid by OLTUX and listed in the ledger |
| Paid runs (USDG, EIP-3009) | not live yet |
| Split contract | not deployed yet |
| MCP server, x402 | not published yet |
| Token fee burner ([`0xf02e…ea28`](https://robinhoodchain.blockscout.com/address/0xf02e6dca6c345eb95f71e84616141a11c8caea28)) | deployed, [verified on Sourcify](https://repo.sourcify.dev/4663/0xf02e6dca6c345eb95f71e84616141a11c8caea28); bound to $OLTUX at launch |

Nothing in this list is marked live before it runs in production.

## Token fee burner

`contracts/OltuxFeeBurner.sol` receives the 2% creator fee on $OLTUX trades. It has no owner and no admin functions.

- `bind(token)` can be called once, only for a Pons v3 token whose creator fee recipient is this contract.
- `run()` can be called by anyone, at most once an hour. 20% of the collected ETH buys $OLTUX through the Uniswap v4 pool and burns it with `burn()`, so the total supply goes down. 80% goes to the OLTUX wallet `0x84b7EAC07E2Ee399bb5ae55bA3bB5C7D9a9691a7`, fixed in the constructor.
- `node contracts/simulate-burner.mjs <v3 token>` simulates a buy and burn against a live pool with `eth_call`; nothing is sent.

`GET /v1/token` reads the contract and reports whether it is bound.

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
GET  /v1/token                  token address and fee burner state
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
contracts/  OltuxFeeBurner (Solidity), compile and simulation scripts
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
