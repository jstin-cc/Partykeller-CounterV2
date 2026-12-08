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
  - **Spiel:** alle Spiele als Raster (gewertete mit ✓), darunter die Karte
    des aktuellen Spiels (Wertung eintragen bzw. Quiz und Time Stop
    steuern; gewertete Ergebnis-Spiele zeigen erst das Ergebnis, „Ändern“
    öffnet die Eingabe), dann „Fernseher zeigt“ (Aus, Teams, Ansage, Spiel,
    Stand, Sieger) und der Gesamtstand. Unten klebt ein Knopf für den
    **nächsten Schritt**: „Auf dem TV ansagen“ → (Spiel spielen und werten)
    → „Zwischenstand zeigen“ → „Weiter: nächstes Spiel“ → am Ende
    „Siegerehrung“. Während Quiz oder Time Stop laufen, ist er weg.
  - **Teams:** Name und Farbe (2 bis 6 Teams); Zuteilung der Gäste-Konten
    per Tipp auf das Team-Zeichen neben dem Namen (nochmal tippen nimmt
    raus), Namen ohne Team sind orange.
  - **Plan:** Punkte je Platz (Standard 4 · 3 · 2 · 1), Spielplan mit Art,
    Wertung, Einheit und beim Quiz dem Fragensatz;
    „Alle Wertungen löschen“ (Teams und Plan bleiben).

## Teams

Die Gäste bleiben mit ihren normalen Konten angemeldet, die Spielleitung
teilt sie Teams zu. Im Dashboard erscheint dann oben die Karte „Dein Team“
mit Platz, Punkten und Rückstand. Teamfarben sind die Tokens `--t1` …
`--t6` in `theme.css`, jedes Team hat ein Strich-Zeichen.

## Spielarten

| Art | Spiele (Startplan) | Wertung |
| --- | --- | --- |
| Ergebnis | Orte erraten, Turmbau, Musikquiz, Autorennen, Geschicklichkeit, Brezel rausbrechen, Biersorten | Platzierung antippen oder Messwert je Team eintragen (höher bzw. weniger gewinnt) |
| Quiz | Quiz | Punkte aus den Fragen, höher gewinnt |
| Time Stop | Time Stop | mittlere Abweichung von der Zielzeit, weniger gewinnt |

Aus der Spielwertung ergibt sich die Platzierung (Gleichstand = gleicher
Platz), daraus die Cup-Punkte nach „Punkte je Platz“. Alle Spiele zählen
gleich, einen Faktor gibt es nicht.
Gewertete Spiele lassen sich ändern oder verwerfen.

### Quiz

- **Läuft von selbst:** „Quiz starten“ zeigt 5 Sekunden Anlauf, dann je
  Frage 20 Sekunden, 8 Sekunden Auflösung und gleich die nächste Frage. Nach
  der letzten Frage wird automatisch gewertet (Quizpunkte → Platzierung).
- TV und alle Handys im Team zeigen Frage und vier Antworten. Die **erste
  Antwort eines Teams zählt**. Richtig gibt 500 Punkte plus bis zu 500
  Zeitbonus. Haben alle Teams geantwortet, springt die Uhr auf 1 Sekunde,
  danach wird aufgelöst.
- **Die Spielleitung spielt mit** und sieht deshalb weder Fragen noch
  Lösungen, nur Fortschritt, eingeloggte Teams und Punkte.
- „Pause“ lässt die laufende Frage zu Ende gehen und hält dann bei der
  Auflösung an, „Weiter“ macht mit Anlauf weiter. „Frage verwerfen“ nimmt
  die laufende Frage aus der Wertung und springt zur nächsten. „Quiz jetzt
  werten“ beendet ein angehaltenes Quiz vorzeitig.
- **Fragensätze:** eingebaut ist nur der Probe-Satz. Weitere Sätze liegen in
  `data/cup-quiz.json` (gitignored, nie ins Repo) und erscheinen in der
  Satzauswahl des Plans. Format:
  `{ "sets": [ { "name": "…", "questions": [ { "q": "…", "a": ["…","…","…","…"], "ok": 0 } ] } ] }`
  (Frage bis 200, Antworten bis 60 Zeichen, `ok` 0–3). Die Datei wird bei
  jedem Zugriff neu gelesen. Frage und Antworten gehen erst beim Stellen an
  die Geräte, die Lösung erst bei der Auflösung.

### Time Stop

- Eine Person je Team kommt nach vorn und steht mit dem Rücken zum TV.
  Die Spielleitung gibt eine Zielzeit in ganzen Sekunden ein (oder
  „Zufall“, 5 bis 25 s) und
  tippt die Person an.
- Am **Handy der Person** stehen nur Zielzeit und ein großer Knopf
  Start/Stopp, keine laufende Uhr. Gemessen wird am Handy; weicht die
  Messung mehr als 2 s von der des Servers ab, gilt die des Servers.
- Der TV zeigt allen anderen die laufende Zeit riesig (Sekunden groß,
  Hundertstel kleiner, jede Ziffer in fester Breite, damit nichts springt)
  und darunter einen Zeitstrahl mit Sekundenstrichen und Zielmarke (Ziel
  bei zwei Dritteln, Überziehen sieht man). Nach dem Stopp: Abweichung groß,
  „Zu früh“, „Zu spät“ oder „Volltreffer“ (bis 0,05 s) und der Platz des
  Versuchs. Versuche lassen sich löschen.
- „Time Stop werten“: je Team die mittlere Abweichung aller Versuche.

## TV-Ansichten

Teams mit Aufstellung · Ansage (Spielnummer, Name, Punkte je Platz) ·
Spiel (Ergebnis, Quiz, Time Stop) · Zwischenstand mit Zuwachs und
Platzwechseln · Sieger mit Lorbeer und Feuerwerk. Der Cup liegt als eigene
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
  `public/js/cup-phone.js`, `public/js/cup-ui.js`, `public/css/cup.css`.
- Der Cup steht nicht in der Vollsicherung.
