// Rechenmodell: eine Beratungseinheit mit heute 1.000 Beraterinnen und Beratern, Jahr für Jahr von 2027 bis 2034.
// Entschieden wird nur die Zahl der Einstellungen 2027. Ab 2028 stellt die Einheit so viele Einsteiger ein,
// wie Arbeit da ist, die sonst niemand macht.
// Läuft unverändert im Browser und in Node (Tests, Skripte).

export const LEVELS = ["Einstieg", "Senior Consultant", "Manager", "Senior Manager", "Director und VP"];
export const START_YEAR = 2027;

export const DEFAULTS = {
  years: 8,            // 2027 bis 2034: der Jahrgang 2027 wird 2033 zu Managern
  total: 1000,
  // Annahmen, über die man streiten kann
  growth: 0.03,        // Wachstum der Projektarbeit pro Jahr, gerundet nach dem Konzernumsatz in der Region mit Deutschland
  leave: 1,            // Fluktuation ab 2027 gegenüber heute
  ai27: 0.05,          // Anteil der Einstiegsarbeit, der schon 2027 wegfällt
  ai31: 0.25,          // Anteil der Einstiegsarbeit, der bis 2031 wegfällt, dazwischen gleichmäßig
  fixedPrice: 0.65,    // Anteil Festpreis und Ergebnis am Umsatz
  passOn: 0.5,         // Anteil der Ersparnis, den Kunden bei Festpreisen bekommen
  juniorPrice: 1,      // Tagessatz für Einstiegsarbeit gegenüber heute
  hireable: 1,         // Anteil der Lücken ab Senior Consultant, der am Markt zu füllen ist
  offshore: 0,         // Anteil der Einstiegsarbeit, der ab 2027 zusätzlich an Near- und Offshore-Teams geht
  firstYear: 1,        // Anteil des ersten Jahres, den neue Absolventen schon arbeiten (1 = Start im Januar)
  // Rahmen
  aiSenior: 0.5,       // KI wirkt auf Arbeit von Senior Consultants halb so stark
  ramp: 4,             // Jahre von 2027 bis zum vollen Wegfall (2031)
  startGrowth: 0.05,   // Wachstum, mit dem die heutige Form entstanden ist
  attrition: [0.223, 0.171, 0.128, 0.128, 0.128], // Konzernstufen A und B, C, dann D bis F
  stay: [3, 3, 3, 4],
  pay: [61, 72, 90, 119, 158],             // Tsd. Euro pro Jahr, Angaben von Beschäftigten bei Capgemini Invent
  payroll: 1.21,       // Arbeitgeberanteile
  overhead: 18,        // Tsd. Euro je Kopf für Büro, Technik, Weiterbildung
  rate: [950, 1150, 1350, 1500, 1600],     // Euro pro Tag
  utilisation: [0.75, 0.75, 0.70, 0.60, 0.45],
  days: 220,
  searchFee: 0.275,    // Personalberatung, Anteil am Zieleinkommen
  lateralPremium: 0.10,
  vacancy: 0.5,        // Anteil des ersten Jahres, in dem die Stelle leer bleibt
  graduateCost: 10,    // Tsd. Euro je Einstellung für Auswahl und Einarbeitung
  managerStretch: 0.05 // so viel mehr Arbeit fängt die Führung ab, bevor Projekte ausfallen
};

const sum = (a) => a.reduce((x, y) => x + y, 0);

// Heutige Form: was sich einstellt, wenn Jahrgänge mit konstantem Wachstum eingestellt werden,
// nach fester Zeit aufsteigen und mit der Fluktuation ihrer Stufe gehen.
export function startShape(p) {
  const g = 1 + p.startGrowth;
  const cohorts = [];
  let inflow = 1;
  for (let l = 0; l < 4; l++) {
    const row = [];
    let x = inflow;
    for (let k = 0; k < p.stay[l]; k++) { row.push(x); x = (x * (1 - p.attrition[l])) / g; }
    cohorts.push(row);
    inflow = x;
  }
  cohorts.push([inflow / (1 - (1 - p.attrition[4]) / g)]);
  if (p.headcount) return cohorts.map((row, l) => { const s = sum(row); return row.map((x) => (x / s) * p.headcount[l]); });
  const t = sum(cohorts.flat());
  return cohorts.map((row) => row.map((x) => (x / t) * p.total));
}

function setup(p) {
  const start = startShape(p), today = start.map(sum);
  // Fangen Neue erst im Lauf des Jahres an, gilt das auch für den heutigen Jahrgang. Sonst wäre heute zu viel Arbeit da.
  today[0] -= (1 - p.firstYear) * start[0][0];
  const leave = (f) => p.attrition.map((x) => Math.min(1, x * f));
  // growthLater und leaveLater ab 2028 braucht nur die Prüfung, ob allein das Jahr 2027 zählt.
  return { start, cohort: start[0][0], today, leave: leave(p.leave), leaveLater: leave(p.leaveLater ?? p.leave), growthLater: p.growthLater ?? p.growth, last: Math.max(p.ai27, p.ai31) };
}

// hire: Einstellungen 2027 als Anteil des heutigen Jahrgangs (1 = so viele wie heute).
// fixedYears: so viele Jahre wird diese Zahl festgeschrieben, danach entscheidet die Arbeit.
export function simulate(p, hire, fixedYears = 1, s = setup(p)) {
  let N = s.start, total = 0;
  const rows = [];
  for (let t = 0; t < p.years; t++) {
    N = ageOneYear(N, t ? s.leaveLater : s.leave);
    const ai = p.ai27 + (s.last - p.ai27) * Math.min(1, t / p.ramp);
    const volume = (1 + p.growth) * Math.pow(1 + s.growthLater, t);
    // Was an andere Länder geht, brauchen die eigenen Einsteiger nicht mehr zu tun. Sein Deckungsbeitrag hängt nicht an der Zahl und zählt hier nicht mit.
    const before = s.today.map((x, l) => x * volume * (l === 0 ? 1 - p.offshore : 1));
    const need = before.map((x, l) => (l === 0 ? x * (1 - ai) : l === 1 ? x * (1 - ai * p.aiSenior) : x));

    // Wer oben übrig ist, übernimmt Arbeit der Stufe darunter. Erst danach steht fest, wie viele Einsteiger fehlen.
    const have = N.map(sum), used = [], gap = [];
    let spare = 0;
    const assign = (l) => {
      const available = have[l] + spare;
      used[l] = Math.min(available, need[l]);
      gap[l] = need[l] - used[l];
      spare = available - used[l];
    };
    for (let l = 4; l > 0; l--) assign(l);
    const above = spare;
    const graduates = t < fixedYears ? hire * s.cohort : Math.max(0, need[0] - have[0] - spare) / p.firstYear;
    N[0][0] = graduates;
    const heads = have[0] + graduates;
    have[0] += graduates * p.firstYear;
    assign(0);
    const bench = spare;

    // Lücken ab Senior Consultant werden am Markt gefüllt, mit Verzögerung und Aufschlag.
    const lateral = gap.map((x, l) => (l === 0 ? 0 : x * p.hireable));
    const working = used.map((x, l) => x + lateral[l] * (1 - p.vacancy));
    let lead = 1;
    for (let l = 2; l < 5; l++) if (need[l] > 0) lead = Math.min(lead, (working[l] * (1 + p.managerStretch)) / need[l]);

    let timeRevenue = 0, fixedRevenue = 0;
    for (let l = 0; l < 5; l++) {
      const perHead = (p.rate[l] * (l === 0 ? p.juniorPrice : 1) * p.days * p.utilisation[l]) / 1000;
      const done = l < 2 ? (need[l] > 0 ? Math.min(1, working[l] / need[l]) : 1) * lead : lead;
      timeRevenue += need[l] * perHead * done;
      fixedRevenue += before[l] * perHead * done;
    }
    const revenue = (1 - p.fixedPrice) * timeRevenue + p.fixedPrice * (fixedRevenue - p.passOn * (fixedRevenue - timeRevenue));

    let cost = graduates * p.graduateCost;
    for (let l = 0; l < 5; l++) {
      const own = p.pay[l] * p.payroll + p.overhead;
      const bought = p.pay[l] * (1 + p.lateralPremium) * p.payroll + p.overhead;
      cost += have[l] * own + lateral[l] * (1 - p.vacancy) * bought + lateral[l] * p.searchFee * p.pay[l];
    }
    const margin = revenue - cost;
    total += margin;
    rows.push({ year: START_YEAR + t, graduates, have, need, gap, above, lateral, bench, lead, revenue, cost, margin, total, shape: have.map((x, l) => (l ? x + lateral[l] : heads)) });
    for (let l = 1; l < 5; l++) N[l][0] += lateral[l];
  }
  return rows;
}

// Alle werden ein Jahr älter. Gibt neue Listen zurück, der Platz für den neuen Jahrgang ist leer.
function ageOneYear(N, leave) {
  const next = N.map((row) => row.map(() => 0));
  let promoted = 0;
  for (let l = 0; l < 5; l++) {
    const stay = N[l].map((x) => x * (1 - leave[l]));
    if (l === 4) { next[4][0] = stay[0] + promoted; break; }
    next[l][0] = promoted;
    for (let k = 0; k + 1 < stay.length; k++) next[l][k + 1] = stay[k];
    promoted = stay[stay.length - 1];
  }
  return next;
}

export const result = (p, hire, fixedYears) => simulate(p, hire, fixedYears).at(-1).total;

const MAX = 150;
function totals(p) {
  const s = setup(p), memo = new Map();
  return (i) => { if (!memo.has(i)) memo.set(i, simulate(p, i / 100, 1, s).at(-1).total); return memo.get(i); };
}

// Beste Einstellung zwischen 0 und 150 Prozent des heutigen Jahrgangs, in ganzen Prozent.
// Es kann zwei Gipfel geben. Deshalb erst grob über alles, dann fein um die drei besten Stellen.
export function best(p, f = totals(p)) {
  const coarse = [];
  for (let i = 0; i <= MAX; i += 5) coarse.push(i);
  let top = 0;
  for (const c of coarse.sort((a, b) => f(b) - f(a)).slice(0, 3)) for (let i = Math.max(0, c - 4); i <= Math.min(MAX, c + 4); i++) if (f(i) > f(top) + 1e-9) top = i;
  return { hire: top / 100, total: f(top) };
}

// Die Lücke 2027 in vier Zahlen. So viele Stellen gibt es im Einstieg, so viele Leute sind noch da, so viele übernehmen Erfahrene, der Rest fehlt.
// KI bis 2031 kommt hier nicht vor. Deshalb kann die Frage warten, solange 2028 neu entschieden wird.
export function shortfall(p) {
  const r = simulate(p, 0)[0], work = r.need[0], stay = r.have[0], help = Math.min(r.above, Math.max(0, work - stay));
  const open = Math.max(0, work - stay - help);
  return { today: setup(p).today[0], work, stay, help, open, hires: open / p.firstYear };
}

// Zwei Zahlen gelten als fast gleich gut, wenn sie bis 2034 höchstens 2.000 Euro je Person der Einheit trennen, bei 1.000 Personen also 2 Mio. Euro.
// Der Unterschied ist kleiner als das, was die Annahmen hergeben. Dieselbe Grenze entscheidet, welche Frage warten kann.
export const closeTo = (p) => 2 * (p.headcount ? sum(p.headcount) : p.total);
export const nearBest = (p, f = totals(p), top = best(p, f)) => ranges((i) => top.total - f(i) <= closeTo(p));
function ranges(ok, from = 0) {
  const parts = [];
  for (let i = from; i <= MAX; i++) if (ok(i)) { const last = parts.at(-1); if (last && last[1] === i - 1) last[1] = i; else parts.push([i, i]); }
  return parts.map(([a, b]) => [a / 100, b / 100]);
}

// Was ein Irrtum kostet, wird überall gleich gerechnet. Die Einheit plant nach einem der Werte, und ein anderer tritt ein. Gezählt wird der größte Verlust.
function wrong(cases) {
  const tops = cases.map((q) => best(q)), hires = tops.map((t) => t.hire);
  return { hires, cost: Math.max(...cases.flatMap((q, i) => hires.map((h) => tops[i].total - result(q, h)))) };
}

// Wie weit bewegt eine Annahme die beste Zahl, und was kostet es, sich bei ihr zu irren?
// Fünf Werte zwischen dem unteren und dem oberen, weil die Kurve nicht immer gerade läuft.
export function spread(p, { key, low, high }) {
  const { hires, cost } = wrong([0, 1, 2, 3, 4].map((i) => ({ ...p, [key]: (low + ((high - low) * i) / 4) / 100 })));
  return { lo: Math.min(...hires), hi: Math.max(...hires), cost, first: hires[0], last: hires[4] };
}

// Spannen für die Balken, in Prozent.
export const SPANS = { growth: [0, 10], leave: [80, 115], ai27: [0, 10], ai31: [10, 65], offshore: [0, 10], hireable: [30, 100], juniorPrice: [70, 100], fixedPrice: [35, 90], firstYear: [50, 100] };

// Was kostet es, sich über KI bis 2031 zu irren? Was 2027 wegfällt, ist 2031 immer noch weg.
export const laterCost = (p) => spread(p, { key: "ai31", low: Math.max(SPANS.ai31[0], p.ai27 * 100), high: SPANS.ai31[1] }).cost;

// Bei welchem Wachstum oder welcher Fluktuation zählt der Blick auf 2031 doch? Erst grob nach oben suchen, dann beide Grenzen auf ein Zehntel (Wachstum) und ein Prozent (Fluktuation) genau.
export function whenLaterMatters(p) {
  const far = (o) => laterCost({ ...p, ...o }) > closeTo(p);
  const band = (key, coarse, fine, steps, unit) => {
    const at = (i) => Math.round((p[key] + i * fine) * unit) / unit, hit = (i) => far({ [key]: at(i) }), jump = Math.round(coarse / fine);
    let i = 0; while (i <= steps && !hit(i)) i += jump;
    if (i > steps) return null;
    let a = i, z = i;
    while (a > 0 && hit(a - 1)) a--;
    while (z < steps && hit(z + 1)) z++;
    return [at(a), at(z), z === steps];
  };
  return { growth: band("growth", .005, .001, 60, 1000), leave: band("leave", .02, .01, 20, 100) };
}

// Raute nach BDU: der Schwerpunkt liegt auf der mittleren Ebene (Senior Consultants und Manager).
export const isDiamond = (shape) => shape[1] + shape[2] > shape[0];

// Mehrere Einschätzungen, eine Zahl: die Einstellung mit dem kleinsten größten Verlust.
// signed: so viel ist schon unterschrieben, weniger geht nicht mehr.
// range: Zahlen, bei denen der größte Verlust fast genauso klein ist. ruling: die Antworten, von denen er kommt.
export function common(views, signed = 0) {
  const fs = views.map(totals), tops = views.map((v, k) => best(v, fs[k])), from = Math.min(MAX, Math.ceil(signed * 100 - 1e-9));
  const losses = (i) => fs.map((f, k) => tops[k].total - f(i)), worst = (i) => Math.max(...losses(i));
  let pick = from;
  for (let i = from; i <= MAX; i++) if (worst(i) < worst(pick) - 1e-9) pick = i;
  const lost = losses(pick), most = worst(pick), limit = closeTo(views[0]);
  // Ein Prozent weniger oder mehr trifft jeweils eine andere Antwort am härtesten. Diese beiden halten die Zahl fest.
  const hardest = (i) => { const l = losses(Math.max(from, Math.min(MAX, i))); return l.indexOf(Math.max(...l)); };
  return { hire: pick / 100, worst: most, losses: lost, tops, views, range: ranges((i) => worst(i) <= most + limit, from), ruling: [...new Set([hardest(pick - 1), hardest(pick + 1)])] };
}

// Worüber muss die Runde reden? Je Frage wandern nur die Antworten auf diese Frage, alle anderen stehen auf dem mittleren Wert.
const QUESTIONS = ["growth", "leave", "ai27", "offshore", "ai31"];
export const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function stakes(views) {
  const mid = { ...views[0] };
  for (const k of QUESTIONS) mid[k] = median(views.map((v) => v[k]));
  return QUESTIONS.map((key) => {
    const values = [...new Set(views.map((v) => v[key]))].sort((a, b) => a - b);
    const { hires, cost } = wrong(values.map((v) => ({ ...mid, [key]: v })));
    return { key, low: values[0], high: values.at(-1), lo: Math.min(...hires), hi: Math.max(...hires), cost };
  }).sort((a, b) => b.cost - a.cost || b.hi - b.lo - (a.hi - a.lo));
}
