// Rechnet jede Zahl nach, die im Fließtext der Seite steht.
import { DEFAULTS, startShape, simulate, best, result, spread, SPANS } from "../public/model.js";
import { lookBack } from "../public/history.js";
import { divided, known } from "./rules.mjs";
const r = Math.round, P = (o = {}) => ({ ...DEFAULTS, ...o }), top = (o) => best(P(o)), hire = (o) => r(top(o).hire * 100);
const mio = (x) => (x / 1000).toFixed(1).replace(".", ",");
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
const rows = Object.values(table), base = top(), start = startShape(P()), entry = start[0].reduce((a, b) => a + b, 0);
const turn = P({ ai31: .65 }), tops = best(turn), stop = simulate(P(), 0);
const later = [-.03, 0, .02, .08, .1].map((growthLater) => hire({ growthLater })).concat([.8, .9, 1.1, 1.15].map((leaveLater) => hire({ leaveLater })));
const back = lookBack(), dear = back.reduce((a, b) => (b.cost > a.cost ? b : a)), rules = known(), rounds = divided();
export const BDU_PAY = [69, 89, 108, 144, 203];
const payRate = new Set([hire({ pay: BDU_PAY }), ...[.8, 1.2].map((f) => hire({ rate: DEFAULTS.rate.map((x) => x * f) }))]);
const WORDS = ["null", "einem", "zwei", "drei", "vier", "fünf", "sechs", "sieben"];
let jump = 0; while (jump < 100 && hire({ ramp: 1, ai31: (jump + 1) / 100 }) >= base.hire * 100 - 12) jump++;
export const facts = {
  bestPct: r(base.hire * 100), bestFlat: hire({ growth: .005 }), bestPrice: hire({ juniorPrice: .7 }),
  endLow: hire({ ai31: .1 }), endHigh: r(tops.hire * 100), endCost: mio(move("ai31").cost), endLoss: mio(tops.total - result(turn, base.hire)), planLoss: r((tops.total - result(turn, base.hire, 3)) / 1000),
  evenLow: hire({ ai27: .02, ai31: .1 }), evenHigh: hire({ ai27: .13, ai31: .65 }), evenLoss: mio(top({ ai27: .13, ai31: .65 }).total - result(P({ ai27: .13, ai31: .65 }), base.hire)),
  zeroLow: hire({ ai27: 0, ai31: .1 }), zeroHigh: hire({ ai27: 0, ai31: .65 }), zeroSwing: hire({ ai27: 0, ai31: .1 }) - hire({ ai27: 0, ai31: .65 }),
  weak: hire({ growth: .03 }), weakCheap: hire({ growth: .03, juniorPrice: .65 }), cheaper: hire({ juniorPrice: .65 }), stay5: hire({ stay: [5, 3, 3, 4] }),
  laterPct: new Set(later).size === 1 ? later[0] : later.join("/"),
  turn31: r((simulate(turn, tops.hire)[4].graduates / start[0][0]) * 100), cohort: r(start[0][0]), entry: r(entry),
  marginBase: r(base.total / 1000), marginPrice: r(top({ juniorPrice: .7 }).total / 1000), stopLoss: r((base.total - result(P(), 0)) / 1000), stopCatchup: r(stop[1].graduates), jump,
  endSwing: swing("ai31"), payRate: [...payRate].join("/"),
  backAbove: WORDS[back.filter((x) => x.cost > move("ai31").cost).length], backYear: dear.year, backMost: r(dear.cost / 1000),
  rounds: rounds.rounds, ruleCommon: mio(rounds.rules.common.mean), ruleOpinions: mio(rounds.rules.opinions.mean), ruleNumbers: mio(rounds.rules.numbers.mean),
  ruleCases: rules.cases, ruleSame: mio(rules.rules.same.mean), ruleGrowAi: mio(rules.rules.growAi.mean),
  robustEnd: Math.max(...rows.map((x) => x.ai31)), robustNow: Math.min(...rows.flatMap((x) => [x.growth, x.leave]))
};
if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(facts); console.log("Standard", Object.fromEntries(Object.keys(SPANS).map((k) => [k, swing(k)]))); console.table(table);
}
export { swing };
