// Gibt die Standardwerte und die Ergebnisse des Modells als JSON aus, für build_xlsx.py und check_xlsx.py.
import { DEFAULTS, LEVELS, best, result, simulate } from "../public/model.js";
const variants = [0, .2, .4, .6, .8, 1, 1.2];
const cases = { basis: {}, flaute: { growth: 0, ai: .1 }, ki: { ai: .5, hireable: .5, juniorPrice: .8, passOn: .8, fixedPrice: .3 } };
const out = {};
for (const [name, o] of Object.entries(cases)) { const p = { ...DEFAULTS, ...o }; out[name] = { over: o, variants: variants.map((h) => result(p, h)), rows: simulate(p, .82).map((r) => ({ graduates: r.graduates, margin: r.margin, bench: r.bench, shape: r.shape })) }; }
console.log(JSON.stringify({ defaults: DEFAULTS, levels: LEVELS, best: best(DEFAULTS), variants, cases: out }));
