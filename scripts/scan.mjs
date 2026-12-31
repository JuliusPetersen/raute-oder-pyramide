// Wann zählt der Blick auf 2031 doch? Wachstum 0 bis 12 in halben Schritten, Fluktuation 80 bis 115 und KI 2027 von 0 bis 10 Prozent, je zwölf Zukünfte von 10 bis 65 Prozent KI, jede gegen jede.
// Vier Rechner teilen sich die Arbeit, sonst dauert es über eine halbe Minute.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { DEFAULTS, best, result } from "../public/model.js";
const LEAVES = [80, 85, 90, 95, 100, 105, 110, 115], futures = Array.from({ length: 12 }, (_, i) => (10 + 5 * i) / 100);
const row = (firstYear, leave) => Array.from({ length: 25 * 11 }, (_, i) => {
  const growth = Math.floor(i / 11) / 2, now = i % 11, views = futures.map((ai31) => ({ ...DEFAULTS, firstYear, leave: leave / 100, growth: growth / 100, ai27: now / 100, ai31 })), tops = views.map((v) => best(v)), hires = tops.map((t) => Math.round(t.hire * 100));
  return { firstYear, leave, growth, now, swing: Math.max(...hires) - Math.min(...hires), cost: Math.max(...views.flatMap((v, k) => tops.map((t) => tops[k].total - result(v, t.hire)))) };
});
export async function scan(starts) {
  const jobs = starts.flatMap((firstYear) => LEAVES.map((leave) => [firstYear, leave]));
  const parts = await Promise.all([0, 1, 2, 3].map((n) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % 4 === n) }); w.once("message", done); w.once("error", fail); })));
  return parts.flat();
}
if (!isMainThread) parentPort.postMessage(workerData.flatMap(([firstYear, leave]) => row(firstYear, leave)));
