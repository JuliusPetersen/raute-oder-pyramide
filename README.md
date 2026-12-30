# Raute oder Pyramide

Wie viele Absolventen soll eine Strategieberatung 2027 einstellen, wenn niemand weiß, wie viel Einstiegsarbeit KI bis 2031 übernimmt?

Eine Seite für das Executive Committee einer Beratung und das CEO Office, das die Sitzung vorbereitet. Sie rechnet die Frage für 1.000 Beraterinnen und Berater durch, zeigt, welche Annahmen die Zahl bewegen, macht aus mehreren Einschätzungen eine gemeinsame Zahl und schreibt die Vorlage für die Sitzung. Unabhängige Arbeitsprobe von Julius Petersen, nicht mit Capgemini abgestimmt.

## Was herauskommt

- Im Standardfall sind 90 Prozent der heutigen Einstellungen die beste Zahl für 2027. Zwischen 81 und 94 Prozent macht es höchstens eine Million Euro bis 2034 aus.
- Ob KI bis 2031 nur 10 oder 65 Prozent der Einstiegsarbeit übernimmt, verschiebt diese Zahl um 9 Prozentpunkte. Das gilt, solange für 2027 selbst alle denselben KI-Wert erwarten. Die Frage nach der Raute kann dann warten.
- Nachfrage, Fluktuation und KI im Jahr 2027 verschieben sie um 26 bis 33 Punkte. Was Nachfrage und Fluktuation ab 2028 machen, ändert sie nicht.
- Teuer wird es, wenn die Zahl für drei Jahre feststeht. Kommt die Raute doch, kostet das 21 Millionen Euro, mit jährlicher Entscheidung 1,6.

Alles beruht auf öffentlichen Durchschnittswerten und eigenen Annahmen. Welche Zahl was ist, steht auf der Seite in der Quellentabelle.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/model.js` | Rechenmodell, läuft im Browser und in Node |
| `public/app.js` | Bedienung und Darstellung |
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

Gebaut mit Claude Code. Schrift Mona Sans unter der SIL Open Font License.
