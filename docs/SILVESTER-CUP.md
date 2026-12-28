# Silvester Cup — Minigame-Show mit Teams (umgesetzt, D-133)

Teams treten an Silvester in Minispielen gegeneinander an und sammeln
Punkte. Der TV ist die Showbühne, die Spielleitung steuert alles von einer
eigenen Seite aus. Der Cup ist ein **Zusatzmodul**: Er ist aus, bis ihn der
Admin einschaltet, und verschwindet beim Ausschalten wieder komplett aus TV
und Dashboard. Teams, Spielplan und Wertungen bleiben dabei gespeichert.
Der ursprüngliche Entwurf mit allen Ansichten liegt in
[docs/inspiration/silvester-cup.html](inspiration/silvester-cup.html).

## Einschalten und Spielleitung

- **Admin → Einrichtung → „Silvester Cup“** schaltet den Cup an oder aus.
  Ist er an, öffnet „Spielleitung öffnen“ die Seite `/<bereich>/cup`.
- Die Spielleitung nutzt das Admin-Token aus der `sessionStorage`; ohne
  Token fragt sie das Admin-Passwort ab.
- Drei Reiter:
  - **Spiel:** eine Karte für das aktuelle Spiel. Oben „Spiel 3 von 9“ mit
    Pfeilen zum Blättern (gesperrt, solange Quiz oder Time Stop laufen;
    der TV sagt das Spiel dann an bzw. zeigt sein Ergebnis, außer er ist
    aus). Darunter die TV-Stufen des Spiels, **Ansage · Spiel · Stand**
    (gewertete mit ✓), Antippen schaltet den TV. Dann die Steuerung
    (Wertung eintragen bzw. Quiz und Time Stop; gewertete Ergebnis-Spiele
    zeigen erst das Ergebnis, „Ändern“ öffnet die Eingabe), der
    Gesamtstand und eingeklappt „Fernseher“ für Aus, Teams und Sieger.
    Unten klebt ein Knopf für den **nächsten Schritt**, der TV läuft mit:
    („Teams zeigen“, nur vor dem ersten Spiel bei TV aus) → „Spiel
    ansagen“ → „Spiel starten“ bzw. „Quiz starten“ → „Wertung speichern“
    bzw. „Quiz werten“ / „Time Stop werten“ (ausgegraut, bis etwas
    eingetragen ist bzw. Quiz oder Time Stop stehen; der TV zeigt dann das
    Ergebnis) → „Zwischenstand zeigen“ (nach dem letzten Spiel „Endstand
    zeigen“) → „Weiter: nächstes Spiel“ → am
    Ende „Siegerehrung“. Ohne gewähltes Spiel gilt das erste offene.
  - **Teams:** Name und Farbe (2 bis 6 Teams); Zuteilung der Gäste-Konten
    per Tipp auf das Team-Zeichen neben dem Namen (nochmal tippen nimmt
    raus), Namen ohne Team sind orange.
  - **Plan:** Punkte je Platz (Standard 4 · 3 · 2 · 1), Spielplan mit Art,
    Wertung, Einheit und beim Quiz dem Fragensatz;
    „Alle Wertungen löschen“ (Teams und Plan bleiben).

## Teams

Die Gäste bleiben mit ihren normalen Konten angemeldet, die Spielleitung
teilt sie Teams zu. Im Dashboard erscheint dann unter den Getränken die Karte
„Dein Team“ mit Platz, Punkten und Rückstand. Teamfarben sind die Tokens `--t1` …
`--t6` in `theme.css`, jedes Team hat ein Strich-Zeichen.

## Spielplan (D-151)

1. Quiz · 2. Geo Guesser · 3. Lieder raten / Baseline · 4. Turmbau ·
5. Lukas Rennspiel · 6. Bier erraten · 7. Zeit Stoppen · 8. Blind Bauen

**Bonus: Brezel rausbrechen** ist der Tiebreaker. Er erscheint auf TV,
Handy und im Reiter „Spiel“ erst, wenn alle acht Spiele gewertet sind und
mehrere Teams auf Platz 1 stehen; vorher steht er nur im Reiter „Plan“ am
Ende. Nur die Teams im Gleichstand spielen mit. Er gibt keine Cup-Punkte,
sondern entscheidet allein die Reihenfolge dieser Teams. Gleichstand weiter
hinten löst ihn nicht aus.

## Spielarten

| Art | Spiele (Startplan) | Wertung |
| --- | --- | --- |
| Ergebnis | Geo Guesser, Lieder raten / Baseline, Turmbau, Lukas Rennspiel, Bier erraten, Blind Bauen, Bonus: Brezel rausbrechen | Platzierung antippen oder Messwert je Team eintragen (höher bzw. weniger gewinnt) |
| Quiz | Quiz | Punkte aus den Fragen, höher gewinnt |
| Time Stop | Zeit Stoppen | mittlere Abweichung von der Zielzeit, weniger gewinnt |

Aus der Spielwertung ergibt sich die Platzierung (Gleichstand = gleicher
Platz), daraus die Cup-Punkte nach „Punkte je Platz“. Alle Spiele zählen
gleich, einen Faktor gibt es nicht. Im Gesamtstand teilen sich Teams mit
gleichen Punkten den Platz; vorne steht, wer den Stand zuerst erreicht hat,
der Aufholende überholt also nicht.
Gewertete Spiele lassen sich ändern oder verwerfen; eine Änderung macht das
Spiel nicht zum zuletzt gespielten.

### Quiz

- **Läuft von selbst:** „Quiz starten“ zeigt 5 Sekunden Anlauf, dann je
  Frage 20 Sekunden, 8 Sekunden Auflösung und gleich die nächste Frage. Nach
  der letzten Frage wird automatisch gewertet (Quizpunkte → Platzierung).
- TV und alle Handys im Team zeigen Frage und vier Antworten. Die **erste
  Antwort eines Teams zählt**. Richtig gibt 500 Punkte plus bis zu 500
  Zeitbonus. Haben alle Teams geantwortet, verschwindet die Zahl, der Ring
  (am Handy der Balken) schließt sich schnell, nach einer Sekunde wird
  aufgelöst.
- **Die Spielleitung spielt mit** und sieht deshalb weder Fragen noch
  Lösungen, nur Fortschritt, eingeloggte Teams und Punkte.
- „Pause“ lässt die laufende Frage zu Ende gehen und hält dann bei der
  Auflösung an (am Handy verschwindet sie nach 8 Sekunden, der Zähler ist
  wieder frei), „Weiter“ macht mit Anlauf weiter. „Frage verwerfen“ nimmt
  die laufende Frage aus der Wertung und springt zur nächsten. „Quiz werten“
  unten beendet ein angehaltenes Quiz auch vorzeitig.
- **Fragensätze:** eingebaut ist nur der Probe-Satz. Weitere Sätze liegen in
  `data/cup-quiz.json` (gitignored, nie ins Repo) und erscheinen in der
  Satzauswahl des Plans. Format:
  `{ "sets": [ { "name": "…", "questions": [ { "q": "…", "a": ["…","…","…","…"], "ok": 0 } ] } ] }`
  (Frage bis 200, Antworten bis 60 Zeichen, `ok` 0–3). Die Datei wird bei
  jedem Zugriff neu gelesen, ein laufendes Quiz behält seinen Satz. Der Plan
  zeigt, wie viele Fragen fehlerhaft sind und ob die Datei kaputt ist. Fehlt
  der gewählte Satz, startet das Quiz nicht; Probefragen brauchen einen
  zweiten Tipp auf den Startknopf. Frage und Antworten gehen erst beim Stellen an
  die Geräte, die Lösung erst bei der Auflösung.
- **Auflösung:** richtige Antwort grün mit Haken, von Teams getippte falsche
  rot mit Kreuz, der Rest blass. Auf dem TV zeigt die Team-Leiste je Team
  Haken und Punkte, Kreuz oder Strich (keine Antwort); am Handy steht unten
  ein großes Banner „Richtig +Punkte“, „Falsch“ oder „Keine Antwort“.

### Time Stop

- Eine Person je Team kommt nach vorn und steht mit dem Rücken zum TV.
  Die Zielzeit (ganze Sekunden) würfelt die Spielleitung zu Beginn des
  Spiels und nach jedem Versuch selbst neu (5 bis 25 s, das Feld läuft kurz
  durch); sie lässt sich überschreiben oder mit „Zufall“ neu würfeln. Dann
  tippt die Person an. Oben schlägt ein großer Knopf vor, wer dran ist
  (Team mit den wenigsten Versuchen, reihum, darin die Person mit den
  wenigsten); auch direkt nach einem Stopp ruft er die nächste Person auf.
- Am **Handy der Person** stehen nur Zielzeit und ein großer Knopf
  Start/Stopp, keine laufende Uhr. Gemessen wird am Handy; weicht die
  Messung mehr als 2 s von der des Servers ab, gilt die des Servers.
- Der TV zeigt allen anderen die laufende Zeit riesig (Sekunden groß,
  Hundertstel kleiner, jede Ziffer in fester Breite, damit nichts springt)
  und darunter einen Zeitstrahl mit Sekundenstrichen und Zielmarke (Ziel
  bei zwei Dritteln, Überziehen sieht man). Nach dem Stopp: Abweichung groß,
  „Zu früh“, „Zu spät“ oder „Volltreffer“ (bis 0,05 s) und der Platz des
  Versuchs. Versuche lassen sich löschen.
- „Time Stop werten“ (unten): je Team die mittlere Abweichung aller Versuche.

## TV-Ansichten

Teams mit Aufstellung · Ansage (Spielnummer, Name, eine Zeichnung zum
Spiel) · Spiel (Quiz, Time Stop; Ergebnis-Spiele zeigen „Spiel läuft“ mit
Titel, Zeichnung und den Teams samt Spielern, nach dem Werten das Ergebnis)
· Zwischenstand mit Zuwachs und Platzwechseln, nach dem letzten Spiel
„Endstand“ · Sieger mit Lorbeer und Feuerwerk (bei Gleichstand alle Ersten). Die Zeichnung ergibt sich
aus dem Spielnamen (Quiz, Orte/Geo, Turm, Musik/Lieder, Auto/Rennen, Time Stop/Zeit,
Geschicklichkeit, Blind, Brezel, Bier), sonst aus der Art (Ergebnis-Spiele: Pokal),
`public/js/cup-art.js`. Große Titel brechen nie mitten im Wort, sie werden
kleiner. Die Höhenlinien reichen über den ganzen Bildschirm, auch neben der
16:9-Bühne. Der Cup liegt als eigene
Ebene über der Rangliste; „Aus“ zeigt wieder die normale Rangliste.
Wechsel laufen weich (D-136): Wer bei Time Stop aufgerufen wird, gleitet
von links herein, Ziel und Skala folgen, die Ziel-Markierung wandert, neue
Versuche sortieren sich ein; beim Quiz bleiben Timer und Teams stehen,
während Fragen und Antworten wechseln.

## Technik

- Server: `server/cup.js` (Tabellen `cup_teams`, `cup_members`, `cup_games`,
  `cup_results`, `cup_quiz`, `cup_attempts` je Bereich), Quiz-Sätze in
  `server/cup-quiz.js`.
- Ein öffentlicher WS-Stand `{ type: 'cup', … }` für alle Geräte.
- Frontend: `public/cup.html` (Spielleitung), `public/js/cup-tv.js`,
  `public/js/cup-phone.js`, `public/js/cup-ui.js`, `public/js/cup-art.js`,
  `public/css/cup.css`.
- Der Cup steht in der Vollsicherung und in der automatischen Sicherung
  (D-145), die Quizfragen nicht.
