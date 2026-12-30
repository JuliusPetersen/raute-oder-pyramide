# Raute oder Pyramide

Wie viele Absolventen soll eine Strategieberatung 2027 einstellen, wenn ein Teil der Einstiegsarbeit durch KI wegfällt?

Eine Seite für die Vorstandsrunde einer Beratung. Sie rechnet die Frage für 1.000 Beraterinnen und Berater durch, zeigt, welche Annahme die Antwort wirklich ändert, und macht aus mehreren Einschätzungen eine gemeinsame Zahl. Unabhängige Arbeitsprobe von Julius Petersen, nicht mit Capgemini abgestimmt.

## Was herauskommt

- Im Standardfall lohnen sich 82 Prozent der heutigen Einstellungen. Zwischen 76 und 86 Prozent macht es kaum einen Unterschied.
- Die Nachfrage bewegt diese Zahl um 44 Prozentpunkte, KI um 29.
- Festpreise und Tagessätze ändern den Deckungsbeitrag stark, die Zahl der Einstellungen im Standardfall nicht. Vermutet hatte ich das Gegenteil.
- Ein Einstellungsstopp in der Flaute macht aus der Pyramide für zwei Jahre eine Raute. Eine dauerhafte Raute entsteht im Standardfall erst, wenn 53 Prozent der Einstiegsarbeit wegfallen.

Alles beruht auf öffentlichen Durchschnittswerten und eigenen Annahmen. Welche Zahl was ist, steht auf der Seite in der Quellentabelle.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/model.js` | Rechenmodell, läuft im Browser und in Node |
| `public/app.js` | Bedienung und Darstellung |
| `public/sources.js` | jede Annahme mit Quelle oder dem Hinweis, dass sie geschätzt ist |
| `public/downloads/raute-oder-pyramide.xlsx` | dieselbe Rechnung mit 3.065 lebenden Formeln |
| `scripts/facts.mjs` | rechnet jede Zahl aus dem Fließtext nach |
| `docs/PRODUKTNOTIZEN.md` | Entscheidungen, Grenzen, offene Fragen |

## Starten und testen

```bash
python3 -m http.server 8953 --directory public
node --test tests/
python3 scripts/build_xlsx.py   # braucht xlsxwriter und formulas
python3 tests/check_xlsx.py ki  # auch basis und flaute
```

Gebaut mit Claude Code. Schrift Mona Sans unter der SIL Open Font License.
