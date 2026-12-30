// Schreibt die nachgerechneten Zahlen in die markierten Stellen der Seite.
import { readFileSync, writeFileSync } from "node:fs";
import { facts } from "./facts.mjs";
const file = new URL("../public/index.html", import.meta.url);
writeFileSync(file, readFileSync(file, "utf8").replace(/(data-fact="(\w+)">)[^<]*</g, (_, head, key) => { if (!(key in facts)) throw new Error("unbekannt: " + key); return head + facts[key] + "<"; }));
