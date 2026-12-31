# Raute oder Pyramide

Wie viele Absolventen soll eine Strategieberatung 2027 einstellen, wenn niemand weiß, wie viel Einstiegsarbeit KI bis 2031 übernimmt?

Wächst die Einheit auf Dauer mindestens zwei Prozentpunkte langsamer als bisher, muss das für 2027 noch niemand klären. Sonst kommt es darauf an, wann die Neuen anfangen. Diese Seite hilft einem CEO Office, das vor der Sitzung zu zeigen. Ein Fragebogen holt die Einschätzungen der Runde einzeln ein. Das Modell berechnet, was ein Irrtum bei jeder Frage kostet, und nennt eine gemeinsame Zahl. Daraus entstehen die Vorlage, zwei PowerPoint-Folien für den Beschluss und ein Ablauf, der sagt, wer in der Sitzung zuerst spricht. Unabhängige Arbeitsprobe von Julius Petersen, nicht mit Capgemini abgestimmt.

Zur Seite: https://juliuspetersen.github.io/raute-oder-pyramide/

## Was herauskommt

- Bei 1.000 Beraterinnen und Beratern, 5 Prozent Wachstum in den Vorjahren und 3 Prozent 2027 gibt es 2027 im Einstieg 504 Stellen. 304 Leute sind dann noch da, 15 Stellen übernehmen Erfahrene. Es fehlen 185 Absolventen, das sind 82 Prozent der heutigen Einstellungen. Fast gleich gut sind 65 bis 90 Prozent.
- Ob KI bis 2031 nur 10 oder 65 Prozent der Einstiegsarbeit übernimmt, ändert diese Zahl nicht. Entscheidend ist der Abstand zum bisherigen Wachstum. Nach 3 Prozent in den Vorjahren zählt die Raute ab 2,4 Prozent bei Start im Januar und ab 1,9 bei Start zur Jahresmitte. Nach 5 Prozent sind es 4,3 und 3,7, nach 8 Prozent 7,2 und 6,5.
- Zieht das Wachstum 2028 wieder auf 5 Prozent an, kostet ein Irrtum doch bis zu 2,7 Millionen Euro bei Start im Januar und 7,0 zur Jahresmitte.
- Mit 14 Annahmen, 8.000 Mal gleichzeitig zufällig verändert, kostet ein Irrtum über 2031 in 79 Prozent der Fälle höchstens 2 Millionen Euro, wenn die Regel erfüllt ist, sonst in 55. Ist die KI-Wirkung schon nach zwei Jahren voll da, hält die Regel nur in 43 Prozent, nach vier oder fünf Jahren in 96.
- Über der Grenze zählt der Starttermin. Bei 7,2 Prozent Wachstum und Start zur Jahresmitte sind es 212 Absolventen, wenn die Pyramide bleibt, und 135, wenn die Raute kommt. Ein Irrtum kostet bis zu 6,5 Millionen Euro. Bei Start im Januar sind es höchstens 0,4 Millionen.
- Mit 5 Prozent bisherigem Wachstum sind 2.200 Kombinationen aus Wachstum, Fluktuation und KI im Jahr 2027 gerechnet. Im Januar bleiben 1.844 davon unter 2 Millionen Euro, zur Jahresmitte nur 762.
- Das Wachstum zählt am meisten. Mit 7,2 Prozent, der Erwartung der Managementberatungen für 2027, wären es 218 Absolventen. Mit 12,2 Prozent wie bei der Strategieberatung von Capgemini weltweit wären es 245.
- Das Modell lässt alle Neuen im Januar anfangen. Bei Start zur Jahresmitte sind es 149 statt 185. Dafür gibt es einen Regler.
- Nachfrage, Fluktuation und KI im Jahr 2027 verschieben die Zahl um 29 bis 35 Punkte. Wer nach der falschen Annahme plant, verliert bis 2034 je nach Frage bis zu 6,7 bis 8,5 Millionen Euro.
- Die Beträge sind klein gegenüber dem gesamten Deckungsbeitrag von rund 506 Millionen Euro.

Gehälter, Fluktuation und Wachstum stammen aus öffentlichen Angaben zu Capgemini, vieles andere ist angenommen. Welche Zahl was ist, steht auf der Seite in der Quellentabelle.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/model.js` | Rechenmodell, läuft im Browser und in Node |
| `public/app.js` | Bedienung und Darstellung |
| `public/stimme.html`, `stimme.js`, `answers.js` | Fragebogen und das Textformat, in dem Antworten zurückkommen. Kein Server, nichts wird gespeichert |
| `public/session.js` | Ablauf für die Moderation und die Mail an die Runde |
| `public/history.js` | Wachstum der Strategieberatung seit 2019 und der Rückblick |
| `public/slides.js` | PowerPoint-Export, die Bibliothek PptxGenJS liegt in `public/vendor` |
| `public/sources.js` | jede Annahme mit Quelle oder dem Hinweis, dass sie geschätzt ist |
| `public/downloads/raute-oder-pyramide.xlsx` | dieselbe Rechnung mit 3.077 lebenden Formeln |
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
