// Rechnet jede Zahl nach, die im Fließtext der Seite steht.
import { DEFAULTS, SPANS, best, nearBest, result, simulate, spread, startShape } from "../public/model.js";
import { lookBack } from "../public/history.js";
const r = Math.round, P = (o = {}) => ({ ...DEFAULTS, ...o }), top = (o) => best(P(o)), hire = (o) => r(top(o).hire * 100);
const mio = (x) => (x / 1000).toFixed(1).replace(".", ","), range = (o) => nearBest(P(o)).map(([a, b]) => `${r(a * 100)} bis ${r(b * 100)}`).join(" und ");
const move = (key, o = {}) => { const p = P(o); return spread(p, { key, low: SPANS[key][0], high: SPANS[key][1] }, best(p).hire); };
const swing = (key, o) => { const m = move(key, o); return r(m.hi * 100) - r(m.lo * 100); };
const KEYS = ["growth", "leave", "ai27", "ai31"];
export const robust = {
  "Beförderung nach 2, 2, 3, 3 Jahren": { stay: [2, 2, 3, 3] }, "Beförderung nach 3, 4, 4, 5 Jahren": { stay: [3, 4, 4, 5] },
  "Fluktuation immer ein Viertel höher": { attrition: DEFAULTS.attrition.map((x) => x * 1.25) }, "Fluktuation immer ein Viertel niedriger": { attrition: DEFAULTS.attrition.map((x) => x * .75) },
  "Tagessätze 1.400 bis 3.200 €": { rate: [1400, 1800, 2200, 2700, 3200] }, "KI wirkt bei Senior Consultants gar nicht": { aiSenior: 0 }, "KI wirkt bei Senior Consultants voll": { aiSenior: 1 },
  "Bisher 8 % Wachstum": { startGrowth: .08 }, "Bisher kein Wachstum": { startGrowth: 0 }, "Nur 30 % der Lücken von außen zu füllen": { hireable: .3 }
};
export const table = Object.fromEntries(Object.entries(robust).map(([n, o]) => [n, Object.fromEntries(KEYS.map((k) => [k, swing(k, o)]))]));

// Wann zählt der Blick auf 2031 doch? Jeder ganze Prozentwert für Nachfrage und KI 2027 von 0 bis 10, je vier Zukünfte, jede gegen jede.
const futures = [.1, .25, .45, .65];
export const grid = Array.from({ length: 121 }, (_, i) => {
  const growth = Math.floor(i / 11), now = i % 11, views = futures.map((ai31) => P({ growth: growth / 100, ai27: now / 100, ai31 })), tops = views.map((v) => best(v)), hires = tops.map((t) => r(t.hire * 100));
  return { growth, now, swing: Math.max(...hires) - Math.min(...hires), cost: Math.max(...views.flatMap((v, k) => tops.map((t) => tops[k].total - result(v, t.hire)))) };
});
const most = (key, rows = grid) => Math.max(...rows.map((x) => x[key])), inRange = grid.filter((x) => x.growth >= 5 && x.growth <= 8);
const rows = Object.values(table), base = top(), start = startShape(P());
const turn = P({ ai31: .65 }), tops = best(turn), stop = simulate(P(), 0), jumpAt = (growth) => P({ growth, ai27: .1, ai31: .65 });
const back = lookBack(), dear = back.reduce((a, b) => (b.cost > a.cost ? b : a));
export const BDU_PAY = [69, 89, 108, 144, 203];
const payRate = [hire({ pay: BDU_PAY }), ...[.8, 1.2].map((f) => hire({ rate: DEFAULTS.rate.map((x) => x * f) }))];
const WORDS = ["null", "einem", "zwei", "drei", "vier", "fünf", "sechs", "sieben"];
let jump = 0; while (jump < 100 && hire({ ramp: 1, ai31: (jump + 1) / 100 }) >= base.hire * 100 - 12) jump++;
export const facts = {
  bestPct: r(base.hire * 100), near: range(), bestFlat: hire({ growth: .005 }), best5: hire({ growth: .05 }), cheaper: hire({ juniorPrice: .65 }), stay5: hire({ stay: [5, 3, 3, 4] }),
  endLow: hire({ ai31: .1 }), endHigh: r(tops.hire * 100), endMost: most("swing", inRange), endMostCost: mio(most("cost", inRange)), endFrom4: Math.min(...grid.filter((x) => x.growth === 4 && x.cost > 1000).map((x) => x.now)),
  evenLow: hire({ ai27: .02, ai31: .1 }), evenHigh: hire({ ai27: .13, ai31: .65 }), planLoss: r((tops.total - result(turn, base.hire, 3)) / 1000),
  turn31: r((simulate(turn, tops.hire)[4].graduates / start[0][0]) * 100), cohort: r(start[0][0]),
  marginBase: r(base.total / 1000), stopShare: ((base.total - result(P(), 0)) / base.total * 100).toFixed(1).replace(".", ","), stopCatchup: r(stop[1].graduates), jump,
  offshore: hire({ offshore: .1 }), offshoreLoss: mio(move("offshore").cost), jumpA: hire(jumpAt(.03)), jumpB: hire(jumpAt(.04)), jumpCost: mio(best(jumpAt(.04)).total - result(jumpAt(.04), best(jumpAt(.03)).hire)),
  payLow: Math.min(...payRate), payHigh: Math.max(...payRate),
  backAbove: WORDS[back.filter((x) => x.cost > 2000).length], backYear: dear.year, backMost: r(dear.cost / 1000),
  robustNow: Math.min(...rows.flatMap((x) => [x.growth, x.leave, x.ai27]))
};
export { swing };
if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(facts); console.log("Standard", Object.fromEntries(Object.keys(SPANS).map((k) => [k, swing(k)]))); console.table(table); console.table(Array.from({ length: 11 }, (_, g) => Object.fromEntries(grid.filter((x) => x.growth === g).map((x) => [x.now, `${x.swing} / ${mio(x.cost)}`])))); console.table(back.map((b) => ({ ...b, cost: r(b.cost) })));
}
