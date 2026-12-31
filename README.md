# Raute oder Pyramide

Wie viele Absolventen soll eine Strategieberatung 2027 einstellen, wenn niemand weiß, wie viel Einstiegsarbeit KI bis 2031 übernimmt?

Eine Seite für das Executive Committee einer Beratung und das CEO Office, das die Sitzung vorbereitet. Sie rechnet die Frage für 1.000 Beraterinnen und Berater durch und zeigt, welche Annahmen die Zahl bewegen. Ein Fragebogen holt vorab die Einschätzungen der Runde ein. Daraus entstehen eine gemeinsame Zahl, eine Reihenfolge der Streitpunkte und die Vorlage als Text und PowerPoint. Unabhängige Arbeitsprobe von Julius Petersen, nicht mit Capgemini abgestimmt.

## Was herauskommt

- Im Standardfall sind 90 Prozent der heutigen Einstellungen die beste Zahl für 2027. Zwischen 82 und 94 Prozent macht es höchstens eine Million Euro bis 2034 aus.
- Ob KI bis 2031 nur 10 oder 65 Prozent der Einstiegsarbeit übernimmt, verschiebt diese Zahl um 10 Prozentpunkte. Das gilt, solange für 2027 selbst alle denselben KI-Wert erwarten. Die Frage nach der Raute kann dann warten.
- Nachfrage, Fluktuation und KI im Jahr 2027 verschieben sie um 25 bis 35 Punkte. Was Nachfrage und Fluktuation ab 2028 machen, ändert sie nicht.
- Das Wachstum der Strategieberatung bei Capgemini schwankte seit 2020 zwischen 2,4 und 28,2 Prozent. Hätte eine Einheit jedes Jahr mit dem Vorjahr geplant, wäre das in fünf von sieben Jahren teurer gewesen als der größte Irrtum über 2031.

Gehälter, Fluktuation und Wachstum stammen aus öffentlichen Angaben zu Capgemini, vieles andere ist angenommen. Welche Zahl was ist, steht auf der Seite in der Quellentabelle.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/model.js` | Rechenmodell, läuft im Browser und in Node |
| `public/app.js` | Bedienung und Darstellung |
| `public/stimme.html`, `stimme.js`, `answers.js` | Fragebogen und das Textformat, in dem Antworten zurückkommen. Kein Server, nichts wird gespeichert |
| `public/history.js` | Wachstum der Strategieberatung seit 2019 und der Rückblick |
| `public/slides.js` | PowerPoint-Export, die Bibliothek PptxGenJS liegt in `public/vendor` |
| `public/sources.js` | jede Annahme mit Quelle oder dem Hinweis, dass sie geschätzt ist |
| `public/downloads/raute-oder-pyramide.xlsx` | dieselbe Rechnung mit 3.071 lebenden Formeln |
| `scripts/facts.mjs` | rechnet jede Zahl aus dem Fließtext nach, `fill_facts.mjs` trägt sie ein |
| `scripts/rules.mjs` | Vergleich mit Daumenregeln und Durchschnitten |
| `docs/PRODUKTNOTIZEN.md` | Entscheidungen, Fehler, Grenzen, offene Fragen |

## Starten und testen

```bash
python3 -m http.server 8953 --directory public
node --test tests/
python3 scripts/build_xlsx.py   # braucht xlsxwriter und formulas
python3 tests/check_xlsx.py ki  # auch basis und flaute
```

Gebaut mit Claude Code. Schrift Mona Sans unter der SIL Open Font License, PptxGenJS unter der MIT-Lizenz.
