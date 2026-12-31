# Raute oder Pyramide

Wie viele Absolventen soll eine Strategieberatung 2027 einstellen, wenn niemand weiß, wie viel Einstiegsarbeit KI bis 2031 übernimmt?

Der größte Streit ist nicht der teuerste. Diese Seite hilft einem CEO Office, das vor der Sitzung zu merken. Ein Fragebogen holt die Einschätzungen der Runde einzeln ein. Das Modell berechnet, was ein Irrtum bei jeder Frage kostet, und nennt eine gemeinsame Zahl. Daraus entstehen die Vorlage und zwei PowerPoint-Folien. Unabhängige Arbeitsprobe von Julius Petersen, nicht mit Capgemini abgestimmt.

Zur Seite: https://raute-oder-pyramide.bot-pulse.workers.dev

## Was herauskommt

- Mit 3 Prozent Wachstum sind 82 Prozent der heutigen Einstellungen die beste Zahl für 2027. Fast gleich gut sind 65 bis 90 Prozent. Gerechnet ist das für 1.000 Beraterinnen und Berater.
- Ob KI bis 2031 nur 10 oder 65 Prozent der Einstiegsarbeit übernimmt, ändert diese Zahl nicht. Bei 5 bis 8 Prozent Wachstum stimmt das nicht mehr, dort sind es bis zu 25 Punkte.
- Nachfrage, Fluktuation und KI im Jahr 2027 verschieben die Zahl um 29 bis 35 Punkte. Ein Irrtum kostet je 3,3 bis 4,1 Millionen Euro bis 2034.
- Die Beträge sind klein gegenüber dem gesamten Deckungsbeitrag von rund 506 Millionen Euro.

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
| `docs/PRODUKTNOTIZEN.md` | Entscheidungen, Fehler, Grenzen, offene Fragen |

## Starten und testen

```bash
python3 -m http.server 8953 --directory public
node --test tests/
python3 scripts/build_xlsx.py   # braucht xlsxwriter und formulas
python3 tests/check_xlsx.py ki  # auch basis und flaute
```

Gebaut mit Claude Code. Schrift Mona Sans unter der SIL Open Font License, PptxGenJS unter der MIT-Lizenz.
