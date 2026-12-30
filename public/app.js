import { DEFAULTS, LEVELS, START_YEAR, startShape, simulate, best, common, result, isDiamond } from "./model.js";
import { SOURCES } from "./sources.js";

const $ = (id) => document.getElementById(id);
const num = (x, d = 0) => (Math.abs(x) < 0.5 / 10 ** d ? 0 : x).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
const pct = (x) => num(Math.round(x * 100)) + "\u00a0%";
const mio = (x) => num(Math.round(x / 1000)) + "\u00a0Mio.\u00a0€";
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "text" ? (n.textContent = v) : k === "style" ? (n.style.cssText = v) : n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
const three = (s) => [s[0], s[1] + s[2], s[3] + s[4]];

export const BELIEFS = [
  { key: "growth", name: "Nachfrage", hint: "Wie stark wächst die Projektarbeit pro Jahr?", min: -4, max: 12, step: 1, low: 0, high: 10, unit: " %" },
  { key: "ai", name: "KI", hint: "Wie viel Einstiegsarbeit fällt bis 2031 weg?", min: 0, max: 80, step: 5, low: 10, high: 50, unit: " %" },
  { key: "hireable", name: "Markt für Erfahrene", hint: "Wie viele Lücken ab Senior Consultant lassen sich von außen füllen?", min: 0, max: 100, step: 10, low: 30, high: 100, unit: " %" },
  { key: "juniorPrice", name: "Preis für Einstiegsarbeit", hint: "Tagessatz gegenüber heute", min: 50, max: 110, step: 5, low: 70, high: 100, unit: " %" },
  { key: "fixedPrice", name: "Festpreise", hint: "Anteil am Umsatz, der nicht nach Stunden abgerechnet wird", min: 0, max: 100, step: 5, low: 35, high: 90, unit: " %" },
  { key: "passOn", name: "Rabatt an Kunden", hint: "Wie viel der Ersparnis bekommen Kunden bei Festpreisen?", min: 0, max: 100, step: 10, low: 0, high: 100, unit: " %" }
];
const MAP_G = [-3, -1, 1, 3, 5, 7, 9, 11], MAP_A = [5, 15, 25, 35, 45, 55, 65];
const NAMES = "ABCDEF";
const EXAMPLE = [[1, 45], [5, 25], [9, 15]];

const state = { beliefs: Object.fromEntries(BELIEFS.map((b) => [b.key, DEFAULTS[b.key]])), own: {}, hire: null, year: START_YEAR, voices: EXAMPLE.map((v) => [...v]) };
readHash();
const params = () => ({ ...DEFAULTS, ...state.own, ...state.beliefs });

/* ---------- Punkte ---------- */
const PER_DOT = 5, ROWS = 5;
let circles = [];
function decisionHeads(p, rows, t) {
  // Wer aus den Jahrgängen 2027 bis 2029 ist im Jahr t noch da, und auf welcher Stufe?
  const out = [0, 0, 0, 0, 0];
  for (let c = 0; c < p.decisionYears && c <= t; c++) {
    let x = rows[c].graduates, level = 0, inLevel = 0;
    for (let y = c; y < t; y++) { x *= 1 - p.attrition[level]; if (++inLevel === p.stay[level]) { level++; inLevel = 0; } }
    out[level] += x;
  }
  return out;
}
function drawDots(p, rows) {
  const t = state.year - START_YEAR, box = $("dots"), W = Math.max(280, box.clientWidth);
  const heads = three(rows[t].shape), mine = three(decisionHeads(p, rows, t));
  const widest = Math.max(...rows.flatMap((r) => three(r.shape))) / PER_DOT / ROWS;
  const pitch = Math.min(21, (W - 8) / Math.max(25, Math.ceil(widest)));
  const band = ROWS * pitch + 40, H = band * 3;
  let svg = box.querySelector("svg");
  if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("role", "img"); box.append(svg); }
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
  svg.setAttribute("aria-label", `${state.year}: Einstieg ${num(heads[0])}, Mitte ${num(heads[1])}, Leitung ${num(heads[2])} Personen`);
  const spots = { d: [], p: [] };
  for (const l of [2, 1, 0]) {
    const n = Math.round(heads[l] / PER_DOT), own = Math.min(n, Math.round(mine[l] / PER_DOT)), cols = Math.ceil(n / ROWS), y0 = (2 - l) * band + 34;
    const order = Array.from({ length: cols }, (_, c) => c).sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2) || a - b);
    for (let i = 0; i < n; i++) spots[i < own ? "d" : "p"].push([W / 2 + (order[Math.floor(i / ROWS)] - (cols - 1) / 2) * pitch, y0 + (ROWS - 1 - (i % ROWS)) * pitch]);
  }
  const all = [...spots.p.map((s) => ["p", ...s]), ...spots.d.map((s) => ["d", ...s])];
  const pools = { p: circles.filter((c) => c.kind === "p"), d: circles.filter((c) => c.kind === "d") };
  const next = [];
  for (const [kind, x, y] of all) {
    let c = pools[kind].shift();
    if (!c) { c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.kind = kind; c.setAttribute("class", kind); svg.append(c); }
    c.setAttribute("r", pitch * 0.38); c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    next.push(c);
  }
  [...pools.p, ...pools.d].forEach((c) => c.remove());
  circles = next;
  svg.querySelectorAll("text").forEach((n) => n.remove());
  ["Einstieg", "Mitte", "Leitung"].forEach((name, l) => {
    const tx = document.createElementNS("http://www.w3.org/2000/svg", "text");
    tx.setAttribute("x", 0); tx.setAttribute("y", (2 - l) * band + 16);
    const nr = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
    nr.setAttribute("class", "n"); nr.textContent = "  " + num(heads[l]);
    tx.append(name, nr); svg.append(tx);
  });
  $("yearOut").textContent = state.year;
  $("shapeLine").textContent = isDiamond(rows[t].shape) ? "Eine Raute. In der Mitte sind mehr Leute als im Einstieg." : "Eine Pyramide. Im Einstieg sind mehr Leute als in der Mitte.";
}

/* ---------- Entscheidung ---------- */
function band(p, top) {
  let lo = top.hire, hi = top.hire;
  for (let i = Math.round(top.hire * 100); i >= 0 && top.total - result(p, i / 100) <= 5000; i--) lo = i / 100;
  for (let i = Math.round(top.hire * 100); i <= 150 && top.total - result(p, i / 100) <= 5000; i++) hi = i / 100;
  return [lo, hi];
}
function drawDecision(p, rows, top) {
  const today = startShape(p)[0][0], hire = state.hire, t29 = rows[2], loss = top.total - rows.at(-1).total;
  $("hire").value = Math.round(hire * 100);
  $("hire").setAttribute("aria-valuetext", pct(hire) + " von heute");
  $("hireOut").textContent = pct(hire);
  $("hireHeads").textContent = `Im Jahr 2027 sind das ${num(rows[0].graduates)} Einsteiger. So viele wie heute wären ${num(today)}.`;
  $("eLoss").textContent = loss < 500 ? "keiner" : mio(loss);
  const [lo, hi] = band(p, top);
  $("eBand").textContent = lo === hi ? pct(lo) : `${pct(lo)} bis ${pct(hi)}`;
  $("eBench").textContent = Math.round(t29.bench) ? num(t29.bench) + " Personen" : "niemand";
  $("eLateral").textContent = num(rows.reduce((s, r) => s + r.lateral.reduce((a, b) => a + b, 0), 0)) + " Erfahrene";
  $("useBest").style.visibility = Math.round(hire * 100) === Math.round(top.hire * 100) ? "hidden" : "visible";
}

/* ---------- Annahmen ---------- */
function buildBeliefs() {
  const box = $("beliefs");
  for (const b of BELIEFS) {
    const id = "b-" + b.key;
    const input = el("input", { type: "range", id, min: b.min, max: b.max, step: b.step, "aria-describedby": id + "-h" });
    input.addEventListener("input", () => { const follow = atBest(); state.beliefs[b.key] = +input.value / 100; if (follow) state.hire = null; schedule(); });
    box.append(el("div", { class: "belief" },
      el("div", {}, el("label", { for: id, text: b.name }), el("p", { class: "hint", id: id + "-h", text: b.hint })),
      el("div", {}, el("output", { class: "val", id: id + "-v", for: id }), input),
      el("div", { class: "swing", id: id + "-s", role: "img" })));
  }
}
let lastTop = null, lastCommon = null;
const atBest = () => state.hire === null || (lastTop && Math.round(state.hire * 100) === Math.round(lastTop.hire * 100));
function drawBeliefs(p) {
  const moved = {};
  const X = (h) => (h / 1.1) * 100;
  for (const b of BELIEFS) {
    const id = "b-" + b.key, v = Math.round(state.beliefs[b.key] * 100);
    $(id).value = v; $(id + "-v").textContent = num(v) + b.unit; $(id).setAttribute("aria-valuetext", num(v) + " Prozent");
    const [a, c] = [b.low, b.high].map((x) => ({ x, h: best({ ...p, [b.key]: x / 100 }).hire })).sort((m, n) => m.h - n.h);
    moved[b.key] = Math.round((c.h - a.h) * 100);
    const s = $(id + "-s"), same = Math.round(a.h * 100) === Math.round(c.h * 100);
    s.setAttribute("aria-label", same ? `Zwischen ${b.low} und ${b.high} Prozent bleibt die beste Zahl bei ${pct(a.h)}` : `Zwischen ${b.low} und ${b.high} Prozent bewegt sich die beste Zahl von ${pct(a.h)} bis ${pct(c.h)}`);
    s.title = same ? `${b.low} % und ${b.high} % ergeben dieselbe Zahl` : `${a.x} % ergibt ${pct(a.h)}, ${c.x} % ergibt ${pct(c.h)}`;
    const left = X(Math.min(a.h, 1.1)), right = X(Math.min(c.h, 1.1));
    const bar = el("span", { class: "bar", style: `left:${left}%;width:${Math.max(0, right - left)}%` });
    const kids = [bar];
    if (same) kids.push(el("span", { class: "end", style: `right:calc(${100 - left}% + 10px)`, text: `bleibt bei ${pct(a.h)}` }));
    else {
      kids.push(el("span", { class: "end", style: `right:calc(${100 - left}% + 8px)`, text: num(a.h * 100) }));
      kids.push(right > 88 ? el("span", { class: "end", style: `right:calc(${100 - right}% + 8px);color:#fff;top:12px`, text: num(c.h * 100) }) : el("span", { class: "end", style: `left:calc(${right}% + 8px)`, text: num(c.h * 100) }));
    }
    s.replaceChildren(...kids);
  }
  return moved;
}

/* ---------- Karte und Stimmen ---------- */
// Feste Stufen statt Verlauf, damit jede Zahl auf ihrem Feld gut lesbar bleibt.
const STEPS = [[0.3, "#ece9f8"], [0.45, "#cfc9ee"], [0.6, "#aba2e2"], [0.75, "#6457c4"], [0.9, "#453a9f"], [Infinity, "#2a2263"]];
const tone = (h) => STEPS.findIndex(([limit]) => h < limit);
function buildMap() {
  const head = el("tr", {}, el("th", { scope: "col", text: "KI-Anteil" }), ...MAP_G.map((g) => el("th", { scope: "col", text: (g > 0 ? "+" : "") + num(g) + " %" })));
  const body = [...MAP_A].reverse().map((a) => el("tr", {}, el("th", { scope: "row", text: a + " %" }), ...MAP_G.map((g) => {
    const b = el("button", { type: "button", "data-g": g, "data-a": a });
    b.addEventListener("click", () => toggleVoice(g, a));
    return el("td", {}, b);
  })));
  $("map").append(el("thead", {}, head), el("tbody", {}, ...body));
}
function toggleVoice(g, a) {
  const i = state.voices.findIndex((v) => v[0] === g && v[1] === a);
  if (i >= 0) state.voices.splice(i, 1);
  else { if (state.voices.length >= NAMES.length) state.voices.shift(); state.voices.push([g, a]); }
  schedule();
}
function drawMap(p) {
  for (const b of $("map").querySelectorAll("button")) {
    const g = +b.dataset.g, a = +b.dataset.a, q = { ...p, growth: g / 100, ai: a / 100 }, top = best(q), step = tone(top.hire);
    const dia = isDiamond(simulate(q, top.hire)[4].shape), voice = state.voices.findIndex((v) => v[0] === g && v[1] === a);
    b.style.background = STEPS[step][1]; b.style.color = step < 3 ? "#1d1842" : "#fff";
    b.replaceChildren(num(top.hire * 100));
    if (dia) b.append(el("span", { class: "dia" }));
    if (voice >= 0) b.append(el("span", { class: "tag", text: NAMES[voice] }));
    b.setAttribute("aria-pressed", voice >= 0);
    b.setAttribute("aria-label", `Wachstum ${num(g)} Prozent, KI ${a} Prozent, beste Zahl ${pct(top.hire)}${dia ? ", 2031 eine Raute" : ""}${voice >= 0 ? ", Stimme " + NAMES[voice] : ""}`);
  }
}
function drawVoices(p) {
  const v = state.voices, list = $("voiceList");
  $("clearVoices").hidden = $("useCommon").hidden = !v.length;
  if (!v.length) { $("commonOut").textContent = "offen"; $("commonText").textContent = "Noch keine Stimme. Ein Klick auf ein Feld setzt die erste."; list.replaceChildren(); return null; }
  const c = common(v.map(([g, a]) => ({ ...p, growth: g / 100, ai: a / 100 }))), tops = c.tops.map((t) => t.hire);
  lastCommon = c;
  $("commonOut").textContent = pct(c.hire);
  $("commonText").textContent = v.length === 1 ? "Mit nur einer Stimme ist das ihre beste Zahl."
    : c.worst < 5000 ? "Die Stimmen liegen so nah beieinander, dass sich der Streit für diese Entscheidung nicht lohnt."
    : `Die Vorstellungen reichen von ${pct(Math.min(...tops))} bis ${pct(Math.max(...tops))}. Mit ${pct(c.hire)} verliert keine Stimme mehr als ${mio(c.worst)} bis 2034.`;
  list.replaceChildren(...v.map(([g, a], i) => el("li", {}, el("b", { text: NAMES[i] }), el("span", { text: `${g > 0 ? "+" : ""}${num(g)} % Wachstum, ${a} % KI. Für sich beste Zahl ${pct(tops[i])}, Verlust mit der gemeinsamen Zahl ${mio(c.losses[i])}.` }))));
  return c;
}

/* ---------- Zwei Rauten ---------- */
function drawShapes(id, over) {
  const p = { ...DEFAULTS, ...over }, rows = simulate(p, best(p).hire);
  $(id).replaceChildren(...rows.map((r) => {
    const s = three(r.shape), k = 58 / 620;
    const bars = [2, 1, 0].map((l, i) => `<rect x="${(30 - (s[l] * k) / 2).toFixed(1)}" y="${2 + i * 17}" width="${(s[l] * k).toFixed(1)}" height="15" rx="2.5" fill="${l === 0 ? "#5b4fc0" : "#a59ddd"}"/>`).join("");
    const box = el("div", isDiamond(r.shape) ? { class: "is-dia" } : {});
    box.innerHTML = `<svg viewBox="0 0 60 54" role="img" aria-label="${r.year}: Einstieg ${num(s[0])}, Mitte ${num(s[1])}, Leitung ${num(s[2])}, ${isDiamond(r.shape) ? "Raute" : "Pyramide"}">${bars}</svg><span>${r.year}</span><span>${isDiamond(r.shape) ? "Raute" : "&nbsp;"}</span>`;
    return box;
  }));
}

/* ---------- Vorlage ---------- */
function priceNote(moved, P) {
  const names = { juniorPrice: "der Tagessatz für Einstiegsarbeit", fixedPrice: "der Anteil an Festpreisen", passOn: "der Rabatt an Kunden" };
  const strong = Object.keys(names).filter((k) => moved[k] >= 5), join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a.at(-1) : a[0]);
  if (!strong.length) return [el("h3", { text: "Worüber wir nicht streiten müssen" }), P("Vertragsform, Kundenrabatt und Tagessatz ändern den Deckungsbeitrag, aber kaum die Zahl der Einstellungen. Sie gehören in die Preisrunde.")];
  const most = Math.max(...strong.map((k) => moved[k])), text = join(strong.map((k) => names[k]));
  return [el("h3", { text: "Was wir vorher klären müssen" }), P(`Bei diesen Annahmen ${strong.length > 1 ? "zählen" : "zählt"} auch ${text}. Je nach Einschätzung verschiebt sich die beste Zahl um bis zu ${num(most)} Prozentpunkte.`)];
}
function drawMemo(p, rows, top, c, moved) {
  const today = startShape(p)[0][0], h = state.hire, b = state.beliefs, first = rows[0].graduates;
  const alt = (o) => pct(best({ ...p, ...o }).hire);
  const slow = b.growth - 0.03, fast = Math.min(0.9, b.ai * 2 || 0.1), yearly = (x) => num((x * 100) / p.aiRamp, 0);
  const own = Object.keys(state.own).length ? "mit eigenen Werten je Stufe" : "mit öffentlichen Durchschnittswerten je Stufe";
  const HEAD = ["Messwert", "Annahme", "Alarm", "Beste Zahl dann"];
  const row = (...cells) => el("tr", {}, ...cells.map((text, i) => el("td", { text, "data-l": HEAD[i] })));
  const P = (text, cls) => el("p", cls ? { text, class: cls } : { text });
  const kids = [
    el("h3", { text: "Beschlussvorschlag" }),
    P(`Für 2027 stellen wir ${pct(h)} des heutigen Jahrgangs ein. Das sind ${num(first)} statt ${num(today)} Einsteiger je ${num(rows[0].have.reduce((x, y) => x + y, 0) - first + today)} Beraterinnen und Berater. Die Zahl für 2028 legen wir erst fest, wenn die drei Messwerte unten vorliegen.`, "ask"),
    el("h3", { text: "Warum diese Zahl" }),
    P(`Wir rechnen mit ${num(b.growth * 100)} % mehr Projektarbeit pro Jahr und damit, dass ${num(b.ai * 100)} % der Einstiegsarbeit bis 2031 wegfallen. Die rechnerisch beste Zahl ist dann ${pct(top.hire)}. ${top.total - rows.at(-1).total < 500 ? "Der Vorschlag entspricht ihr." : `Der Vorschlag kostet bis 2034 ${mio(top.total - rows.at(-1).total)} gegenüber dieser Zahl.`} Ohne Einstellungen läge das Ergebnis ${mio(top.total - result(p, 0))} unter dem besten, mit so vielen wie heute ${mio(top.total - result(p, 1))}.`)
  ];
  if (c && state.voices.length > 1) kids.push(P(`In der Runde liegen die Einschätzungen zwischen ${pct(Math.min(...c.tops.map((t) => t.hire)))} und ${pct(Math.max(...c.tops.map((t) => t.hire)))}. Mit ${pct(c.hire)} verliert keine davon mehr als ${mio(c.worst)}.`));
  kids.push(...priceNote(moved, P),
    el("h3", { text: "Woran wir Ende 2027 merken, dass wir falsch liegen" }),
    el("table", {}, el("thead", {}, el("tr", {}, ...HEAD.map((t) => el("th", { scope: "col", text: t })))),
      el("tbody", {},
        row("Wachstum der Projektarbeit 2027", `${num(b.growth * 100)} %`, `${num(slow * 100)} % oder weniger`, alt({ growth: slow })),
        row("Einstiegsstunden je vergleichbarem Projekt gegenüber heute", `minus ${yearly(b.ai)} %`, `minus ${yearly(fast)} % oder mehr`, alt({ ai: fast })),
        row("Offene Stellen für Erfahrene, die am Ende besetzt werden", `${num(b.hireable * 100)} %`, "30 % oder weniger", alt({ hireable: Math.min(b.hireable, 0.3) })))),
    el("p", { class: "note", text: `Gerechnet ${own}, ohne interne Daten von Capgemini. Modell und Quellen auf derselben Seite. Stand 30. Dezember 2026.` }));
  $("memo").replaceChildren(...kids);
}

/* ---------- Eigene Zahlen ---------- */
const COLS = [
  { key: "headcount", name: "Personen heute", step: 1, min: 0, max: 100000, get: (p, l) => Math.round(startShape(p)[l].reduce((a, b) => a + b, 0)), scale: 1 },
  { key: "attrition", name: "Fluktuation in %", step: 0.1, min: 0, max: 60, scale: 100 },
  { key: "pay", name: "Vergütung in Tsd. €", step: 1, min: 20, max: 1000, scale: 1 },
  { key: "rate", name: "Tagessatz in €", step: 50, min: 100, max: 10000, scale: 1 },
  { key: "utilisation", name: "Auslastung in %", step: 1, min: 5, max: 100, scale: 100 }
];
function buildOwn() {
  const show = (c, l) => +(c.get ? c.get(params(), l) : params()[c.key][l] * c.scale).toFixed(1);
  $("own").replaceChildren(el("thead", {}, el("tr", {}, el("th", { scope: "col", text: "Stufe" }), ...COLS.map((c) => el("th", { scope: "col", text: c.name })))),
    el("tbody", {}, ...LEVELS.map((name, l) => el("tr", {}, el("th", { scope: "row", text: name }), ...COLS.map((c) => {
      const i = el("input", { type: "number", min: c.min, max: c.max, step: "any", value: show(c, l), "aria-label": `${c.name}, ${name}`, inputmode: "decimal" });
      i.addEventListener("change", () => {
        if (i.value === "" || !i.checkValidity()) { i.reportValidity(); return; }
        const cur = c.get ? LEVELS.map((_, k) => c.get(params(), k)) : [...params()[c.key]];
        cur[l] = +i.value / c.scale;
        if (c.key === "headcount" && cur[0] <= 0) { i.setCustomValidity("Im Einstieg muss mindestens eine Person sein."); i.reportValidity(); i.setCustomValidity(""); return; }
        state.own[c.key] = cur; state.hire = null; schedule();
      });
      return el("td", {}, i);
    })))));
}
function drawYears(rows) {
  const head = ["Jahr", "Neue Einsteiger", "Einstieg", "Mitte", "Leitung", "Am Markt gesucht", "Ohne Projekt", "Deckungsbeitrag"];
  $("yearsTable").replaceChildren(el("thead", {}, el("tr", {}, ...head.map((t) => el("th", { scope: "col", text: t })))), el("tbody", {}, ...rows.map((r) => {
    const s = three(r.shape);
    return el("tr", {}, ...[r.year, num(r.graduates), num(s[0]), num(s[1]), num(s[2]), num(r.lateral.reduce((a, b) => a + b, 0)), num(r.bench), mio(r.margin)].map((t) => el("td", { text: t })));
  })));
}
function buildSources() {
  $("sources").append(el("thead", {}, el("tr", {}, ...["Größe", "Wert im Modell", "Quelle", "Art"].map((t) => el("th", { scope: "col", text: t })))),
    el("tbody", {}, ...SOURCES.map((s) => {
      const src = el("td"); src.append(s.note + " ");
      (s.links || []).forEach(([t, u], i) => { if (i) src.append(", "); src.append(el("a", { href: u, text: t })); });
      return el("tr", s.id ? { id: s.id } : {}, el("td", { text: s.name }), el("td", { text: s.value }), src, el("td", { text: s.kind }));
    })));
}

/* ---------- Ablauf ---------- */
function render() {
  const p = params(), top = best(p);
  lastTop = top;
  if (state.hire === null) state.hire = top.hire;
  const rows = simulate(p, state.hire);
  drawDots(p, rows); drawDecision(p, rows, top); drawMap(p);
  drawMemo(p, rows, top, drawVoices(p), drawBeliefs(p)); drawYears(rows);
  $("year").value = state.year; $("year").setAttribute("aria-valuetext", String(state.year));
}
let queued = false;
function schedule() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } }

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has("a")) return;
  const vals = q.get("a").split("_").map(Number);
  if (vals.length === BELIEFS.length && vals.every((v, i) => v >= BELIEFS[i].min && v <= BELIEFS[i].max)) BELIEFS.forEach((b, i) => (state.beliefs[b.key] = vals[i] / 100));
  const h = Number(q.get("e")); if (q.has("e") && h >= 0 && h <= 150) state.hire = h / 100;
  if (q.has("s")) state.voices = q.get("s").split(".").map((x) => x.split("_").map(Number)).filter(([g, a]) => MAP_G.includes(g) && MAP_A.includes(a)).slice(0, NAMES.length);
}
function link() {
  const a = BELIEFS.map((b) => Math.round(state.beliefs[b.key] * 100)).join("_"), s = state.voices.map((v) => v.join("_")).join(".");
  return `${location.origin}${location.pathname}#a=${a}&e=${Math.round(state.hire * 100)}&s=${s}`;
}

buildBeliefs(); buildMap(); buildOwn(); buildSources();
drawShapes("shapesSlump", { growth: -0.03, ai: 0 }); drawShapes("shapesAi", { growth: 0.05, ai: 0.65 });
let timer = null;
const stop = () => { clearInterval(timer); timer = null; $("play").textContent = "Jahre abspielen"; };
$("play").addEventListener("click", () => {
  if (timer) return stop();
  if (state.year === 2034) state.year = START_YEAR;
  $("play").textContent = "Anhalten"; render();
  timer = setInterval(() => { state.year++; const t = params(); drawDots(t, simulate(t, state.hire)); $("year").value = state.year; if (state.year >= 2034) stop(); }, 1100);
});
$("year").addEventListener("input", (e) => { stop(); state.year = +e.target.value; const p = params(); drawDots(p, simulate(p, state.hire)); e.target.setAttribute("aria-valuetext", e.target.value); });
$("hire").addEventListener("input", (e) => { state.hire = +e.target.value / 100; schedule(); });
$("useBest").addEventListener("click", () => { state.hire = null; render(); $("hire").focus(); });
$("resetBeliefs").addEventListener("click", () => { BELIEFS.forEach((b) => (state.beliefs[b.key] = DEFAULTS[b.key])); state.hire = null; render(); });
$("useCommon").addEventListener("click", () => { state.hire = lastCommon.hire; render(); $("h-vorlage").focus(); $("vorlage").scrollIntoView(); });
$("clearVoices").addEventListener("click", () => { state.voices = []; render(); });
$("resetOwn").addEventListener("click", () => { state.own = {}; state.hire = null; $("startGrowth").value = DEFAULTS.startGrowth * 100; buildOwn(); render(); });
$("startGrowth").addEventListener("change", (e) => { if (e.target.value === "" || !e.target.checkValidity()) { e.target.reportValidity(); return; } state.own.startGrowth = +e.target.value / 100; state.hire = null; if (!state.own.headcount) buildOwn(); render(); });
$("print").addEventListener("click", () => { document.body.classList.add("memo-only"); window.print(); });
addEventListener("afterprint", () => document.body.classList.remove("memo-only"));
$("share").addEventListener("click", async (e) => {
  const b = e.currentTarget, old = "Link zu diesem Stand kopieren";
  try { await navigator.clipboard.writeText(link()); b.textContent = "Link kopiert"; }
  catch { history.replaceState(null, "", link()); b.textContent = "Link steht jetzt in der Adresszeile"; }
  setTimeout(() => (b.textContent = old), 2500);
});
let w = innerWidth;
addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; schedule(); } });
render();
document.fonts?.ready.then(schedule);
