(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fmt = (n, d = 4) => `${Number(n).toFixed(d).replace(/(\.\d\d\d*?)0+$/, "$1")} USDG`;
  const api = async (p, opts) => {
    const r = await fetch(p, { credentials: "same-origin", ...opts });
    let body = null;
    try {
      body = await r.json();
    } catch {}
    return { status: r.status, ok: r.ok, body };
  };

  // Contract address: the literal placeholder is patched at launch.
  const CA = (window.OLTUX && window.OLTUX.ca) || "";
  const caLive = /^0x[0-9a-fA-F]{40}$/.test(CA);
  $$("[data-ca]").forEach((el) => (el.textContent = caLive ? `${CA.slice(0, 6)}…${CA.slice(-4)}` : "at launch"));
  $$("[data-copy]").forEach((b) => {
    const isCa = b.classList.contains("ca");
    if (isCa && !caLive) {
      b.disabled = true;
      const c = $(".ca-c", b);
      if (c) c.remove();
      return;
    }
    b.addEventListener("click", async () => {
      const v = isCa ? CA : b.dataset.copy;
      try {
        await navigator.clipboard.writeText(v);
        const t = $(".ca-c", b) || b;
        const old = t.textContent;
        t.textContent = "Copied";
        setTimeout(() => (t.textContent = old), 1400);
      } catch {}
    });
  });

  const menu = $(".menu");
  if (menu)
    menu.addEventListener("click", () => {
      const nav = $("#m-nav");
      const open = nav.toggleAttribute("data-open");
      menu.setAttribute("aria-expanded", String(open));
    });

  // Minimal markdown for answers: headings, lists, tables, bold, inline code, paragraphs.
  function md(src) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>");
    const lines = src.replace(/\r/g, "").split("\n");
    let out = "";
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) {
        i++;
        continue;
      }
      let m;
      if ((m = l.match(/^#{1,4}\s+(.*)/))) {
        out += `<h3>${inline(m[1])}</h3>`;
        i++;
      } else if (/^\s*\|/.test(l)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const body = rows.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
        out += "<table>" + body.map((r, k) => `<tr>${cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("")}</tr>`).join("") + "</table>";
      } else if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
        const ordered = /^\s*\d/.test(l);
        let items = "";
        while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) items += `<li>${inline(lines[i++].replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</li>`;
        out += ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`;
      } else {
        let para = [];
        while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*\||\s*([-*•]|\d+[.)])\s+)/.test(lines[i])) para.push(lines[i++]);
        out += `<p>${inline(para.join(" "))}</p>`;
      }
    }
    return out;
  }

  function receiptHTML(r, { title = "RECEIPT" } = {}) {
    const when = new Date(r.at);
    const paidBy = r.kind === "free_first_run" ? "Paid by OLTUX (free first run)" : `Paid by ${esc(r.paidBy)}`;
    const tx = r.tx ? `<a href="https://robinhoodchain.blockscout.com/tx/${esc(r.tx)}" rel="noopener" target="_blank">tx ${esc(r.tx.slice(0, 10))}…</a>` : "No onchain tx: free runs are paid offchain by OLTUX.";
    return `<div class="receipt print">
  <p class="r-h">OLTUX · ${title} · ${esc(r.id)}</p>
  <dl class="r-l">
    <div><dt>Agent</dt><dd>${esc(r.agentTitle)}</dd></div>
    <div><dt>Time</dt><dd>${when.toISOString().slice(0, 16).replace("T", " ")} UTC</dd></div>
    <div><dt>Model</dt><dd>${esc(r.model)}</dd></div>
    <div><dt>Tokens in / out</dt><dd>${r.tokens.in} / ${r.tokens.out}</dd></div>
    <div><dt>Price</dt><dd>${fmt(r.price, 2)}</dd></div>
    <div><dt>Model cost</dt><dd>${fmt(r.modelCost, 6)}</dd></div>
    <div><dt>Platform fee (10%)</dt><dd>${fmt(r.platformFee, 4)}</dd></div>
    <div class="r-author"><dt>To author (${esc(r.author)})</dt><dd>${fmt(r.authorShare, 6)}</dd></div>
  </dl>
  <p class="r-f">${paidBy}<br>${tx}</p>
</div>`;
  }
  const receipt = receiptHTML;

  // Agent tabs on the home page.
  const tabs = $$("[data-tab]");
  tabs.forEach((t) =>
    t.addEventListener("click", () => {
      tabs.forEach((x) => x.setAttribute("aria-selected", String(x === t)));
      $$("[data-hero-agent]").forEach((el) => (el.hidden = el.dataset.heroAgent !== t.dataset.tab));
    }),
  );

  $$(".ask").forEach((box) => {
    const form = $(".ask-form", box);
    const out = $(".ask-out", box);
    const ta = $("textarea", form);
    const btn = $("button[type=submit]", form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = ta.value.trim();
      if (q.length < 8) {
        out.innerHTML = `<p class="msg err">Ask a full question about your own case.</p>`;
        return;
      }
      btn.disabled = true;
      out.innerHTML = `<p class="thinking">The agent is working on your case</p>`;
      const r = await api(`/v1/agents/${box.dataset.agent}/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q }) }).catch(() => ({ status: 0, body: null }));
      btn.disabled = false;
      if (r.status === 200 && r.body) {
        out.innerHTML = `<div class="answer">${md(r.body.answer)}</div>${receipt(r.body.receipt)}`;
        refreshStats();
        return;
      }
      const msg = (r.body && r.body.message) || "The server did not answer. Try again in a minute.";
      out.innerHTML = `<p class="msg err">${esc(msg)}</p>`;
      if (r.status === 402 && r.body && r.body.receipt) {
        const rr = await api(`/v1/receipts/${r.body.receipt}`);
        if (rr.ok) out.insertAdjacentHTML("beforeend", receipt(rr.body, { title: "YOUR FREE RUN" }));
      }
    });
  });

  // Live counters on catalogue entries and agent pages.
  let agentsCache = null;
  async function refreshStats() {
    const r = await api("/v1/agents").catch(() => null);
    if (!r || !r.ok) return;
    agentsCache = r.body.agents;
    const by = Object.fromEntries(agentsCache.map((a) => [a.slug, a]));
    $$(".entry").forEach((li) => {
      const a = by[li.dataset.slug];
      if (!a) return;
      li.dataset.runsToday = a.stats.runsToday;
      li.dataset.repeatBuyers = a.stats.repeatBuyers;
      $("[data-stat=runsToday]", li).textContent = `${a.stats.runsToday} run${a.stats.runsToday === 1 ? "" : "s"} today`;
    });
    $$("[data-agent-stats]").forEach((dl) => {
      const a = by[dl.dataset.agentStats];
      if (!a) return;
      const s = a.stats;
      const set = (k, v) => {
        const el = $(`[data-stat=${k}]`, dl);
        if (el) el.textContent = v;
      };
      set("runsToday", s.runsToday);
      set("runsTotal", s.runsTotal);
      set("repeatBuyers", s.repeatBuyers);
      set("refundRate", s.refundRate === null ? "no paid runs yet" : `${(s.refundRate * 100).toFixed(1)}%`);
    });
    const today = agentsCache.reduce((t, a) => t + a.stats.runsToday, 0);
    const total = agentsCache.reduce((t, a) => t + a.stats.runsTotal, 0);
    const best = Math.max(today, agentsCache.reduce((t, a) => t + a.stats.bestDay, 0));
    const at = $("[data-author-today]");
    if (at) at.textContent = today;
    const hs = (k, v) => $$(`[data-home-stat=${k}]`).forEach((el) => (el.textContent = v));
    hs("runsToday", today);
    hs("runsTotal", total);
    applyCatalogue();
  }

  // Split ring: author, platform and model shares of every price paid, drawn clockwise from the top.
  const viz = $("[data-viz]");
  function drawRing(t, runs) {
    if (!viz) return;
    const price = t.price || 0;
    const parts = { author: t.authorShare, platform: t.platformFee, model: t.modelCost };
    const gap = 0.8;
    let at = 0;
    for (const k of ["author", "platform", "model"]) {
      const el = $(`[data-ring=${k}]`, viz);
      const pct = price ? (parts[k] / price) * 100 : 0;
      const len = Math.max(0.6, pct - gap);
      el.setAttribute("stroke-dasharray", `${len} ${100 - len}`);
      el.setAttribute("stroke-dashoffset", String(25 - at));
      at += pct;
      $(`[data-viz-k=${k}]`, viz).textContent = `${parts[k].toFixed(4)} USDG`;
    }
    $("[data-ring-pct]", viz).textContent = price ? `${((t.authorShare / price) * 100).toFixed(1)}%` : "—";
    $("[data-viz-runs]", viz).textContent = runs ? `across ${runs} run${runs === 1 ? "" : "s"}` : "example run";
  }
  if (viz) requestAnimationFrame(() => drawRing(JSON.parse(viz.dataset.sample), 0));

  // Catalogue search, category, sort.
  const list = $("[data-cat-list]");
  let cat = "";
  function applyCatalogue() {
    if (!list) return;
    const q = ($("[data-cat-q]").value || "").toLowerCase().trim();
    const sort = $("[data-cat-sort]").value;
    const items = $$(".entry", list);
    let shown = 0;
    items.forEach((li) => {
      const ok = (!cat || li.dataset.cat === cat) && (!q || li.textContent.toLowerCase().includes(q));
      li.hidden = !ok;
      if (ok) shown++;
    });
    const key = (li) => (sort === "no" ? Number(li.dataset.no) : sort === "price" ? Number(li.dataset.price) : -Number(li.dataset[sort] || 0));
    items.sort((a, b) => key(a) - key(b) || Number(a.dataset.no) - Number(b.dataset.no)).forEach((li) => list.appendChild(li));
    $("[data-cat-empty]").hidden = shown > 0;
  }
  if (list) {
    $("[data-cat-q]").addEventListener("input", applyCatalogue);
    $("[data-cat-sort]").addEventListener("change", applyCatalogue);
    $$(".chip").forEach((c) =>
      c.addEventListener("click", () => {
        cat = c.dataset.cat;
        $$(".chip").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
        applyCatalogue();
      }),
    );
  }

  // Ledger.
  const mini = $("[data-ledger-mini]");
  const full = $("[data-ledger-full]");
  const seen = new Set();
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - new Date(t)) / 1000);
    return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toISOString().slice(5, 10);
  };
  let lastRows = [];
  const rowHTML = (r, fresh) => `<tr${fresh ? ' class="fresh"' : ""}>
    <td>${new Date(r.at).toISOString().slice(5, 16).replace("T", " ")}</td>
    <td><a class="tlink" href="/a/${esc(r.agent)}/">${esc(r.agentTitle)}</a></td>
    <td>${esc(r.author)}</td>
    <td class="num">${r.price.toFixed(2)}</td>
    <td class="num">${r.modelCost.toFixed(6)}</td>
    <td class="num">${r.platformFee.toFixed(4)}</td>
    <td class="num">${r.authorShare.toFixed(6)}</td>
    <td>${r.tx ? `<a class="tlink" href="https://robinhoodchain.blockscout.com/tx/${esc(r.tx)}" target="_blank" rel="noopener">${esc(r.tx.slice(0, 10))}…</a>` : "paid by OLTUX"}</td>
  </tr>`;
  const head = `<thead><tr><th>Time UTC</th><th>Agent</th><th>Author</th><th class="num">Price</th><th class="num">Model</th><th class="num">Fee</th><th class="num">Author share</th><th>Settlement</th></tr></thead>`;

  async function loadLedger() {
    const filter = $("[data-ledger-filter]");
    const r = await api(`/v1/ledger${filter && filter.value ? `?agent=${encodeURIComponent(filter.value)}` : ""}`).catch(() => null);
    if (!r || !r.ok) {
      if (mini) mini.innerHTML = `<p class="empty">The ledger is unavailable right now.</p>`;
      if (full) full.innerHTML = `<p class="empty">The ledger is unavailable right now.</p>`;
      return;
    }
    const rows = r.body.free;
    lastRows = rows;
    const first = seen.size === 0;
    const render = (n) => `<table>${head}<tbody>${rows.slice(0, n).map((x) => rowHTML(x, !first && !seen.has(x.id))).join("")}</tbody></table>`;
    if (mini)
      mini.innerHTML = rows.length
        ? rows
            .slice(0, 6)
            .map(
              (x) => `<a class="run${!first && !seen.has(x.id) ? " fresh" : ""}" href="/a/${esc(x.agent)}/">
  <span class="run-t mono">${ago(x.at)}</span>
  <span class="run-n">${esc(x.agentTitle)}<small>by ${esc(x.author)} · ${x.kind === "free_first_run" ? "free run, paid by OLTUX" : "paid run"}</small></span>
  <span class="run-p mono">${x.price.toFixed(2)} USDG</span>
  <span class="run-a mono">+${x.authorShare.toFixed(4)}<small>to author</small></span>
</a>`,
            )
            .join("") + `<p class="fine">Paid runs settle onchain once the split contract is deployed. Until then, first runs are free and paid by OLTUX.</p>`
        : `<p class="empty">No runs yet today. Run one above and it appears here.</p>`;
    $$("[data-home-stat=authorShare]").forEach((el) => (el.textContent = r.body.totals.authorShare.toFixed(4)));
    if (viz && r.body.totals.runs) {
      drawRing(r.body.totals, r.body.totals.runs);
      $("[data-viz-feed]", viz).innerHTML = rows
        .slice(0, 3)
        .map((x) => `<p class="viz-row${!first && !seen.has(x.id) ? " fresh" : ""}"><span class="mono viz-amt">+${x.authorShare.toFixed(4)}</span><span class="viz-to">to ${esc(x.author)} · ${esc(x.agentTitle)}</span><span class="mono viz-ago">${ago(x.at)}</span></p>`)
        .join("");
    }
    if (full) full.innerHTML = rows.length ? render(200) : `<p class="empty">No free runs recorded yet.</p>`;
    rows.forEach((x) => seen.add(x.id));
    const t = r.body.totals;
    const tt = $("[data-ledger-totals]");
    if (tt) {
      $("[data-t=runs]", tt).textContent = `${t.runs} run${t.runs === 1 ? "" : "s"}`;
      $("[data-t=modelCost]", tt).textContent = `${t.modelCost.toFixed(4)} USDG`;
    }
  }
  if (mini || full || viz) {
    loadLedger();
    setInterval(loadLedger, 20000);
    const f = $("[data-ledger-filter]");
    if (f)
      f.addEventListener("change", () => {
        seen.clear();
        loadLedger();
      });
    const csv = $("[data-ledger-csv]");
    if (csv)
      csv.addEventListener("click", () => {
        const cols = ["id", "at", "agent", "author", "model", "price", "modelCost", "platformFee", "authorShare", "kind", "tx"];
        const lines = [cols.join(",")].concat(lastRows.map((x) => [x.id, x.at, x.agent, x.author, x.model, x.price, x.modelCost, x.platformFee, x.authorShare, x.kind, x.tx || ""].join(",")));
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
        a.download = "oltux-ledger.csv";
        a.click();
      });
  }

  // Calculator.
  const calcs = $$(".calc");
  if (calcs.length) {
    api("/v1/models").then((r) => {
      if (!r.ok) return;
      const { models, typicalRun, platformFee } = r.body;
      calcs.forEach((c) => {
        const price = $("[data-calc-price]", c);
        const model = $("[data-calc-model]", c);
        const rec = $("[data-calc-receipt]", c);
        const upd = () => {
          const p = Number(price.value);
          const m = models[model.value];
          const cost = (typicalRun.in * m.in + typicalRun.out * m.out) / 1e6;
          const fee = p * platformFee;
          const author = Math.max(0, p - cost - fee);
          $("[data-calc-price-out]", c).textContent = `${p.toFixed(2)} USDG`;
          $("[data-r=price]", rec).textContent = `${p.toFixed(2)} USDG`;
          $("[data-r=modelCost]", rec).textContent = `${cost.toFixed(4)} USDG`;
          $("[data-r=platformFee]", rec).textContent = `${fee.toFixed(4)} USDG`;
          $("[data-r=author]", rec).textContent = `${author.toFixed(4)} USDG`;
          $("[data-r=per100]", rec).textContent = `Per 100 runs: ${(author * 100).toFixed(2)} USDG to the author. Arithmetic, not a forecast.`;
        };
        price.addEventListener("input", upd);
        model.addEventListener("change", upd);
        upd();
      });
    });
  }

  // Token jobs.
  const jobs = $("[data-token-jobs]");
  if (jobs)
    api("/v1/token").then((r) => {
      if (!r.ok) return;
      for (const k of ["freeRunsPool", "buybackBurn"]) {
        const j = r.body[k];
        const el = $(`[data-job=${k}]`, jobs);
        if (j && el) {
          el.textContent = `live · ${j.address.slice(0, 6)}…${j.address.slice(-4)}`;
          el.classList.add("live");
        }
      }
    });

  if ($(".entry") || $("[data-agent-stats]") || $("[data-cup]")) refreshStats();
})();
