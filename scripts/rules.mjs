// Vergleicht das Modell mit einfachen Regeln. Gemessen wird im Modell selbst, also nur, was die Regeln übersehen.
import { DEFAULTS, best, common, median, result } from "../public/model.js";
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, cap = (h) => Math.min(1.5, Math.max(0, h));
const RULES = { same: () => 1, grow: (p) => 1 + p.growth, growAi: (p) => (1 + p.growth) * (1 - p.ai27), growAi31: (p) => (1 + p.growth) * (1 - p.ai31) };

// Alle Annahmen sind bekannt, die Regel nutzt sie auf ihre Art.
export function known() {
  const loss = Object.fromEntries(Object.keys(RULES).map((k) => [k, []]));
  for (const growth of [0, 0.025, 0.05, 0.075, 0.1]) for (const leave of [0.8, 0.9, 1, 1.15]) for (const ai27 of [0, 0.05, 0.1]) for (const ai31 of [0.1, 0.25, 0.45, 0.65]) {
    const p = { ...DEFAULTS, growth, leave, ai27, ai31 }, top = best(p);
    for (const [k, rule] of Object.entries(RULES)) loss[k].push(top.total - result(p, cap(rule(p))));
  }
  return { cases: loss.same.length, rules: Object.fromEntries(Object.entries(loss).map(([k, v]) => [k, { mean: mean(v), max: Math.max(...v) }])) };
}

// Vier Leute sind sich uneinig. Verglichen wird der Verlust, wenn die ungünstigste Einschätzung eintritt.
export function divided(rounds = 120) {
  let s = 7;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(random() * a.length)];
  const out = { common: [], opinions: [], numbers: [] };
  for (let i = 0; i < rounds; i++) {
    const views = [0, 1, 2, 3].map(() => ({ ...DEFAULTS, growth: pick([0, 0.02, 0.04, 0.06, 0.08, 0.1]), leave: pick([0.8, 0.9, 1, 1.15]), ai27: pick([0, 0.05, 0.1]), ai31: pick([0.1, 0.25, 0.45, 0.65]) }));
    const c = common(views), worst = (h) => Math.max(...views.map((v, k) => c.tops[k].total - result(v, h)));
    const middle = { ...DEFAULTS }; for (const k of ["growth", "leave", "ai27", "ai31"]) middle[k] = mean(views.map((v) => v[k]));
    out.common.push(c.worst); out.opinions.push(worst(best(middle).hire)); out.numbers.push(worst(mean(c.tops.map((t) => t.hire))));
  }
  return { rounds, rules: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { mean: mean(v), median: median(v), max: Math.max(...v) }])) };
}
if (process.argv[1] === new URL(import.meta.url).pathname) { console.log(known()); console.log(divided()); }
