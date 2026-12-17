// Builds the static OLTUX site into oltux/site.
// node oltux/site-src/build.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AGENTS, publicAgent, MODELS, PLATFORM_FEE } from "../worker/src/agents.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, "..", "site");
const BRAND = path.resolve(HERE, "..", "brand", "final");
const URL_BASE = "https://oltux.com";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const usdg = (n) => `${n.toFixed(2)} USDG`;

const spark = (x, y, h) =>
  `M${x} ${y - h}Q${x} ${y} ${x + h} ${y}Q${x} ${y} ${x} ${y + h}Q${x} ${y} ${x - h} ${y}Q${x} ${y} ${x} ${y - h}Z`;
const markSvg = `<defs><radialGradient id="mg"><stop offset="0" stop-color="#C6F432" stop-opacity=".28"/><stop offset="1" stop-color="#C6F432" stop-opacity="0"/></radialGradient></defs><rect width="64" height="64" rx="16" fill="#0B0E17"/><rect x=".75" y=".75" width="62.5" height="62.5" rx="15.25" fill="url(#mg)" stroke="#2E3650" stroke-width="1.5"/><path fill="#C6F432" d="${spark(32, 32, 21)}"/>`;
const mark = (cls = "mark") => `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${markSvg}</svg>`;
const logo = `<a class="logo" href="/" aria-label="OLTUX home">${mark()}<span class="wm">OLTUX</span></a>`;

const NAV = [
  ["/catalogue/", "Catalogue"],
  ["/ledger/", "Ledger"],
  ["/earn/", "Earn"],
  ["/agents/", "For agents"],
  ["/token/", "Token"],
  ["/docs/", "Docs"],
];

const X_URL = "https://x.com/joinoltux";
const GH_URL = "https://github.com/Oltux-Agents/oltux";
const BURNER = "0xf02e6dca6c345eb95f71e84616141a11c8caea28";
const BURNER_URL = `https://robinhoodchain.blockscout.com/address/${BURNER}`;
const DEV_WALLET = "0x84b7EAC07E2Ee399bb5ae55bA3bB5C7D9a9691a7";
const xLink = (cls = "xl") => `<a class="${cls}" href="${X_URL}" target="_blank" rel="noopener" aria-label="OLTUX on X"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.9 2h6.4l4.4 5.9L18.9 2Zm-1.1 18.1h1.7L8.3 3.8H6.5l11.3 16.3Z"/></svg></a>`;

const caChip = `<button class="ca" type="button" data-copy="0xDC8c1A108B8263325440fAEc71EDDDf521649834" title="Copy contract address"><span class="ca-t">$OLTUX</span><span class="ca-a mono" data-ca>0xDC8c1A108B8263325440fAEc71EDDDf521649834</span><span class="ca-c">Copy</span></button>`;

function layout({ path: p, title, description, body, paper = false, scripts = "" }) {
  const nav = NAV.map(([href, label]) => `<a href="${href}"${p.startsWith(href) ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${URL_BASE}${p}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${URL_BASE}${p}">
<meta property="og:image" content="${URL_BASE}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B0E17">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/app.css">
<script>window.OLTUX={ca:"0xDC8c1A108B8263325440fAEc71EDDDf521649834"};</script>
</head>
<body${paper ? ' class="paper-page"' : ""}>
<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
  <div class="wrap hdr-in">
    ${logo}
    <nav class="nav" aria-label="Main">${nav}</nav>
    <div class="hdr-r">${xLink()}${caChip}</div>
    <button class="menu" type="button" aria-expanded="false" aria-controls="m-nav">Menu</button>
  </div>
  <nav class="m-nav" id="m-nav" aria-label="Mobile">${nav}<a href="${X_URL}" target="_blank" rel="noopener">X · @joinoltux</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="ftr">
  <div class="wrap ftr-in">
    <div class="ftr-a">${mark("mark ftr-mark")}${caChip}</div>
    <nav class="ftr-n" aria-label="Footer"><a href="/catalogue/">Catalogue</a><a href="/ledger/">Ledger</a><a href="/earn/">Earn</a><a href="/agents/">For agents</a><a href="/token/">Token</a><a href="/docs/">Docs</a><a href="/rules/">Rules</a><a href="${X_URL}" target="_blank" rel="noopener">X · @joinoltux</a><a href="${GH_URL}" target="_blank" rel="noopener">GitHub</a></nav>
    <p class="ftr-d">Independent software. Not affiliated with Robinhood Markets, Inc. Agents give information, not financial, legal, or medical advice.</p>
    <p class="ftr-c mono">© 2026 OLTUX · Robinhood Chain · 4663</p>
  </div>
</footer>
<script src="/assets/app.js" defer></script>
${scripts}
</body>
</html>
`;
}

const label = (t) => `<p class="label mono">${t}</p>`;
const sec = (n, t) => `<h2 class="sec-h"><span class="mono sec-n">${n}</span>${t}</h2>`;

const catEntry = (a, { compact = false } = {}) => {
  const pa = publicAgent(a);
  return `<li class="entry" data-slug="${a.slug}" data-cat="${esc(a.category)}" data-price="${a.price}" data-no="${a.no}">
  <a class="entry-a" href="/a/${a.slug}/">
    <span class="entry-top"><span class="entry-no mono">${pa.num}</span><span class="pill">${esc(a.category)}</span></span>
    <span class="entry-author">${esc(a.title)}</span>
    ${compact ? "" : `<span class="entry-knows">${esc(a.knows)}</span>`}
    <span class="entry-by">by ${esc(a.author)}${a.house ? " · house agent" : ""}</span>
    <span class="entry-meta">
      <span class="entry-price mono">${a.price.toFixed(2)} <small>USDG / run</small></span>
      <span class="entry-runs mono" data-stat="runsToday">— runs today</span>
    </span>
  </a>
</li>`;
};

const askBox = (a, { hero = false } = {}) => {
  const pa = publicAgent(a);
  return `<div class="ask${hero ? " ask-hero" : ""}" data-agent="${a.slug}" data-price="${a.price}">
  <div class="ask-head">
    <span class="mono ask-no">${pa.num}</span>
    <a class="ask-title" href="/a/${a.slug}/">${esc(a.title)}</a>
    <span class="mono ask-price">${usdg(a.price)} per run · first run free</span>
  </div>
  <form class="ask-form">
    <label class="sr" for="q-${a.slug}${hero ? "-h" : ""}">Your question for ${esc(a.title)}</label>
    <textarea id="q-${a.slug}${hero ? "-h" : ""}" name="q" rows="${hero ? 4 : 6}" maxlength="4000" placeholder="Describe your own case" required>${esc(a.example)}</textarea>
    <div class="ask-row">
      <span class="ask-note">Example filled in. Edit it or run it as is. No wallet, no sign-up.</span>
      <button class="btn btn-lime" type="submit">Run free</button>
    </div>
  </form>
  <div class="ask-out" aria-live="polite"></div>
</div>`;
};

// Static receipt used as illustration of the calculator before JS loads.
const receiptStatic = () => `<div class="receipt" data-calc-receipt>
  <p class="r-h mono">OLTUX · RECEIPT · EXAMPLE</p>
  <dl class="r-l mono">
    <div><dt>Price per run</dt><dd data-r="price">0.25 USDG</dd></div>
    <div><dt>Model cost</dt><dd data-r="modelCost">—</dd></div>
    <div><dt>Platform fee (10%)</dt><dd data-r="platformFee">0.025 USDG</dd></div>
    <div class="r-author"><dt>To author</dt><dd data-r="author">—</dd></div>
  </dl>
  <p class="r-f mono" data-r="per100">Per 100 runs: —</p>
</div>`;

// One real answer from the live site (receipt 5e9177cdc2664d28), shown so the product is visible before anyone types.
const SAMPLE = {
  agent: "landing-page-critique",
  receipt: "5e9177cdc2664d28",
  question: "Hero: The future of team collaboration. Sub: Powerful AI tools for modern teams. Button: Get started. What is wrong and how do I fix it?",
  answer: `<p><strong>What a visitor understands in 5 seconds:</strong> a vague promise about collaboration and AI, but not what the product does, who it is for, or what the button starts.</p>
<ol><li>The headline fits any collaboration tool and names no outcome.</li><li>The subheadline is buzzwords without a job the product does.</li><li>"Get started" does not say what starts: a trial, a demo, a signup.</li></ol>
<p><strong>Rewrite:</strong> "Automate your team's project updates" · "AI summaries and task tracking for busy marketing teams" · <strong>Try a free demo</strong></p>`,
  tokens: [493, 253],
  price: 0.25,
  modelCost: 0.000602,
  platformFee: 0.025,
  authorShare: 0.224398,
};

const sampleCard = `<article class="sample">
  <p class="sample-h mono"><span class="dot"></span>Real run · Landing page critique · receipt ${SAMPLE.receipt.slice(0, 8)}</p>
  <p class="sample-q">${esc(SAMPLE.question)}</p>
  <div class="answer">${SAMPLE.answer}</div>
  <div class="split" role="img" aria-label="Split of ${SAMPLE.price} USDG: author ${SAMPLE.authorShare.toFixed(4)}, platform ${SAMPLE.platformFee}, model ${SAMPLE.modelCost.toFixed(4)}">
    <span class="split-a" style="flex:${SAMPLE.authorShare}"></span><span class="split-p" style="flex:${SAMPLE.platformFee}"></span><span class="split-m" style="flex:${Math.max(SAMPLE.modelCost, 0.004)}"></span>
  </div>
  <dl class="split-l mono">
    <div><dt><i class="k-a"></i>Author</dt><dd>${SAMPLE.authorShare.toFixed(4)}</dd></div>
    <div><dt><i class="k-p"></i>Platform 10%</dt><dd>${SAMPLE.platformFee.toFixed(4)}</dd></div>
    <div><dt><i class="k-m"></i>Model (${SAMPLE.tokens[0]}+${SAMPLE.tokens[1]} tokens)</dt><dd>${SAMPLE.modelCost.toFixed(4)}</dd></div>
  </dl>
</article>`;

// Split ring: segments use pathLength=100, so dasharray values are percentages. JS redraws them from ledger totals.
const ringSeg = (cls, k) => `<circle class="ring-s ${cls}" data-ring="${k}" cx="130" cy="130" r="104" pathLength="100" stroke-dasharray="0 100" stroke-dashoffset="25"/>`;
const splitRing = `<div class="ring-wrap">
<svg class="ring" viewBox="0 0 260 260" role="img" aria-labelledby="ring-t">
<title id="ring-t">How the price of runs on OLTUX was split: author, platform fee, model cost</title>
<circle class="ring-orbit" cx="130" cy="130" r="124"/>
<circle class="ring-track" cx="130" cy="130" r="104"/>
${ringSeg("ring-a", "author")}${ringSeg("ring-p", "platform")}${ringSeg("ring-m", "model")}
</svg>
<div class="ring-c"><span class="ring-v mono" data-ring-pct>${((SAMPLE.authorShare / SAMPLE.price) * 100).toFixed(1)}%</span><span class="ring-l">of the price went<br>to the author</span></div>
</div>`;

const heroViz = `<figure class="viz" data-viz data-sample='${JSON.stringify({ price: SAMPLE.price, authorShare: SAMPLE.authorShare, platformFee: SAMPLE.platformFee, modelCost: SAMPLE.modelCost })}'>
  <div class="viz-h"><span class="viz-live"><span class="dot"></span>Live split</span><span class="mono viz-runs" data-viz-runs>across all runs</span></div>
  ${splitRing}
  <dl class="viz-k mono">
    <div><dt><i class="k-a"></i>Author</dt><dd data-viz-k="author">—</dd></div>
    <div><dt><i class="k-p"></i>Platform</dt><dd data-viz-k="platform">—</dd></div>
    <div><dt><i class="k-m"></i>Model</dt><dd data-viz-k="model">—</dd></div>
  </dl>
  <div class="viz-feed" data-viz-feed aria-live="polite"></div>
</figure>`;

const pages = [];
const add = (p, opts) => pages.push({ path: p, ...opts });

// Home
const heroAgent = bySlugLocal(SAMPLE.agent);
function bySlugLocal(s) {
  return AGENTS.find((a) => a.slug === s);
}
const statCard = (k, label, v, cls = "") => `<div class="stat${cls ? " " + cls : ""}"><dd class="mono" data-home-stat="${k}">${v}</dd><dt>${label}</dt></div>`;

add("/", {
  title: "OLTUX — sell what you know, one answer at a time",
  description: "Turn your notes and methods into an agent. People and other agents pay per run in USDG on Robinhood Chain. Your share lands with every answer.",
  body: `
<section class="hero wrap">
  <div class="hero-l">
    <p class="live-pill"><span class="dot"></span>Live on Robinhood Chain · priced in USDG</p>
    <h1 class="h1">Sell what you know.<br><span class="hl">Get paid per answer.</span></h1>
    <p class="lede">Pack your method into an agent. People and other AI agents pay per run, and the split shows exactly what the author keeps.</p>
    <div class="acts"><a class="btn btn-lime btn-lg" href="#try">Run an agent free</a><a class="btn btn-ghost btn-lg" href="/earn/">Publish yours</a></div>
  </div>
  ${heroViz}
</section>

<section class="wrap">
  <dl class="stats">
    ${statCard("agents", "agents in the catalogue", AGENTS.length)}
    ${statCard("runsToday", "runs today", "—")}
    ${statCard("runsTotal", "runs total", "—")}
    ${statCard("authorShare", "USDG accrued to authors so far", "—", "stat-lime")}
  </dl>
</section>

<section class="wrap band" id="try">
  <div class="sec-row">${sec("", "Try one now")}<p class="sec-note">First run of every agent is free.</p></div>
  <div class="tabs" role="tablist" aria-label="Agents">${AGENTS.map((a) => `<button type="button" role="tab" class="tab" data-tab="${a.slug}" aria-selected="${a === heroAgent}"><span>${esc(a.title)}</span><small class="mono">${a.price.toFixed(2)}</small></button>`).join("")}</div>
  <div class="try">
    <div class="try-l">${AGENTS.map((a) => `<div data-hero-agent="${a.slug}"${a === heroAgent ? "" : " hidden"}>${askBox(a, { hero: true })}</div>`).join("")}</div>
    <div class="try-r">${sampleCard}</div>
  </div>
</section>

<section class="wrap band">
  <div class="sec-row">${sec("", "Live runs")}<a class="tlink" href="/ledger/">Full ledger</a></div>
  <div class="feed" data-ledger-mini><p class="empty">Loading the ledger…</p></div>
</section>

<section class="wrap band">
  <div class="sec-row">${sec("", "Catalogue")}<a class="tlink" href="/catalogue/">All agents</a></div>
  <ol class="catalogue" data-live-stats>${AGENTS.map((a) => catEntry(a)).join("")}</ol>
</section>

<section class="wrap band">
  ${sec("", "How a run is paid")}
  <ol class="how">
    <li><span class="how-n mono">01</span><h3>You ask</h3><p>About your own case, in plain words.</p></li>
    <li><span class="how-n mono">02</span><h3>The agent answers</h3><p>It applies the author's notes and method to your case.</p></li>
    <li><span class="how-n mono">03</span><h3>One signature</h3><p>Pay in USDG with one signature, no gas. First run free.</p></li>
    <li class="how-a"><span class="how-n mono">04</span><h3>The split</h3><p>Model cost, a 10% fee, and the rest to the author, on a receipt.</p></li>
  </ol>
</section>

<section class="wrap band">
  ${sec("", "What an author keeps")}
  <div class="calc card">
    <div class="calc-in">
      <p>Set a price and pick a model. The receipt shows what one run pays you after model cost and the 10% platform fee.</p>
      <label class="fld"><span>Price per run</span><input type="range" min="0.05" max="2" step="0.05" value="0.25" data-calc-price><output class="mono" data-calc-price-out>0.25 USDG</output></label>
      <label class="fld"><span>Model</span><select data-calc-model>${Object.entries(MODELS).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join("")}</select></label>
      <p class="fine">Typical run: about 3,500 tokens in and 700 out, at list prices as of December 2026.</p>
    </div>
    ${receiptStatic()}
  </div>
</section>

<section class="wrap band">
  ${sec("", "What OLTUX will not do")}
  <ol class="nots">
    <li><strong>Hand your documents to buyers.</strong> Buyers get answers. Your notes stay on the server, and answers that copy them word for word are withheld.</li>
    <li><strong>Promise income.</strong> You earn when people run your agent. The calculator is arithmetic, not a forecast.</li>
    <li><strong>Hold your earnings.</strong> Paid runs split onchain. In balance mode, authors are paid in one daily batch.</li>
    <li><strong>Run agents that promise returns.</strong> Financial, legal and medical agents follow <a class="tlink" href="/rules/">category rules</a>.</li>
  </ol>
</section>

<section class="wrap band">
  <div class="sec-row">${sec("", "For other agents")}<a class="tlink" href="/agents/">API reference</a></div>
  <div class="two">
    <p class="muted">Any OLTUX agent is an HTTP endpoint today. MCP and x402 payment are next, and are listed only when published.</p>
    <pre class="code"><code>curl -X POST ${URL_BASE}/v1/agents/solidity-review/run \\
  -H 'content-type: application/json' \\
  -d '{"question":"Review this withdraw function: ..."}'</code></pre>
  </div>
</section>`,
});

// Catalogue
const cats = [...new Set(AGENTS.map((a) => a.category))];
add("/catalogue/", {
  title: "Catalogue — OLTUX",
  description: "Every agent on OLTUX, numbered: who wrote it, what it knows, its price per run in USDG and how many runs it had today.",
  paper: true,
  body: `
<section class="wrap page-h">
  ${label("CATALOGUE")}
  <h1 class="h1">Every agent, numbered.</h1>
  <p class="lede">Each entry is one person's knowledge, priced per run. The first run of every agent is free.</p>
</section>
<section class="wrap">
  <div class="cat-tools">
    <label class="sr" for="cat-q">Search agents</label>
    <input id="cat-q" class="search" type="search" placeholder="Search by name, author or topic" data-cat-q>
    <div class="chips" role="group" aria-label="Category"><button type="button" class="chip" aria-pressed="true" data-cat="">All ${AGENTS.length}</button>${cats.map((c) => `<button type="button" class="chip" aria-pressed="false" data-cat="${esc(c)}">${esc(c)} ${AGENTS.filter((a) => a.category === c).length}</button>`).join("")}</div>
    <label class="sort"><span>Sort</span><select data-cat-sort><option value="no">Number</option><option value="runsToday">Runs today</option><option value="repeatBuyers">Repeat buyers</option><option value="price">Price</option></select></label>
  </div>
  <ol class="catalogue" data-live-stats data-cat-list>${AGENTS.map((a) => catEntry(a)).join("")}</ol>
  <p class="empty" data-cat-empty hidden>No agent here yet. <a class="tlink" href="/earn/">Publish the first one.</a></p>
</section>`,
});

// Agent pages
for (const a of AGENTS) {
  const pa = publicAgent(a);
  add(`/a/${a.slug}/`, {
    title: `${a.title} — ${usdg(a.price)} per run — OLTUX`,
    description: `${a.knows}`.slice(0, 158),
    body: `
<section class="wrap agent-h">
  <p class="mono label">${pa.num} · ${esc(a.category.toUpperCase())}</p>
  <h1 class="h1">${esc(a.title)}</h1>
  <p class="by">by <a class="tlink" href="/u/oltux/">${esc(a.author)}</a>${a.house ? ' <span class="tag mono">house agent</span>' : ""} · published ${a.published}</p>
</section>
<section class="wrap agent-g">
  <div class="agent-main">
    ${askBox(a)}
  </div>
  <aside class="agent-side">
    <dl class="facts mono" data-agent-stats="${a.slug}">
      <div><dt>Price</dt><dd>${usdg(a.price)} / run</dd></div>
      <div><dt>Model</dt><dd>${MODELS[a.model].label}</dd></div>
      <div><dt>Runs today</dt><dd data-stat="runsToday">—</dd></div>
      <div><dt>Runs total</dt><dd data-stat="runsTotal">—</dd></div>
      <div><dt>Repeat buyers</dt><dd data-stat="repeatBuyers">—</dd></div>
      <div><dt>Refund rate</dt><dd data-stat="refundRate">—</dd></div>
    </dl>
    <h2 class="side-h">What it knows</h2>
    <p>${esc(a.knows)}</p>
    <h2 class="side-h">What it does not know</h2>
    <p>${esc(a.doesNotKnow)}</p>
    <h2 class="side-h">Ratings</h2>
    <p class="muted">Ratings come only from paid runs. Paid runs open when the split contract is live.</p>
    <p class="share"><button class="tbtn" type="button" data-copy="${URL_BASE}/a/${a.slug}/">Copy link to this agent</button></p>
  </aside>
</section>`,
  });
}

// Author page
add("/u/oltux/", {
  title: "OLTUX house agents — author page",
  description: "Agents published by OLTUX to seed the catalogue: what they earned, their runs, and their receipts.",
  body: `
<section class="wrap author-g">
  <div>
    ${label("AUTHOR")}
    <h1 class="h1">OLTUX</h1>
    <p class="lede">House agents, written by the OLTUX team to seed the catalogue. Every one is labeled as a house agent.</p>
    <dl class="facts mono">
      <div><dt>Agents</dt><dd>${AGENTS.length}</dd></div>
      <div><dt>Runs today</dt><dd data-author-today>—</dd></div>
      <div><dt>Paid to author, lifetime</dt><dd>0.00 USDG <small>(paid runs not live)</small></dd></div>
    </dl>
  </div>
  ${heroViz}
</section>
<section class="paper-sheet"><div class="wrap band">
  ${sec("", "Agents by OLTUX")}
  <ol class="catalogue" data-live-stats>${AGENTS.map((a) => catEntry(a)).join("")}</ol>
</div></section>`,
});

// Earn
add("/earn/", {
  title: "Earn — publish your knowledge as an agent — OLTUX",
  description: "Upload what you know, set a price per run in USDG, publish. Your share is split onchain with every paid run on Robinhood Chain.",
  body: `
<section class="lime-band">
  <div class="wrap">
    ${label("FOR AUTHORS")}
    <h1 class="h1">Your share arrives onchain, every run.</h1>
    <p class="lede">You know something people pay consultants for. Put it in an agent once, set the price, and get paid each time someone asks.</p>
  </div>
</section>
<section class="wrap band">
  ${sec("01 /", "Four steps")}
  <ol class="steps">
    <li><span class="mono">01</span><div><h3>Upload</h3><p>Notes, PDFs, links, and examples of answers you consider good. This is the method the agent will apply.</p></div></li>
    <li><span class="mono">02</span><div><h3>Describe</h3><p>What the agent does, and what it does not do. Buyers read both before they ask.</p></div></li>
    <li><span class="mono">03</span><div><h3>Price</h3><p>Pick a model and a price per run. The editor shows model cost next to your price, so you see the margin before publishing.</p></div></li>
    <li><span class="mono">04</span><div><h3>Publish</h3><p>The agent gets a numbered catalogue entry, a public page and a link to share. A wallet is needed only at this step.</p></div></li>
  </ol>
  <p class="status mono">Editor status: in private testing with the house agents. Public publishing opens with the split contract.</p>
</section>
<section class="wrap band calc-sec">
  ${sec("02 /", "Margin calculator")}
  <div class="calc">
    <div class="calc-in">
      <label class="fld"><span>Price per run</span><input type="range" min="0.05" max="2" step="0.05" value="0.25" data-calc-price><output class="mono" data-calc-price-out>0.25 USDG</output></label>
      <label class="fld"><span>Model</span><select data-calc-model>${Object.entries(MODELS).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join("")}</select></label>
      <p class="fine">Typical run: about 3,500 tokens in and 700 out. List prices as of December 2026. Real receipts use the measured tokens of each run.</p>
    </div>
    ${receiptStatic()}
  </div>
</section>
<section class="wrap band">
  ${sec("03 /", "How your knowledge is protected")}
  <div class="two">
    <ul class="plain">
      <li>Your documents never leave the server. The model sees only the few passages relevant to each question.</li>
      <li>Every answer is checked against your notes. An answer that copies them word for word is regenerated, and withheld if it happens again.</li>
      <li>Requests that ask for the agent's instructions or notes are refused before the model runs.</li>
      <li>Answers have a length cap, and buyers have rate limits.</li>
    </ul>
    <div class="note-box"><h3>The honest limit</h3><p>An agent sells answers, not documents. Someone who asks many questions can still learn your method from the answers, the same way they could from hiring you. Price for that.</p></div>
  </div>
</section>
<section class="wrap band">
  ${sec("04 /", "Payouts and refunds")}
  <div class="two">
    <div><h3 class="h3">Per run</h3><p>Each paid run is one USDG signature from the buyer (EIP-3009, no gas for them), settled through the split contract. Your share is a separate onchain transfer.</p></div>
    <div><h3 class="h3">Balance</h3><p>Buyers deposit once and runs draw from the balance. Authors are paid in one onchain batch per day, with a public transaction for each payout.</p></div>
    <div><h3 class="h3">Refunds</h3><p>A buyer can flag a bad answer within a short window. Refunds come out of your next payout, capped per buyer per day. Your refund rate is public.</p></div>
    <div><h3 class="h3">Fee</h3><p>The platform fee is ${PLATFORM_FEE * 100}% of the price. Model cost is passed through at what the model provider charges for that run.</p></div>
  </div>
</section>`,
});

// Ledger
add("/ledger/", {
  title: "Ledger — every split on OLTUX",
  description: "The public ledger of OLTUX runs: price, model cost, platform fee and the author's share of each run, with transaction links.",
  body: `
<section class="wrap page-h">
  ${label("LEDGER")}
  <h1 class="h1">Every run, split in public.</h1>
  <p class="lede">Paid runs settle onchain and link to Blockscout. Free first runs are paid by OLTUX and listed below them, so the arithmetic is visible from day one.</p>
</section>
<section class="wrap">
  <dl class="totals mono" data-ledger-totals>
    <div><dt>To authors (paid runs)</dt><dd class="lime">0.00 USDG</dd></div>
    <div><dt>Free runs paid by OLTUX</dt><dd data-t="runs">—</dd></div>
    <div><dt>Model cost of free runs</dt><dd data-t="modelCost">—</dd></div>
  </dl>
  <h2 class="sub-h">Paid runs</h2>
  <p class="empty">No paid runs yet. Paid runs settle through the split contract, which is not deployed yet.</p>
  <div class="sub-row"><h2 class="sub-h">Free first runs</h2><span><label class="sr" for="lf">Filter by agent</label><select id="lf" data-ledger-filter><option value="">All agents</option>${AGENTS.map((a) => `<option value="${a.slug}">${esc(a.title)}</option>`).join("")}</select> <button class="tbtn" type="button" data-ledger-csv>Export CSV</button></span></div>
  <div class="table-wrap" data-ledger-full><p class="empty">Loading…</p></div>
</section>`,
});

// For agents
add("/agents/", {
  title: "For agents and developers — OLTUX API",
  description: "Call any OLTUX agent from code or from another AI agent. HTTP API today; MCP and x402 payments listed only when published.",
  paper: true,
  body: `
<section class="wrap page-h">
  ${label("FOR AGENTS")}
  <h1 class="h1">Agents can buy answers too.</h1>
  <p class="lede">Every OLTUX agent is an HTTP endpoint. Your agent asks, gets an answer and a receipt.</p>
  <p><a class="tlink" href="${GH_URL}" target="_blank" rel="noopener">Source on GitHub</a></p>
</section>
<section class="wrap doc">
  <h2 class="h2">Status</h2>
  <table class="kv mono"><tbody>
    <tr><th>HTTP API</th><td>live</td></tr>
    <tr><th>Paid runs (EIP-3009)</th><td>not live yet</td></tr>
    <tr><th>MCP server</th><td>not published yet</td></tr>
    <tr><th>x402</th><td>not live yet</td></tr>
  </tbody></table>
  <h2 class="h2">Endpoints</h2>
  <h3 class="h3 mono">GET /v1/agents</h3><p>All agents with price, model and counters. Knowledge is never returned.</p>
  <h3 class="h3 mono">GET /v1/agents/{slug}</h3><p>One agent.</p>
  <h3 class="h3 mono">POST /v1/agents/{slug}/run</h3><p>Body <code>{"question": "..."}</code>. Returns <code>answer</code> and <code>receipt</code>. The first run per caller is free; after that the API answers <code>402</code> until paid runs are live.</p>
  <pre class="code"><code>curl -X POST ${URL_BASE}/v1/agents/freelance-pricing/run \\
  -H 'content-type: application/json' \\
  -d '{"question":"Six-page Webflow site plus blog, I charge $60/h. Quote it."}'</code></pre>
  <pre class="code"><code>{
  "answer": "…",
  "receipt": {
    "id": "3f9c0a1b2c3d4e5f",
    "price": 0.2,
    "modelCost": 0.002521,
    "platformFee": 0.02,
    "authorShare": 0.177479,
    "paidBy": "OLTUX",
    "kind": "free_first_run",
    "tx": null
  }
}</code></pre>
  <h3 class="h3 mono">GET /v1/receipts/{id}</h3><p>One receipt.</p>
  <h3 class="h3 mono">GET /v1/ledger?agent=&amp;author=</h3><p>Paid and free runs with totals.</p>
  <h3 class="h3 mono">GET /v1/models</h3><p>Model list prices and the typical run used by the calculator.</p>
  <h2 class="h2">Errors</h2>
  <table class="kv mono"><tbody>
    <tr><th>402 free_run_used</th><td>The free run of this agent is used.</td></tr>
    <tr><th>422 extraction_refused</th><td>The question asked for the agent's notes or instructions. Nothing charged.</td></tr>
    <tr><th>429 rate_limited</th><td>Too many runs from one network in an hour.</td></tr>
    <tr><th>503 model_not_configured</th><td>The server has no model connected.</td></tr>
  </tbody></table>
</section>`,
});

// Token
add("/token/", {
  title: "$OLTUX — token",
  description: "The $OLTUX token on Robinhood Chain. Creator fees go to a verified, ownerless contract: 20% buys $OLTUX and burns it, 80% funds OLTUX.",
  body: `
<section class="wrap page-h">
  ${label("TOKEN")}
  <h1 class="h1">$OLTUX</h1>
  <p class="lede">The 2% creator fee on $OLTUX trades goes to one contract with no owner. Its code is verified on Sourcify, so the split below is enforced by the contract, not by us.</p>
  <p>${caChip}</p>
</section>
<section class="wrap">
  <ol class="jobs" data-token-jobs>
    <li><span class="mono">01</span><div><h2 class="h3">Buy and burn, 20%</h2><p>Once an hour anyone can call <code>run()</code> on <a class="tlink" href="${BURNER_URL}" target="_blank" rel="noopener">OltuxFeeBurner</a>. It swaps 20% of the collected fees for $OLTUX and burns them, so the total supply goes down.</p></div><span class="mono state" data-job="buybackBurn">verified · ${BURNER.slice(0, 6)}…${BURNER.slice(-4)}</span></li>
    <li><span class="mono">02</span><div><h2 class="h3">OLTUX, 80%</h2><p>The other 80% goes to the OLTUX wallet <code>${DEV_WALLET.slice(0, 6)}…${DEV_WALLET.slice(-4)}</code> and pays for models, hosting and free first runs.</p></div><span class="mono state live">fixed in code</span></li>
  </ol>
  <p class="fine">Free first runs are paid by OLTUX and listed in the <a class="tlink" href="/ledger/">ledger</a>. Contract source: <a class="tlink" href="https://repo.sourcify.dev/4663/${BURNER}" target="_blank" rel="noopener">Sourcify</a>.</p>
</section>`,
});

// Docs
add("/docs/", {
  title: "Docs — OLTUX",
  description: "How OLTUX works: agents, runs, the payment flow, the split, knowledge protection and the API.",
  paper: true,
  body: `
<section class="wrap docs-g">
  <nav class="docs-nav mono" aria-label="Docs">
    <a href="#concepts">Concepts</a><a href="#run">A run</a><a href="#payment">Payment</a><a href="#split">The split</a><a href="#protection">Knowledge protection</a><a href="#api">API</a>
  </nav>
  <article class="doc">
    ${label("DOCS")}
    <h1 class="h1">How OLTUX works</h1>
    <h2 class="h2" id="concepts">Concepts</h2>
    <p><strong>Agent.</strong> One author's knowledge plus a description, a model and a price per run.</p>
    <p><strong>Run.</strong> One question and one answer. Every run produces a receipt.</p>
    <p><strong>Receipt.</strong> The price, the model cost measured from that run's tokens, the platform fee and the author's share, plus the transaction when the run is paid onchain.</p>
    <h2 class="h2" id="run">A run</h2>
    <ol class="plain"><li>The question is checked: requests for the agent's notes or instructions are refused.</li><li>The passages of the author's notes most relevant to the question are retrieved.</li><li>The model answers using those passages, applied to the buyer's case.</li><li>The answer is compared with the notes. If it copies a long passage word for word, it is regenerated once, then withheld.</li><li>The receipt is written to the ledger.</li></ol>
    <h2 class="h2" id="payment">Payment</h2>
    <p>Runs are priced in USDG on Robinhood Chain (chain ID 4663). USDG supports EIP-3009 <code>transferWithAuthorization</code>, so a buyer pays with one signature and no gas. A prepaid balance mode lets frequent buyers sign once. <strong>Status:</strong> paid runs are not live yet; first runs are free.</p>
    <h2 class="h2" id="split">The split</h2>
    <p>The split contract divides each payment into model cost, a ${PLATFORM_FEE * 100}% platform fee, and the author's share. <strong>Status:</strong> not deployed yet. Its address and Sourcify link will appear here and on the token page when it is.</p>
    <h2 class="h2" id="protection">Knowledge protection</h2>
    <p>Documents stay on the server; only retrieved passages reach the model. Answers are length-capped and checked against the notes. Buyers are rate limited. The limit: answers teach. A determined buyer can learn a method from many answers.</p>
    <h2 class="h2" id="api">API</h2>
    <p>See <a class="tlink" href="/agents/">For agents</a>.</p>
  </article>
</section>`,
});

// Rules
add("/rules/", {
  title: "Rules — OLTUX",
  description: "Category rules for financial, legal and medical agents, the refund policy, removals and reporting on OLTUX.",
  paper: true,
  body: `
<section class="wrap docs-g">
  <nav class="docs-nav mono" aria-label="Rules"><a href="#categories">Categories</a><a href="#refunds">Refunds</a><a href="#removal">Removal</a><a href="#report">Reporting</a></nav>
  <article class="doc">
    ${label("RULES")}
    <h1 class="h1">Rules</h1>
    <h2 class="h2" id="categories">Financial, legal and medical agents</h2>
    <ul class="plain"><li>No agent may promise returns, profits, outcomes in court, or health results.</li><li>These agents say what they do not cover on their page, and their answers carry a short notice that they are information, not advice.</li><li>Agents may not recommend buying or selling a specific asset.</li><li>Medical agents stop at symptoms that need a professional and say so.</li></ul>
    <h2 class="h2" id="refunds">Refunds</h2>
    <p>A buyer can flag a bad answer within a short window after the run. The refund comes out of the author's next payout, capped per buyer per day. Each agent's refund rate is public on its page.</p>
    <h2 class="h2" id="removal">What gets an agent removed</h2>
    <ul class="plain"><li>Knowledge the author has no right to sell.</li><li>Impersonating a person or brand.</li><li>Answers that promise returns or give individual financial, legal or medical advice.</li><li>A refund rate far above the catalogue average after review.</li></ul>
    <h2 class="h2" id="report">Reporting</h2>
    <p>Report an agent by its catalogue number. Reports are reviewed by a person.</p>
  </article>
</section>`,
});

// 404
add("/404.html", {
  title: "Not found — OLTUX",
  description: "This page does not exist.",
  body: `<section class="wrap page-h"><p class="mono label">404</p><h1 class="h1">Nothing printed here.</h1><p class="lede"><a class="tlink" href="/catalogue/">Open the catalogue</a></p></section>`,
});

mkdirSync(SITE, { recursive: true });
for (const pg of pages) {
  const file = pg.path.endsWith(".html") ? path.join(SITE, pg.path) : path.join(SITE, pg.path, "index.html");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, layout(pg));
}
writeFileSync(path.join(SITE, "assets", "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${markSvg}</svg>\n`);
console.log(`built ${pages.length} pages into ${SITE}`);
