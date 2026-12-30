// Rechenmodell: eine Beratungseinheit mit 1.000 Beraterinnen und Beratern, Jahr für Jahr von 2027 bis 2034.
// Läuft unverändert im Browser und in Node (Tests, Skripte).

export const LEVELS = ["Einstieg", "Senior Consultant", "Manager", "Senior Manager", "Director und VP"];
export const START_YEAR = 2027;

export const DEFAULTS = {
  years: 8,            // 2027 bis 2034: der Jahrgang 2027 wird 2033 zu Managern
  decisionYears: 3,    // die Entscheidung gilt für die Jahrgänge 2027, 2028 und 2029
  total: 1000,
  // Annahmen, über die man streiten kann
  ai: 0.25,            // Anteil der Einstiegsarbeit, der bis 2031 wegfällt
  growth: 0.05,        // Wachstum der Projektarbeit pro Jahr
  fixedPrice: 0.65,    // Anteil Festpreis und Ergebnis am Umsatz
  passOn: 0.5,         // Anteil der Ersparnis, den Kunden bei Festpreisen bekommen
  juniorPrice: 1,      // Tagessatz für Einstiegsarbeit gegenüber heute
  hireable: 1,         // Anteil der Lücken ab Senior Consultant, der am Markt zu füllen ist
  // Rahmen
  aiSenior: 0.5,       // KI wirkt auf Arbeit von Senior Consultants halb so stark
  aiRamp: 5,           // Jahre bis zur vollen Wirkung (2031)
  startGrowth: 0.05,   // Wachstum, mit dem die heutige Form entstanden ist
  attrition: [0.223, 0.223, 0.171, 0.128, 0.128],
  stay: [3, 3, 3, 4],
  pay: [69, 89, 108, 144, 203],            // Tsd. Euro Gesamtvergütung pro Jahr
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

// hire: Einstellungen als Anteil des heutigen Jahrgangs (1 = so viele wie heute)
export function simulate(params, hire) {
  const p = params;
  let N = startShape(p);
  const cohortToday = N[0][0];
  const need0 = N.map(sum);
  const rows = [];
  let total = 0;
  for (let t = 0; t < p.years; t++) {
    if (t > 0) N = ageOneYear(N, p.attrition);
    const ai = p.ai * Math.min(1, (t + 1) / p.aiRamp);
    const volume = Math.pow(1 + p.growth, t);
    const before = need0.map((x) => x * volume);
    const need = before.map((x, l) => (l === 0 ? x * (1 - ai) : l === 1 ? x * (1 - ai * p.aiSenior) : x));

    N[0][0] = 0;
    const graduates = t < p.decisionYears
      ? hire * cohortToday * Math.pow(1 + p.startGrowth, t)
      : Math.max(0, need[0] - sum(N[0]));
    N[0][0] = graduates;

    // Wer oben übrig ist, übernimmt Arbeit der Stufe darunter.
    const have = N.map(sum);
    const used = [], gap = [];
    let spare = 0;
    for (let l = 4; l >= 0; l--) {
      const available = have[l] + spare;
      used[l] = Math.min(available, need[l]);
      gap[l] = need[l] - used[l];
      spare = available - used[l];
    }
    const bench = spare;

    // Lücken ab Senior Consultant werden am Markt gefüllt, mit Verzögerung und Aufschlag.
    const lateral = gap.map((x, l) => (l === 0 ? 0 : x * p.hireable));
    const working = used.map((x, l) => x + lateral[l] * (1 - p.vacancy));
    const lead = Math.min(1, ...[2, 3, 4].map((l) => (need[l] > 0 ? (working[l] * (1 + p.managerStretch)) / need[l] : 1)));

    let timeRevenue = 0, fixedRevenue = 0;
    for (let l = 0; l < 5; l++) {
      const perHead = (p.rate[l] * (l === 0 ? p.juniorPrice : 1) * p.days * p.utilisation[l]) / 1000;
      const done = l < 2 ? (need[l] > 0 ? Math.min(1, working[l] / need[l]) : 1) * lead : lead;
      timeRevenue += need[l] * perHead * done;
      fixedRevenue += before[l] * perHead * done;
    }
    const saved = fixedRevenue > 0 ? 1 - timeRevenue / fixedRevenue : 0;
    const revenue = (1 - p.fixedPrice) * timeRevenue + p.fixedPrice * fixedRevenue * (1 - p.passOn * saved);

    let cost = graduates * p.graduateCost;
    for (let l = 0; l < 5; l++) {
      const own = p.pay[l] * p.payroll + p.overhead;
      const bought = p.pay[l] * (1 + p.lateralPremium) * p.payroll + p.overhead;
      cost += have[l] * own + lateral[l] * (1 - p.vacancy) * bought + lateral[l] * p.searchFee * p.pay[l];
    }
    const margin = revenue - cost;
    total += margin;
    rows.push({ year: START_YEAR + t, graduates, have, need, gap, lateral, bench, lead, revenue, cost, margin, total, shape: have.map((x, l) => x + lateral[l]) });
    for (let l = 1; l < 5; l++) N[l][0] += lateral[l];
  }
  return rows;
}

function ageOneYear(N, attrition) {
  const next = N.map((row) => row.map(() => 0));
  let promoted = 0;
  for (let l = 0; l < 5; l++) {
    const stay = N[l].map((x) => x * (1 - attrition[l]));
    if (l === 4) { next[4][0] = stay[0] + promoted; break; }
    next[l][0] = promoted;
    for (let k = 0; k + 1 < stay.length; k++) next[l][k + 1] = stay[k];
    promoted = stay[stay.length - 1];
  }
  return next;
}

export const result = (p, hire) => simulate(p, hire).at(-1).total;

// Beste Einstellung zwischen 0 und 150 Prozent des heutigen Jahrgangs, in ganzen Prozent.
export function best(p) {
  let lo = 0, hi = 150;
  const memo = new Map();
  const f = (i) => { if (!memo.has(i)) memo.set(i, result(p, i / 100)); return memo.get(i); };
  for (let step = 10, first = true; ; ) {
    let top = lo;
    for (let i = lo; i <= hi; i += step) if (f(i) > f(top) + 1e-9) top = i;
    if (step === 1) return { hire: top / 100, total: f(top) };
    lo = Math.max(0, top - step); hi = Math.min(150, top + step); step = 1;
  }
}

// Raute nach BDU: der Schwerpunkt liegt auf der mittleren Ebene (Senior Consultants und Manager).
export const isDiamond = (shape) => shape[1] + shape[2] > shape[0];

// Mehrere Einschätzungen, eine Zahl: die Einstellung mit dem kleinsten größten Verlust.
export function common(views) {
  const tops = views.map(best);
  let pick = null;
  for (let i = 0; i <= 150; i++) {
    const losses = views.map((v, k) => tops[k].total - result(v, i / 100));
    const worst = Math.max(...losses);
    if (!pick || worst < pick.worst - 1e-9) pick = { hire: i / 100, worst, losses };
  }
  return { ...pick, tops };
}
