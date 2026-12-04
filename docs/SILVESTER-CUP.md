# Silvester Cup — Entwurf Minigame-Show (Stand 2026-12-04, nicht umgesetzt)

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
- Spielplan im Entwurf: Bierpong, Keller-Quiz (Fragen aus der eigenen
  Statistik), Flip Cup, Montagsmaler, Wer bin ich, Schätzfrage,
  Blindverkostung, Finale Rage Cage.

## Ansichten im Mockup

| Nr. | Gerät | Inhalt |
| --- | --- | --- |
| 01 | TV | Teams mit Aufstellung, QR zum Beitreten, Spielplan als Laufband |
| 02 | TV | Spielansage mit Punkteleiter und Joker-Kringel |
| 03 | TV + Handy | Zwischenstand, live gesteuert vom Spielleitungs-Handy daneben |
| 04 | TV | Countdown und Siegerehrung um Mitternacht |
| 05 | Handy | Gast: eigenes Team, Platz, Punkte, „du bist dran“, Tabelle |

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
