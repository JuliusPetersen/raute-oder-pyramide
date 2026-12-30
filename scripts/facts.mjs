// Rechnet jede Zahl nach, die im Fließtext der Seite steht.
import { DEFAULTS, startShape, simulate, best, isDiamond } from "../public/model.js";
const r = Math.round, P = (o = {}) => ({ ...DEFAULTS, ...o }), top = (o) => best(P(o));
const swing = (o) => { const d = [0, .1].map((growth) => top({ ...o, growth }).hire), k = [.1, .5].map((ai) => top({ ...o, ai }).hire); return [r(Math.abs(d[1] - d[0]) * 100), r(Math.abs(k[1] - k[0]) * 100)]; };
const slump = P({ growth: -.03, ai: 0 }), sRows = simulate(slump, best(slump).hire);
let need = 0; for (let a = 0; a <= 100; a++) { const p = P({ ai: a / 100 }); if (simulate(p, best(p).hire).slice(4).every((x) => isDiamond(x.shape))) { need = a; break; } }
let contractMax = 0;
for (const growth of [-.03, 0, .03, .05, .08, .11]) for (const ai of [.05, .25, .45, .65]) contractMax = Math.max(contractMax, r(Math.abs(top({ growth, ai, passOn: 0 }).hire - top({ growth, ai, passOn: 1 }).hire) * 100));
export const facts = {
  bestPct: r(top().hire * 100), cohort: r(startShape(P())[0][0]), marginBase: r(top().total / 1000), marginPrice: r(top({ juniorPrice: .7 }).total / 1000),
  slumpBest: r(best(slump).hire * 100), slumpCatchup: r(sRows[3].graduates), diamondAi: need, aiBest: r(top({ ai: .65 }).hire * 100), contractMax
};
export const slumpInfo = { hire: r(best(slump).hire * 100), graduates: sRows.map((x) => r(x.graduates)), diamond: sRows.map((x) => isDiamond(x.shape)) };
export const robust = {
  "Beförderung nach 2, 2, 3, 3 Jahren": { stay: [2, 2, 3, 3] }, "Beförderung nach 3, 4, 4, 5 Jahren": { stay: [3, 4, 4, 5] },
  "Fluktuation ein Viertel höher": { attrition: DEFAULTS.attrition.map((x) => x * 1.25) }, "Fluktuation ein Viertel niedriger": { attrition: DEFAULTS.attrition.map((x) => x * .75) },
  "Tagessätze 1.400 bis 3.200 €": { rate: [1400, 1800, 2200, 2700, 3200] }, "KI wirkt bei Senior Consultants gar nicht": { aiSenior: 0 }, "KI wirkt bei Senior Consultants voll": { aiSenior: 1 },
  "Bisher 8 % Wachstum": { startGrowth: .08 }, "Bisher kein Wachstum": { startGrowth: 0 }
};
if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(facts, slumpInfo);
  for (const [n, o] of Object.entries(robust)) console.log(n, "beste", r(top(o).hire * 100), "Nachfrage/KI", swing(o));
}
export { swing };
