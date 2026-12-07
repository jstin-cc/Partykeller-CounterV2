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
  - **Spiel:** TV-Ansicht (Aus, Teams, Ansage, Spiel, Stand, Sieger),
    aktuelles Spiel wählen, Wertung eintragen bzw. Quiz und Time Stop
    steuern, Gesamtstand.
  - **Teams:** Name und Farbe (2 bis 6 Teams), Zuteilung der Gäste-Konten
    per Auswahl.
  - **Plan:** Punkte je Platz (Standard 4 · 3 · 2 · 1), Spielplan mit Art,
    Wertung, Einheit, Faktor (×1 bis ×3) und beim Quiz dem Fragensatz;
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
Platz), daraus die Cup-Punkte: Punkte je Platz × Faktor des Spiels.
Gewertete Spiele lassen sich ändern oder verwerfen.

### Quiz

- Spielleitung: „Nächste Frage“ — TV und alle Handys im Team zeigen Frage
  und vier Antworten, 20 Sekunden. Die **erste Antwort eines Teams zählt**.
- Richtig gibt 500 Punkte plus bis zu 500 Zeitbonus. Aufgelöst wird, wenn
  alle Teams geantwortet haben, die Zeit um ist oder die Spielleitung
  „Auflösen“ tippt. „Frage verwerfen“ nimmt eine Frage aus der Wertung.
- „Quiz werten“ macht aus den Quizpunkten die Platzierung.
- **Fragensätze:** eingebaut ist nur der Probe-Satz. Weitere Sätze liegen in
  `data/cup-quiz.json` (gitignored, nie ins Repo) und erscheinen in der
  Satzauswahl des Plans. Format:
  `{ "sets": [ { "name": "…", "questions": [ { "q": "…", "a": ["…","…","…","…"], "ok": 0 } ] } ] }`
  (Frage bis 200, Antworten bis 60 Zeichen, `ok` 0–3). Die Datei wird bei
  jedem Zugriff neu gelesen. Frage und Antworten gehen erst beim Stellen an
  die Geräte, die Lösung erst bei der Auflösung.

### Time Stop

- Eine Person je Team kommt nach vorn und steht mit dem Rücken zum TV.
  Die Spielleitung gibt eine Zielzeit ein (oder „Zufall“, 5 bis 25 s) und
  tippt die Person an.
- Am **Handy der Person** stehen nur Zielzeit und ein großer Knopf
  Start/Stopp, keine laufende Uhr. Gemessen wird am Handy; weicht die
  Messung mehr als 2 s von der des Servers ab, gilt die des Servers.
- Der TV zeigt allen anderen die laufende Zeit groß, danach Ergebnis und
  Abweichung. Versuche lassen sich löschen.
- „Time Stop werten“: je Team die mittlere Abweichung aller Versuche.

## TV-Ansichten

Teams mit Aufstellung · Ansage (Spielnummer, Name, Punkte je Platz) ·
Spiel (Ergebnis, Quiz, Time Stop) · Zwischenstand mit Zuwachs und
Platzwechseln · Sieger mit Lorbeer und Feuerwerk. Der Cup liegt als eigene
Ebene über der Rangliste; „Aus“ zeigt wieder die normale Rangliste.

## Technik

- Server: `server/cup.js` (Tabellen `cup_teams`, `cup_members`, `cup_games`,
  `cup_results`, `cup_quiz`, `cup_attempts` je Bereich), Quiz-Sätze in
  `server/cup-quiz.js`.
- Ein öffentlicher WS-Stand `{ type: 'cup', … }` für alle Geräte.
- Frontend: `public/cup.html` (Spielleitung), `public/js/cup-tv.js`,
  `public/js/cup-phone.js`, `public/js/cup-ui.js`, `public/css/cup.css`.
- Der Cup steht nicht in der Vollsicherung.
