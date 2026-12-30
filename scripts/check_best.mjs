import { DEFAULTS as D, best, result, simulate } from "../public/model.js";
let bad = 0, n = 0, worst = 0;
for (let a = 0; a <= .6001; a += .05) { const row = []; for (let g = -.04; g <= .1001; g += .01) { const p = { ...D, ai: a, growth: g }; const b = best(p); let t = { hire: 0, total: -1e99 }; for (let i = 0; i <= 150; i++) { const v = result(p, i / 100); if (v > t.total + 1e-9) t = { hire: i / 100, total: v }; } n++; if (Math.abs(t.hire - b.hire) > .001) { bad++; worst = Math.max(worst, (t.total - b.total) / 1000); } row.push(String(Math.round(t.hire * 100)).padStart(4)); } console.log(a.toFixed(2), row.join("")); }
console.log("abweichend", bad, "von", n, "größter Unterschied Mio", worst.toFixed(2));
for (const h of [.26, .35, .43, .5]) { const p = { ...D, ai: .5, growth: 0 }; console.log(h, (result(p, h) / 1000).toFixed(1), simulate(p, h).map((x) => Math.round(x.graduates) + "g" + Math.round(x.gap[0]) + "/" + Math.round(x.gap[1]) + "b" + Math.round(x.bench)).join(" ")); }
