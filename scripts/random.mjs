// Hält die Regel auch, wenn viele Annahmen gleichzeitig anders sind? 14 Annahmen, 8.000 zufällige Kombinationen, je fünf Zukünfte von 10 bis 65 Prozent KI.
// Fester Startwert, damit jeder Lauf dasselbe ergibt. Vier Prozesse teilen sich die Arbeit.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { DEFAULTS, SPANS, laterCost } from "../public/model.js";
const STAYS = [[3, 3, 3, 4], [2, 2, 3, 3], [3, 4, 4, 5], [2, 3, 3, 4]];
function draw(seed, n) {
  let s = seed;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const between = (a, b) => a + (b - a) * next(), span = (key) => between(...SPANS[key]) / 100;
  return Array.from({ length: n }, () => {
    const price = between(0.85, 1.15), p = { ...DEFAULTS, startGrowth: between(0, 0.12), growth: between(0, 0.12), growthLater: between(0, 0.12), ramp: 2 + Math.floor(next() * 4), leave: span("leave"), ai27: span("ai27"), offshore: span("offshore"), hireable: span("hireable"), juniorPrice: span("juniorPrice"), fixedPrice: span("fixedPrice"), firstYear: span("firstYear"), aiSenior: next(), stay: STAYS[Math.floor(next() * STAYS.length)], rate: DEFAULTS.rate.map((x) => x * price) };
    return { ...p, slower: p.startGrowth - Math.max(p.growth, p.growthLater), cost: laterCost(p) };
  });
}
export const random = async (n = 8000) => (await Promise.all([1, 2, 3, 4].map((seed) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { seed: seed * 7919, n: n / 4 } }); w.once("message", done); w.once("error", fail); })))).flat();
if (!isMainThread) parentPort.postMessage(draw(workerData.seed, workerData.n));
