// Parts shared by the mockups. A page places <div data-part="..."> and this fills it in.
// The real app will use the libraries named in docs/spec.md; this is only for looking at.
const SVG = "http://www.w3.org/2000/svg";
function add(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== null && v !== false && v !== undefined) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k !== null && k !== false && k !== undefined));
  return el;
}
const h = (tag, attrs, ...kids) => add(document.createElement(tag), attrs, kids);
const s = (tag, attrs, ...kids) => add(document.createElementNS(SVG, tag), attrs, kids);
const slug = (stage) => stage.toLowerCase();

/* Messages and tooltip */
const toastBox = h("div", { class: "toast", role: "status", "aria-live": "polite" });
let toastTimer;
function toast(text, undo) {
  toastBox.replaceChildren(h("span", {}, text));
  if (undo) toastBox.append(h("button", { type: "button", onclick: () => { undo(); toastBox.classList.remove("on"); } }, "Undo"));
  toastBox.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove("on"), 5000);
}
const notHere = (what) => (e) => { e.preventDefault(); toast(`${what} isn't part of this mockup.`); };

const tip = h("div", { class: "tip", "aria-hidden": "true" });
function showTip(target, value, label) {
  tip.replaceChildren(h("strong", {}, value), h("span", {}, label));
  tip.classList.add("on");
  const r = target.getBoundingClientRect();
  const x = Math.min(Math.max(r.left + r.width / 2, 90), innerWidth - 90);
  tip.style.left = `${x}px`;
  tip.style.top = `${Math.max(r.top - 8, 60)}px`;
}
const hideTip = () => tip.classList.remove("on");
const hover = (value, label, anchor) => ({
  tabindex: 0, role: "img", "aria-label": `${label}: ${value}`,
  onpointerenter: (e) => showTip(anchor ? anchor() : e.currentTarget, value, label),
  onpointerleave: hideTip,
  onfocus: (e) => showTip(anchor ? anchor() : e.currentTarget, value, label),
  onblur: hideTip,
});

/* Navigation */
const ICONS = {
  Dashboard: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z",
  Organizations: "M4 20V5h9v15M13 10h7v10M3 20h18M7 9h3M7 13h3M16 14h1",
  Contacts: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7",
  Deals: "M4 8h16v12H4zM9 8V4h6v4M4 13h16",
  Pipeline: "M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z",
};
const icon = (name) => s("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor",
  "stroke-width": 1.8, "stroke-linejoin": "round", "stroke-linecap": "round", "aria-hidden": "true" }, s("path", { d: ICONS[name] }));

const PARTS = {};
PARTS.nav = (el) => {
  const here = document.body.dataset.page;
  el.append(
    h("a", { class: "brand", href: "dashboard.html" }, "Accountable"),
    h("nav", { "aria-label": "Main" }, Object.keys(ICONS).map((name) => {
      const page = { Dashboard: "dashboard.html", Pipeline: "pipeline.html" }[name];
      return h("a", { href: page || "#", "aria-current": here === name ? "page" : null, onclick: page ? null : notHere(name) },
        icon(name), h("span", {}, name));
    })));
};

/* Figures */
PARTS.figures = (el) => {
  const open = openTotals(), now = monthly()[11];
  el.append(
    h("div", { class: "fig main" }, h("span", {}, "Expected revenue, US dollars"), h("b", {}, money(open.expected))),
    h("div", { class: "fig" }, h("span", {}, "Pipeline value"), h("b", {}, money(open.value)), h("small", {}, `${open.count} open deals`)),
    h("div", { class: "fig" }, h("span", {}, "Won this month"), h("b", {}, money(now.revenue)), h("small", {}, `${now.deals} deals`)));
};

/* Pipeline visuals, one per concept */
const stageLink = (stage, t, cls, ...kids) =>
  h("a", { href: "pipeline.html", class: `${cls} ${slug(stage)}`,
    "aria-label": `${stage}: ${money(t.value)} in ${t.count} deals, ${money(t.expected)} expected. Open the pipeline.` }, kids);

PARTS.stagebar = (el) => {
  const all = OPEN.map((st) => [st, stageTotals(st)]);
  el.append(
    h("div", { class: "bar" }, all.map(([st, t]) => h("i", { class: slug(st), style: `flex:${t.value}` }))),
    h("div", { class: "keys" }, all.map(([st, t]) => stageLink(st, t, "key",
      h("span", { class: "name" }, st), h("b", {}, money(t.value)), h("small", {}, `${money(t.expected)} expected`)))));
};

PARTS.stagerows = (el) => {
  const all = OPEN.map((st) => [st, stageTotals(st)]);
  const max = Math.max(...all.map(([, t]) => t.value));
  el.append(...all.map(([st, t]) => stageLink(st, t, "row",
    h("span", { class: "name" }, st),
    h("span", { class: "track" }, h("i", { style: `width:${(t.value / max) * 100}%` })),
    h("b", {}, money(t.value)), h("small", {}, `${money(t.expected)} expected`))));
};

const stageColumn = (t, max) => h("span", { class: "col", style: `height:${(t.value / max) * 100}%` },
  h("i", { style: `height:${t.value ? (t.expected / t.value) * 100 : 0}%` }));
PARTS.stagecolumns = (el) => {
  const all = OPEN.map((st) => [st, stageTotals(st)]);
  const max = Math.max(...all.map(([, t]) => t.value));
  el.append(...all.map(([st, t]) => stageLink(st, t, "step",
    h("span", { class: "plot" }, stageColumn(t, max)),
    h("span", { class: "name" }, st), h("b", {}, money(t.value)), h("small", {}, `${money(t.expected)} expected`))));
};

/* Charts */
function withTable(el, title, heads, rows, draw) {
  const plot = h("div", { class: "plotarea" });
  const table = h("table", { hidden: true }, h("caption", {}, title),
    h("thead", {}, h("tr", {}, heads.map((x) => h("th", { scope: "col" }, x)))),
    h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c, i) => h(i ? "td" : "th", i ? {} : { scope: "row" }, String(c)))))));
  const button = h("button", { type: "button", class: "quiet", "aria-pressed": "false", onclick: () => {
    table.hidden = !table.hidden;
    plot.hidden = !table.hidden;
    button.textContent = table.hidden ? "View as table" : "View as chart";
    button.setAttribute("aria-pressed", String(!table.hidden));
    paint();
  } }, "View as table");
  el.closest(".panel").querySelector("[data-tools]").append(button);
  el.append(plot, table);
  const paint = () => { if (!plot.hidden && plot.clientWidth) plot.replaceChildren(...draw(plot.clientWidth)); };
  paint();
  let last = plot.clientWidth;
  new ResizeObserver(() => { if (plot.clientWidth !== last) { last = plot.clientWidth; paint(); } }).observe(plot);
}
const LEFT = 48, RIGHT = 20;
const xs = (w, i) => LEFT + ((w - LEFT - RIGHT) / 12) * (i + 0.5);
const axis = (w, H, bottom) => monthly().map((m, i) =>
  s("text", { x: xs(w, i), y: H - 6, class: "tick", "text-anchor": "middle" }, bottom && (w > 440 || i % 2) ? m.label : ""));

function revenueChart(w, H, labels) {
  const data = monthly(), top = 26, base = H - (labels ? 28 : 8), max = 100000;
  const y = (v) => base - (v / max) * (base - top);
  const svg = s("svg", { width: w, height: H, class: "chart" });
  for (const v of [0, 50000, 100000]) svg.append(
    s("line", { x1: LEFT, x2: w - RIGHT, y1: y(v), y2: y(v), class: "grid" }),
    s("text", { x: LEFT - 10, y: y(v) + 4, class: "tick num", "text-anchor": "end" }, shortMoney(v)));
  const pts = data.map((m, i) => [xs(w, i), y(m.revenue)]);
  svg.append(s("path", { class: "wash", d: `M${pts[0][0]},${base}L${pts.map((p) => p.join()).join("L")}L${pts[11][0]},${base}Z` }),
    s("path", { class: "line", d: "M" + pts.map((p) => p.join()).join("L") }));
  data.forEach((m, i) => {
    const cross = s("line", { x1: pts[i][0], x2: pts[i][0], y1: top, y2: base, class: "cross" });
    const dot = s("circle", { cx: pts[i][0], cy: pts[i][1], r: i === 11 ? 6 : 4.5, class: i === 11 ? "dot on" : "dot" });
    svg.append(s("g", { class: "hit", ...hover(money(m.revenue), `${m.label} 2026`, () => dot) }, cross,
      s("rect", { x: pts[i][0] - (w - LEFT - RIGHT) / 24, y: 0, width: (w - LEFT - RIGHT) / 12, height: base, fill: "transparent" }), dot));
  });
  // The label goes on whichever side of the point the line is not
  svg.append(s("text", { x: w - 4, y: pts[11][1] + (data[10].revenue > data[11].revenue ? 26 : -14), class: "val", "text-anchor": "end" }, money(data[11].revenue)));
  svg.append(...axis(w, H, labels));
  return [svg];
}

function dealsChart(w, H) {
  const data = monthly(), top = 24, base = H - 28, max = Math.max(...data.map((m) => m.deals));
  const bw = Math.min(24, ((w - LEFT - RIGHT) / 12) * 0.6);
  const svg = s("svg", { width: w, height: H, class: "chart" }, s("line", { x1: LEFT, x2: w - RIGHT, y1: base, y2: base, class: "grid" }));
  data.forEach((m, i) => {
    const bh = (m.deals / max) * (base - top), x = xs(w, i) - bw / 2, y = base - bh;
    const bar = s("path", { class: "col", d: `M${x},${base}V${y + 4}q0,-4 4,-4H${x + bw - 4}q4,0 4,4V${base}Z` });
    svg.append(s("g", { class: "hit", ...hover(`${m.deals} ${m.deals === 1 ? "deal" : "deals"}`, `${m.label} 2026`, () => bar) },
      s("rect", { x: xs(w, i) - (w - LEFT - RIGHT) / 24, y: 0, width: (w - LEFT - RIGHT) / 12, height: base, fill: "transparent" }), bar,
      s("text", { x: xs(w, i), y: y - 7, class: "val", "text-anchor": "middle" }, String(m.deals))));
  });
  svg.append(...axis(w, H, true));
  return [svg];
}

PARTS.revenue = (el) => withTable(el, "Revenue won by month, US dollars", ["Month", "Revenue"],
  monthly().map((m) => [`${m.label} 2026`, money(m.revenue)]), (w) => revenueChart(w, +el.dataset.h || 230, true));
PARTS.dealswon = (el) => withTable(el, "Deals won by month", ["Month", "Deals"],
  monthly().map((m) => [`${m.label} 2026`, m.deals]), (w) => dealsChart(w, +el.dataset.h || 230));
PARTS.wonboth = (el) => withTable(el, "Won by month", ["Month", "Revenue, US dollars", "Deals"],
  monthly().map((m) => [`${m.label} 2026`, money(m.revenue), m.deals]), (w) => [
    h("h3", {}, "Revenue, US dollars"), ...revenueChart(w, 210, false), h("h3", {}, "Deals"), ...dealsChart(w, 150)]);

const share = (f, all) => `${Math.round((f.value / all[0].value) * 100)}%`;
const funnelRows = () => { const f = funnel(); return f.map((x) => [x.stage, money(x.value), share(x, f)]); };
const funnelTable = (el, draw) => withTable(el, "Value reaching each stage, US dollars", ["Stage", "Value", "Share of first"], funnelRows(), draw);

// Centred steps, narrowing downwards
PARTS.funneldown = (el) => funnelTable(el, (w) => {
  const f = funnel(), rowH = 64, gap = 4, name = 104, side = 150, body = w - name - side, cx = name + body / 2;
  const half = (v) => (v / f[0].value) * (body / 2);
  const svg = s("svg", { width: w, height: f.length * (rowH + gap), class: "chart" });
  f.forEach((x, i) => {
    const y = i * (rowH + gap), a = half(x.value), b = half((f[i + 1] || x).value);
    const shape = s("path", { class: "flow", d: `M${cx - a},${y}H${cx + a}L${cx + b},${y + rowH}H${cx - b}Z` });
    svg.append(s("g", { class: "hit", ...hover(money(x.value), `${x.stage}, ${share(x, f)} of the first step`, () => shape) },
      s("rect", { x: 0, y, width: w, height: rowH, fill: "transparent" }), shape,
      s("text", { x: 0, y: y + 37, class: "lab" }, x.stage),
      s("text", { x: w - 48, y: y + 37, class: "val", "text-anchor": "end" }, money(x.value)),
      s("text", { x: w, y: y + 37, class: "tick num", "text-anchor": "end" }, share(x, f))));
  });
  return [svg];
});
// Bars from one baseline, easiest to compare
PARTS.funnelbars = (el) => funnelTable(el, () => {
  const f = funnel();
  return [h("div", { class: "fbars" }, f.map((x) => h("div", hover(money(x.value), `${x.stage}, ${share(x, f)} of the first step`),
    h("span", {}, x.stage), h("b", {}, money(x.value)), h("em", {}, share(x, f)),
    h("span", { class: "track" }, h("i", { style: `width:${(x.value / f[0].value) * 100}%` })))))];
});
// Reads left to right, like the board
PARTS.funnelacross = (el) => funnelTable(el, (w) => {
  const f = funnel(), H = 340, mid = 128, reach = 122, step = w / 5;
  const half = (v) => (v / f[0].value) * reach;
  const svg = s("svg", { width: w, height: H, class: "chart" });
  f.forEach((x, i) => {
    const x0 = i * step, x1 = x0 + step - 4, a = half(x.value), b = half((f[i + 1] || x).value), m = x0 + step * 0.45;
    const shape = s("path", { class: "flow", d: `M${x0},${mid - a}H${m}C${m + step * 0.3},${mid - a} ${x1 - step * 0.2},${mid - b} ${x1},${mid - b}V${mid + b}C${x1 - step * 0.2},${mid + b} ${m + step * 0.3},${mid + a} ${m},${mid + a}H${x0}Z` });
    svg.append(s("g", { class: "hit", ...hover(money(x.value), `${x.stage}, ${share(x, f)} of the first step`, () => shape) },
      s("rect", { x: x0, y: 0, width: step, height: H, fill: "transparent" }), shape,
      s("text", { x: x0, y: 284, class: "lab" }, x.stage),
      s("text", { x: x0, y: 307, class: "val" }, money(x.value)),
      s("text", { x: x0, y: 329, class: "tick num" }, share(x, f))));
  });
  return [svg];
});

/* Follow-ups and activity */
PARTS.followups = (el) => {
  const draw = () => {
    const live = FOLLOW_UPS.filter((f) => !f.done);
    const groups = [["Overdue", live.filter((f) => f.date < TODAY)], ["Upcoming", live.filter((f) => f.date >= TODAY)]];
    el.replaceChildren(...groups.filter(([, l]) => l.length).map(([name, list]) => h("section", { class: slug(name) },
      h("h3", {}, name, h("span", { class: "count" }, String(list.length))),
      h("ul", {}, list.map((f) => h("li", {},
        h("input", { type: "checkbox", id: `f${f.id}`, "aria-label": `Done: ${f.text}`, onchange: () => {
          f.done = true; draw(); toast("Follow-up marked done", () => { f.done = false; draw(); });
        } }),
        h("div", {}, h("label", { for: `f${f.id}` }, f.text), h("a", { href: "#", onclick: notHere(f.record) }, f.record)),
        h("time", { datetime: f.date }, f.date === TODAY ? h("span", { class: "tag today" }, "Due today") : niceDate(f.date))))))));
    if (!live.length) el.append(h("p", { class: "empty" }, "Nothing left to follow up."));
  };
  draw();
};
PARTS.activity = (el) => el.append(h("ul", {}, ACTIVITY.map((a) => h("li", {},
  h("span", { class: `tag kind ${slug(a.type)}` }, a.type),
  h("div", {}, h("span", {}, a.text), h("a", { href: "#", onclick: notHere(a.record) }, a.record)),
  h("time", {}, a.when)))));

/* Pipeline board */
PARTS.boardtotals = (el) => {
  const t = openTotals();
  el.replaceChildren(...[["Open deals", t.count], ["Total value, US dollars", money(t.value)], ["Expected revenue, US dollars", money(t.expected)]]
    .map(([k, v]) => h("div", { class: "fig" }, h("span", {}, k), h("b", {}, String(v)))));
};
PARTS.board = (el) => {
  const bars = el.dataset.bars !== undefined;
  let dragged = null;
  const gap = h("div", { class: "gap" });

  function move(deal, stage, beforeId) {
    const from = deal.stage;
    DEALS.splice(DEALS.indexOf(deal), 1);
    const at = beforeId === null ? -1 : DEALS.findIndex((d) => d.id === beforeId);
    if (at < 0) DEALS.push(deal); else DEALS.splice(at, 0, deal);
    if (from !== stage) {
      deal.stage = stage;
      deal.probability = USUAL[stage];
      if (stage === "Lost") deal.lostFrom = OPEN.includes(from) ? from : null;
      if (!OPEN.includes(stage)) deal.close = TODAY;
      else if (!OPEN.includes(from)) deal.close = null;
      toast(`${deal.name} moved from ${from} to ${stage}`);
    }
    draw();
  }
  const card = (d) => h("article", {
    class: "card", draggable: "true", tabindex: 0, "data-id": d.id,
    "aria-label": `${d.name}, ${d.org}, ${money(d.value)}, ${d.stage}. Hold Shift and use the arrow keys to move.`,
    ondragstart: (e) => { dragged = d; e.dataTransfer.setData("text/plain", d.name); e.dataTransfer.effectAllowed = "move"; setTimeout(() => { e.target.classList.add("lifted"); el.classList.add("dragging"); }); },
    ondragend: () => { dragged = null; gap.remove(); draw(); },
    onkeydown: (e) => {
      if (!e.shiftKey || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      const list = DEALS.filter((x) => x.stage === d.stage), i = list.indexOf(d), si = STAGES.indexOf(d.stage);
      if (e.key === "ArrowUp" && i > 0) move(d, d.stage, list[i - 1].id);
      if (e.key === "ArrowDown" && i < list.length - 1) move(d, d.stage, list[i + 2]?.id ?? null);
      const next = STAGES[si + { ArrowLeft: -1, ArrowRight: 1 }[e.key]];
      if (next) move(d, next, DEALS.find((x) => x.stage === next)?.id ?? null);
      el.querySelector(`[data-id="${d.id}"]`).focus();
    },
  },
  h("h3", {}, d.name), h("p", {}, d.org),
  h("div", { class: "worth" }, h("b", {}, money(d.value)), h("span", {}, `${d.probability}%`)),
  h("div", { class: "when" }, h("time", {}, h("span", { class: "sr" }, isOpen(d) ? "Expected close " : "Closed "), d.close ? niceDate(d.close) : "No close date"),
    isLate(d) && h("span", { class: "tag late" }, "Late")));

  function draw() {
    el.classList.remove("dragging");
    const scroll = [...el.querySelectorAll(".cards")].map((c) => c.scrollTop), across = el.scrollLeft;
    const max = Math.max(...OPEN.map((st) => stageTotals(st).value), 1);
    el.replaceChildren(...STAGES.map((stage) => {
      const t = stageTotals(stage), open = OPEN.includes(stage);
      const cards = h("div", { class: "cards" }, DEALS.filter((d) => d.stage === stage).map(card));
      return h("section", { class: `column ${slug(stage)}`, "aria-label": stage,
        ondragover: (e) => {
          if (!dragged) return;
          e.preventDefault();
          const next = [...cards.querySelectorAll(".card:not(.lifted)")].find((c) => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
          if (gap.parentNode !== cards || gap.nextSibling !== (next || null)) cards.insertBefore(gap, next || null);
        },
        ondrop: (e) => {
          e.preventDefault();
          if (!dragged) return;
          let n = gap.nextElementSibling;
          if (n && n.classList.contains("lifted")) n = n.nextElementSibling;
          move(dragged, stage, n ? +n.dataset.id : null);
        } },
      h("header", {},
        bars && h("div", { class: "plot" }, open && stageColumn(t, max), stage === "Won" && h("p", {}, "Solid is expected revenue. Pale is the rest of the value.")),
        h("h2", {}, stage, h("span", { class: "count" }, String(t.count))),
        h("div", { class: "sums" }, h("b", {}, money(t.value)), h("small", {}, open ? `${money(t.expected)} expected` : "total value"))),
      cards,
      h("button", { type: "button", class: "adddeal", "aria-label": `Add deal to ${stage}`, onclick: notHere("The add deal form") }, "Add deal"));
    }));
    el.querySelectorAll(".cards").forEach((c, i) => { c.scrollTop = scroll[i] || 0; });
    el.scrollLeft = across;
    document.querySelectorAll('[data-part="boardtotals"]').forEach(PARTS.boardtotals);
  }
  draw();
};

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-part]").forEach((el) => PARTS[el.dataset.part](el));
  document.body.append(toastBox, tip);
});
