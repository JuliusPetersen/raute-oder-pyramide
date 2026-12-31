// Rechnet jede Zahl nach, die im Fließtext der Seite steht.
import { DEFAULTS, SPANS, best, nearBest, result, laterCost, shortfall, simulate, spread, startShape, whenLaterMatters } from "../public/model.js";
import { lookBack } from "../public/history.js";
import { scan } from "./scan.mjs";
import { random } from "./random.mjs";
const r = Math.round, P = (o = {}) => ({ ...DEFAULTS, ...o }), top = (o) => best(P(o)), hire = (o) => r(top(o).hire * 100);
const mio = (x) => (x / 1000).toFixed(1).replace(".", ","), range = (o) => nearBest(P(o)).map(([a, b]) => `${r(a * 100)} bis ${r(b * 100)}`).join(" und ");
const move = (key, o = {}) => { const p = P(o); return spread(p, { key, low: SPANS[key][0], high: SPANS[key][1] }); };
const swing = (key, o) => { const m = move(key, o); return r(m.hi * 100) - r(m.lo * 100); };
const KEYS = ["growth", "leave", "ai27", "ai31"];
export const robust = {
  "Beförderung nach 2, 2, 3, 3 Jahren": { stay: [2, 2, 3, 3] }, "Beförderung nach 3, 4, 4, 5 Jahren": { stay: [3, 4, 4, 5] },
  "Fluktuation immer ein Viertel höher": { attrition: DEFAULTS.attrition.map((x) => x * 1.25) }, "Fluktuation immer ein Viertel niedriger": { attrition: DEFAULTS.attrition.map((x) => x * .75) },
  "Tagessätze 1.400 bis 3.200 €": { rate: [1400, 1800, 2200, 2700, 3200] }, "KI wirkt bei Senior Consultants gar nicht": { aiSenior: 0 }, "KI wirkt bei Senior Consultants voll": { aiSenior: 1 },
  "Bisher 8 % Wachstum": { startGrowth: .08 }, "Bisher kein Wachstum": { startGrowth: 0 }, "Nur 30 % der Lücken von außen zu füllen": { hireable: .3 }
};
export const table = Object.fromEntries(Object.entries(robust).map(([n, o]) => [n, Object.fromEntries(KEYS.map((k) => [k, swing(k, o)]))]));

// Einmal fangen alle Neuen im Januar an, einmal alle zur Jahresmitte.
const all = await scan([1, .5]);
export const grid = all.filter((x) => x.firstYear === 1), gridLate = all.filter((x) => x.firstYear === .5);
const calm = (g) => g.filter((x) => x.cost <= 2000).length, worst = (g) => mio(Math.max(...g.map((x) => x.cost))), whole = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, ".");
// Die Regel der Überschrift: 2027 und danach mindestens zwei Punkte langsamer als bisher, und es kündigen nicht mehr Leute als heute.
export const draws = await random(), ruled = (x) => x.slower >= .02 && x.leave <= 1;
const share = (list) => r(calm(list) / list.length * 100);
// Ab welchem Wachstum 2027 zählt die Raute, wenn die Einheit bisher um startGrowth gewachsen ist? Auf ein Zehntel genau.
export const from = (startGrowth, firstYear = 1) => { let i = 0; while (laterCost(P({ startGrowth, firstYear, growth: i / 1000 })) <= 2000) i++; return i / 1000; };
const rows = Object.values(table), base = top(), start = startShape(P());
const turn = P({ ai31: .65 }), tops = best(turn), stop = simulate(P(), 0), jumpAt = (growth) => P({ growth, ai27: .1, ai31: .65 });
const back = lookBack(), dear = back.reduce((a, b) => (b.cost > a.cost ? b : a));
export const BDU_PAY = [69, 89, 108, 144, 203];
const payRate = [hire({ pay: BDU_PAY }), ...[.8, 1.2].map((f) => hire({ rate: DEFAULTS.rate.map((x) => x * f) }))];
const WORDS = ["null", "einem", "zwei", "drei", "vier", "fünf", "sechs", "sieben"];
const jumps = (firstYear) => { const now = r(top({ firstYear }).hire * 100); let i = 0; while (i < 100 && hire({ firstYear, ramp: 1, ai31: (i + 1) / 100 }) >= now - 12) i++; return i; };
const lack = shortfall(P()), even = [P({ ai27: .02, ai31: .1 }), P({ ai27: .13, ai31: .65 })], evenTop = even.map((q) => best(q)), costs = ["growth", "leave", "ai27"].map((k) => move(k).cost);
const heads = (o) => r(top(o).hire * start[0][0]), FAST = { growth: .072, firstYear: .5 };
const past = (startGrowth) => { const p = P({ startGrowth }), now = startShape(p)[0][0]; return [r(now), r(best(p).hire * now)]; };
const SAME = { startGrowth: .03, growth: .03, firstYear: .5 }, same = (ai31) => r(top({ ...SAME, ai31 }).hire * startShape(P(SAME))[0][0]);
const later = whenLaterMatters(P()), tenth = (x) => (x * 100).toFixed(1).replace(".", ",");
export const facts = {
  jobs: r(lack.today), work: r(lack.work), stay: r(lack.stay), help: r(lack.help), lean: r(base.hire * start[0][0]),
  costGrowth: mio(costs[0]), costLeave: mio(costs[1]), costAi27: mio(costs[2]), costShare: (Math.max(...costs) / base.total * 100).toFixed(1).replace(".", ","),
  evenCost: mio(Math.max(...even.flatMap((q, i) => evenTop.map((t) => evenTop[i].total - result(q, t.hire))))),
  bestPct: r(base.hire * 100), near: range(), bestFlat: hire({ growth: .005 }), best5: hire({ growth: .05 }), cheaper: hire({ juniorPrice: .65 }), stay5: hire({ stay: [5, 3, 3, 4] }),
  endLow: hire({ ai31: .1 }), endHigh: r(tops.hire * 100), cases: whole(grid.length), casesCalm: whole(calm(grid)), casesLate: whole(calm(gridLate)), midHeads: heads({ firstYear: .5, ai31: .1 }), midDiamond: heads({ firstYear: .5, ai31: .65 }), midFrom: tenth(whenLaterMatters(P({ firstYear: .5 })).growth[0]), midLow: heads({ ...FAST, ai31: .65 }), midHigh: heads({ ...FAST, ai31: .1 }), midCost: mio(laterCost(P(FAST))), fastCost: mio(laterCost(P({ growth: FAST.growth }))), casesCost: worst(grid), casesLateCost: worst(gridLate), tightFrom: tenth(later.growth[0]), tightTo: tenth(later.growth[1]), tightCost: mio(move("ai31", { growth: .045 }).cost), leaveFrom: r(later.leave[0] * 100), leaveTo: r(later.leave[1] * 100),
  evenLow: hire({ ai27: .02, ai31: .1 }), evenHigh: hire({ ai27: .13, ai31: .65 }), planLoss: r((tops.total - result(turn, base.hire, 3)) / 1000),
  pastLow: past(.03)[0], pastHigh: past(.12)[0], pastBestLow: past(.03)[1], pastBestHigh: past(.12)[1],
  turn31: r((simulate(turn, tops.hire)[4].graduates / start[0][0]) * 100), cohort: r(start[0][0]),
  marginBase: r(base.total / 1000), stopShare: ((base.total - result(P(), 0)) / base.total * 100).toFixed(1).replace(".", ","), stopCatchup: r(stop[1].graduates), jump: jumps(1), jumpMid: jumps(.5),
  offshore: hire({ offshore: .1 }), offshoreLoss: mio(move("offshore").cost), jumpA: hire(jumpAt(.03)), jumpB: hire(jumpAt(.04)), jumpCost: mio(best(jumpAt(.04)).total - result(jumpAt(.04), best(jumpAt(.03)).hire)),
  payLow: Math.min(...payRate), payHigh: Math.max(...payRate),
  backAbove: WORDS[back.filter((x) => x.cost > 2000).length], backYear: dear.year, backMost: r(dear.cost / 1000),
  from3: tenth(from(.03)), from8: tenth(from(.08)), from12: tenth(from(.12)), mid3: tenth(from(.03, .5)), mid8: tenth(from(.08, .5)), mid12: tenth(from(.12, .5)),
  sameHigh: same(.1), sameLow: same(.65), sameCost: mio(laterCost(P(SAME))), draws: whole(draws.length), ruleShare: share(draws.filter(ruled)), restShare: share(draws.filter((x) => !ruled(x))), fastShare: share(draws.filter((x) => ruled(x) && x.ramp === 2)), slowShare: share(draws.filter((x) => ruled(x) && x.ramp >= 4)),
  backJan: mio(laterCost(P({ growthLater: DEFAULTS.startGrowth }))), backMid: mio(laterCost(P({ growthLater: DEFAULTS.startGrowth, firstYear: .5 }))),
  robustNow: Math.min(...rows.flatMap((x) => [x.growth, x.leave, x.ai27]))
};
export { swing };
if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(facts); console.log("Standard", Object.fromEntries(Object.keys(SPANS).map((k) => [k, swing(k)]))); console.table(table); console.table(Array.from({ length: 11 }, (_, g) => Object.fromEntries(grid.filter((x) => x.leave === 100 && x.growth === g).map((x) => [x.now, `${x.swing} / ${mio(x.cost)}`])))); console.table(back.map((b) => ({ ...b, cost: r(b.cost) })));
}
