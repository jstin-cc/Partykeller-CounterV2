# Silvester Cup — Entwurf Minigame-Show (Stand 2026-12-07, nicht umgesetzt)

Teams treten an Silvester in mehreren Minispielen gegeneinander an und
sammeln Punkte; der TV ist die Showbühne, die Spielleitung vergibt die Punkte
am Handy. Mockup mit allen Ansichten:
[docs/inspiration/silvester-cup.html](inspiration/silvester-cup.html)
(über den Static-Server `ideen-mockups`, Port 3198).

## Ablauf

1. **Teams** — Gäste treten per QR einem Team bei (oder der Admin teilt ein).
   Jedes Team hat Farbe und Zeichen: Orange, Off-White, Navy-Grau, Lila.
2. **Spielansage** — der TV kündigt das nächste Spiel an: große Spielnummer,
   Name, Modus, Punkteleiter, Aufstellung je Team, gesetzter Joker.
3. **Spiel** läuft analog im Keller.
4. **Punktevergabe** — die Spielleitung tippt am Handy die Teams in der
   Reihenfolge ihrer Platzierung an und vergibt die Punkte. Der TV zeigt den
   Zwischenstand: Zeilen tauschen die Plätze, Punkte zählen hoch, Zuwachs und
   Platzwechsel als Marken.
5. **Mitternacht** — Countdown 10 … 0, „Frohes neues 2027“, Feuerwerk aus
   `seasonfx.js`, Siegerteam mit Lorbeer.

## Regeln im Entwurf

- Punkte je Spiel nach Platz: 10 · 6 · 3 · 1, Finale doppelt.
- Jedes Team setzt einmal pro Abend einen **Joker** (×2 für ein Spiel).
- Spielmodi für die Punkteingabe: **Platzierung** (Rangfolge antippen),
  **Duell** (Turnierbaum, Sieger rückt vor), **Schätzen** (Tipps eintragen,
  nächster Wert gewinnt).
- Spielplan im Entwurf: **fest** sind Biersorten, Orte erraten und Quiz
  (Stand 2026-12-07); die übrigen Plätze (Flip Cup, Montagsmaler, Bierpong,
  Schätzfrage, Finale Rage Cage) sind nur Vorschläge.

## Feste Spiele

Alle drei werden über ein **Team-Handy** gespielt (eins pro Team, z. B. das
des Kapitäns). Die App wertet selbst aus; aus der Spielwertung ergibt sich
die Platzierung und daraus die Cup-Punkte 10 · 6 · 3 · 1.

### Biersorten

- Fünf Becher A–E mit fünf bekannten Sorten (im Entwurf Pils, Helles, Weizen,
  Kellerbier, Dunkel); die Sortenliste sehen alle, die Zuordnung nicht.
- Am Team-Handy: Becher antippen, dann Sorte antippen, „Abgeben“.
- TV-Auflösung Becher für Becher: Sorte deckt auf, pro Team ✓ oder ✕,
  unten zählt „Richtig“ mit. Gleichstand: wer früher abgegeben hat.
- Die Lösung kennt niemand vorher: Becher unten beschriften und mischen,
  oder die Eltern schenken ein. Bei der Auflösung dreht die Spielleitung
  Becher für Becher um und tippt die Sorte ein, erst dann deckt der TV auf.
  Die App muss die Lösung also nicht vorab kennen.

### Orte erraten

- **Weltweit und eher schwer**: keine Sehenswürdigkeiten, sondern
  Alltagsszenen (Landstraße, Ortsdurchfahrt, Feldweg). Erraten wird über
  landestypische Merkmale wie Straßenmarkierung, Leitpfosten, Schilder,
  Strommasten, Kennzeichen, Häuser, Vegetation und Licht.
- Der TV zeigt das Foto; jedes Team setzt am Handy einen Pin auf eine
  Weltkarte (mit Zoom per zwei Finger). 45 Sekunden.
- Auflösung: Karte zoomt auf Ziel und Pins, Linien zum Ziel, Entfernung in
  km. Pro Foto bis zu 1000 Punkte, `1000 · e^(−km/1500)`; Summe über alle
  Fotos ergibt die Spielwertung.
- Weltkarte aus Natural Earth (gemeinfrei), Fotos frei lizenziert (z. B.
  Wikimedia Commons). Beides wird lokal abgelegt, damit es offline läuft;
  Fotos und Lösungen nur in `data/`, nicht im Repo. Das Herunterladen
  braucht vorher ein Okay.
- Das Mockup zeigt noch die Europa-Karte mit eigenen Küstenlinien als
  Platzhalter.

### Quiz

- Ablauf wie bei bekannten Live-Quiz-Apps: Frage und vier Antworten A–D auf
  dem TV, Antwort am Team-Handy, 20 Sekunden. Richtig gibt 500 Punkte plus
  bis zu 500 Zeitbonus; aufgelöst wird, wenn alle eingeloggt sind oder die
  Zeit um ist.
- Die Fragen legt Claude fest; **kein Spieler kennt sie vorher**. Sie liegen
  nur auf dem Server (`data/`, nicht im Repo) und gehen erst beim Aufdecken an
  den TV. Die Spielleitung sieht nur „Nächste Frage“.
- Schwierigkeit wird mit einem **Probelauf** festgelegt:
  [docs/inspiration/quiz-probelauf.html](inspiration/quiz-probelauf.html),
  15 Wegwerf-Fragen in drei Stufen (Leicht, Mittel, Schwer), Auswertung je
  Stufe. Die echten Fragen haben die gleiche Machart, sind aber andere.

## Ansichten im Mockup

| Nr. | Gerät | Inhalt |
| --- | --- | --- |
| 01 | TV | Teams mit Aufstellung, QR zum Beitreten, Spielplan als Laufband |
| 02 | TV | Spielansage mit Punkteleiter und Joker-Kringel |
| 03 | TV + Handy | Zwischenstand, live gesteuert vom Spielleitungs-Handy daneben |
| 04 | TV | Countdown und Siegerehrung um Mitternacht |
| 05 | Handy | Gast: eigenes Team, Platz, Punkte, „du bist dran“, Tabelle |
| 06 | TV + Handy | Biersorten: Auflösung Becher für Becher, Team ordnet am Handy zu |
| 07 | TV + Handy | Orte erraten: Foto, Karte zoomt auf Pins, Entfernung und Punkte; Pin am Handy setzen |
| 08 | TV + Handy | Quiz: Frage mit Ring-Timer, eingeloggte Teams, Auflösung mit Zeitbonus |

## Umsetzungsskizze

- **DB** (je Bereich): `cup_teams` (id, name, color, icon),
  `cup_members` (team_id, user_id), `cup_games` (pos, name, mode,
  multiplier, status), `cup_results` (game_id, team_id, place, points,
  joker). Punktestand = Summe aus `cup_results`, nichts doppelt speichern.
- **Server**: Admin-Endpunkte für Teams, Spielplan und Ergebnis; ein
  WS-Ereignis `cup` mit dem kompletten Stand, damit TV und Handys ohne
  Nachladen umschalten.
- **TV**: eigener Show-Modus in `tv.html`, solange ein Cup läuft
  (Ansicht wechselt mit dem Spielstatus: Ansage → Zwischenstand).
- **Handy**: Karte „Dein Team“ im Dashboard, Spielleitung als Admin-Tab.
- Teamfarben als neue Tokens in `theme.css` (`--t1` … `--t4`) — dafür
  wäre ein DECISIONS-Eintrag fällig.
