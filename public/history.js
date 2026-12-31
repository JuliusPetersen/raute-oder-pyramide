// Wachstum des Geschäfts „Strategy & Transformation“ bei Capgemini, weltweit, währungsbereinigt und mit Zukäufen.
// Laut Jahresergebnis 2019 entspricht es dem Umfang von Capgemini Invent. 2026 sind die ersten neun Monate.
import { DEFAULTS, best, result } from "./model.js";
export const GROWTH = { 2019: 0.151, 2020: 0.11, 2021: 0.27, 2022: 0.282, 2023: 0.086, 2024: 0.032, 2025: 0.024, 2026: 0.122 };

// Was hätte es gekostet, jedes Jahr mit dem Wachstum des Vorjahres zu planen? Der Rest des Modells steht auf heute.
export function lookBack(p = DEFAULTS) {
  const later = p.growth, year = (growth) => ({ ...p, growth, growthLater: later });
  return Object.keys(GROWTH).slice(1).map((y) => {
    const truth = year(GROWTH[y]), right = best(truth), planned = best(year(GROWTH[y - 1])).hire;
    return { year: +y, growth: GROWTH[y], before: GROWTH[y - 1], planned, right: right.hire, cost: right.total - result(truth, planned) };
  });
}
