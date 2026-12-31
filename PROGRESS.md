# PROGRESS.md — Meilensteine & Status

Nach jedem abgeschlossenen Schritt hier abhaken und committen. Diese Datei ist
die Wahrheit über den Projektstand (Kontextverlust-sicher). Der ältere Verlauf
(bis 2026-10-16), die abgehakten Meilensteine M0–M8 und die
Verifikationsprotokolle stehen wortgleich in
[docs/PROGRESS-ARCHIV.md](docs/PROGRESS-ARCHIV.md).

**Aktueller Stand:** Alle Meilensteine M0–M8 abgeschlossen — die App ist
funktional komplett und end-to-end im Browser getestet: zwei Bereiche
(Partykeller, Youngstars) mit Auswahlseite, Anmeldung mit Onboarding,
Dashboard mit Profil-Tab und Jahresrückblick, TV-Scoreboard mit QR und großen
Momenten, Admin mit Getränke-Protokoll und Effekt-Demo, Abend-Archiv mit
Hall of Fame, CSV-Export und Story-Bild.

## Offen

- [ ] Silvester Cup (D-133, [docs/SILVESTER-CUP.md](docs/SILVESTER-CUP.md)):
      echte Quizfragen, Orte und die richtige Zahl der Bierdeckel auf der Seite
      „Spiele einrichten“ eintragen
      (`/partykeller/spiele`, auf dem Rechner, der an Silvester läuft; geheim,
      nie ins Repo); Durchlauf mit echten Handys am TV.
- [ ] Echter Testlauf vor Ort: 2 Handys + TV im WLAN (M7; Betrieb läuft
      voraussichtlich auf einem Laptop statt auf dem Pi), dabei Höhenlinien
      und Einblendungen im Kiosk-Chromium; Test auf einem echten iPhone.
- Ideen zur Auswahl, noch nichts entschieden:
  - [docs/INSPIRATION-LANDO-2.md](docs/INSPIRATION-LANDO-2.md): L6–L8,
    L10–L14, L16, L17, L19
  - [docs/INSPIRATION-3.md](docs/INSPIRATION-3.md): L22, L25–L29
  - [docs/INSPIRATION-4.md](docs/INSPIRATION-4.md): L30–L32, L35–L38
  - [docs/INSPIRATION-DESIGN.md](docs/INSPIRATION-DESIGN.md): D1, D2, D4–D9
  - [docs/IDEEN.md](docs/IDEEN.md) und [docs/BIERPONG.md](docs/BIERPONG.md):
    Duell-Modus, Abend-Tipprunde, Bierpong
  - Anmeldeseite, Kopf: H3 (Wochentag) gefällt, Feinschliff H3a–H3e in
    [docs/inspiration/anmeldung-kopf-3.html](docs/inspiration/anmeldung-kopf-3.html);
    übrige Ideen H1–H5 in
    [docs/inspiration/anmeldung-kopf-2.html](docs/inspiration/anmeldung-kopf-2.html)
    (O4 umgesetzt; O1–O3, O5 in anmeldung-details.html weiter offen)

## Verlauf

Neueste oben. Wird der Verlauf lang, wandern ältere Einträge wortgleich ins
Archiv.

Seit 2026-12-31: **Drei Designabweichungen behoben**: Knopf „… ist dran“ bricht
mit langen Namen um, „kein Tipp“ auf dem TV erreicht 4,5:1, der Reiter
„Mitnehmen“ passt auch bei 320 px. Offen aus derselben Durchsicht: Equalizer
(48 Balken statt einer langsamen Daueranimation) am TV-Rechner testen, Weltkarte
geht ohne Bewegung auf und zu, drei große Zahlen ohne `--track-num`.

Seit 2026-12-31: **Schalter „Spoilerschutz“ im Admin** (D-166), ohne Wahl an,
gilt für alle Geräte. Verdeckt auch in der Spielleitung und auf der Team-Karte
am Handy alles, was noch nicht angesagt ist. Geprüft mit `npm test` und im
Browser bei 375 px; nicht auf echten Handys und nicht am echten TV.

Seit 2026-12-31: **Spoilerschutz auf „Spiele einrichten“** (D-165). Die Seite
öffnet immer verdeckt, Inhalte kommen erst nach „Lösungen anzeigen“ vom Server.
Als harte Regel 8 in CLAUDE.md festgehalten. Geprüft mit `npm test` (neuer
Test am echten Server) und im Browser bei 375 px mit Platzhaltern; nicht auf
einem echten Handy.

Seit 2026-12-31: **Bierdeckel im Fass statt Rennspiel** (D-164). Neue Spielart
„Schätzen“: Jedes Team tippt am Handy eine Zahl, 10 Minuten Zeit, der TV zeigt
Uhr und wer schon getippt hat. Aufgelöst wird Schritt für Schritt, erst die
richtige Zahl, dann vom schlechtesten zum besten Tipp. Die richtige Zahl trägt
man auf „Spiele einrichten“ ein, sie steht nie im Repo. Pläne, Sicherungen und
Mitnehmen-Dateien mit dem Rennspiel stellen sich von selbst um. Geprüft mit
`npm test` und im Browser mit sechs Teams und sechs Handys, samt Neustart
mitten im Spiel; nicht am echten TV und mit echten Handys.

Seit 2026-12-30: **Reihenfolge auf „Spiele einrichten“** (Reiter „Ablauf“) und
**Nachfrage zum Bonusspiel** nach dem letzten Spiel ohne Gleichstand (D-163).
Behoben: Die Prüfung auf Gleichstand rechnete beim Bauen mit zwei Sets mit den
normalen Punkten statt mit 5, 3, 1. Geprüft mit `npm test` und im Browser.

Seit 2026-12-30: **Fragendateien hochladen** (D-162) im Reiter „Mitnehmen“,
sie kommen zu den eigenen Fragensätzen dazu.

Seit 2026-12-30: **Reiter „Mitnehmen“** (D-161) auf „Spiele einrichten“:
Vorbereitung als eine Datei herunterladen und am anderen PC einspielen.
Geprüft mit `npm test` und im Browser zwischen zwei Servern.

Seit 2026-12-30: **Blind Bauen mit zwei Sets** (D-160): je Set eigene Uhr,
eigener 1. bis 3. Platz und 5, 3, 1 Punkte. Bestehende Pläne stellen sich um.
Geprüft mit `npm test` und im Browser mit sechs Teams.

Seit 2026-12-30: **Knopf „Ganzen Cup löschen“** (D-159) im Plan und auf
„Spiele einrichten“, dreimal zu bestätigen, mit Sicherung davor.

Seit 2026-12-30: **Rennspiel zählt die Zeiten eines Teams zusammen** (D-158),
mit Nachfrage beim Werten, wenn die Teams ungleich oft gefahren sind.

Seit 2026-12-30: **Geo Guesser mit Plätzen je Ort, Lieder raten mit Equalizer
und Live-Punkten, Rennspiel mit Bestenliste** (D-155 bis D-157). Bestehende
Spielpläne stellen sich beim Start selbst um. Geprüft mit `npm test` und in
einer Demo-Instanz mit drei Teams (TV und Handy).

Seit 2026-12-30: **Uhren für die Spiele auf Zeit** (D-154) — Turmbau mit Timer
(15 Minuten), Lukas Rennspiel mit Stoppuhr je Person, Blind Bauen mit einem
Stopp je Team, Brezel mit einfacher Stoppuhr; groß auf dem TV, bedient in der
Spielleitung. Bestehende Spielpläne stellen sich beim Start selbst um. Geprüft
mit `npm test` und in einer Demo-Instanz mit drei Teams (TV, 390 und 820 px,
Server-Neustart mit laufendem Timer).

Seit 2026-12-29: **Weltkarte auf dem TV ohne Ländergrenzen** (D-152), damit
das Raten schwerer ist; beim Einrichten der Orte bleiben sie zur Hilfe.

Seit 2026-12-29: **Einfache Markierung statt Fadenkreuz** beim Geo Guesser
(D-152) — orangefarbener Punkt mit kurzer, dünner weißer Linie senkrecht nach unten,
ihr unteres Ende ist genau der Ort (die gezeichnete Stecknadel davor gefiel
nicht). Dieselbe Markierung zeigt „Spiele einrichten“. Geprüft in einer
Demo-Instanz (Berlin, Spitzbergen, Fidschi).

Seit 2026-12-29: **Seite „Spiele einrichten“** (D-153) — eigene Bilder
hochladen, den Ort auf der Weltkarte antippen, Quizfragen schreiben; alles
speichert sich selbst in dieselben Dateien wie bisher von Hand. Geprüft mit
`npm test` und in einer Demo-Instanz (Upload, Karte mit Maus und zwei Fingern,
Quiz, zweites Gerät, Server-Neustart, danach gespielt; 390 und 820 px).
Offen: Upload mit echten iPhone-Fotos.

Seit 2026-12-29: **Geo Guesser mit Bild und Weltkarte** (D-152) — je Ort
erst das Bild, dann die Weltkarte zum Bekleben mit echten Stickern, dann die
Auflösung mit Fadenkreuz, Name und Land; Steuerung über den Knopf „nächster
Schritt“, Punkte trägt die Spielleitung ein. Geprüft mit `npm test` und in
einer Demo-Instanz (Probebilder und eigene Orte, Hochkant-Bild, Neustart
mitten in der Karte, Spielleitung bei 390 und 820 px). Offen: eigene Bilder,
Blick auf dem echten TV.

Seit 2026-12-28: **Endgültiger Spielplan, Brezel als Tiebreaker** (D-151) —
acht Spiele in der Reihenfolge des Nutzers; „Brezel rausbrechen“ erscheint als
Bonus nur bei Gleichstand auf Platz 1, nur für diese Teams und ohne Punkte.
Vorhandene Pläne werden beim Start umgestellt. Neue Zeichnung für „Blind
Bauen“. Geprüft mit `npm test` und in einer Demo-Instanz (Spielleitung und TV
von Spiel 8 über den Bonus bis zur Siegerehrung).

Seit 2026-12-23: **Neuer Jahresrückblick für alle** (D-150) — ersetzt den
alten, `?entwurf` gibt es nicht mehr. Statt der Sammelkarte steht am Ende
wieder die alte Schlussseite samt altem Story-Bild. Der Rückblick 2026 bleibt
bis Ende Januar stehen, ab 1. Februar zeigt er 2027 (`reviewYear()`, Test in
`test/review.test.js`). Alte Seiten Getränk und Rivale sowie die Kartenbilder
sind entfernt. Offen: Blick auf einem echten Handy.

Seit 2026-12-23: **Rückblick-Entwurf im gewählten Stil** (D-149) — Mittrinker:
zwei Bierdeckel mit umlaufender Schrift, der rechte dreht sich zur Lösung um,
Antworten als kleine Deckel. Typ: sechs neue Strichzeichnungen, die sich nach
der Walze selbst zeichnen, darunter eine Zeile mit Anteil und Schnitt. Karte
unverändert. Geprüft in der Demo bei 375×812 und 360×640 samt langem Namen,
zwei Antworten und Stunden-Ersatz; offen: Blick auf einem echten Handy.

Seit 2026-12-23: **Rückblick-Entwurf nachgebessert** — Summe ohne Blasen und
Schaum (läuft nur noch orange voll), über den Antworten steht „Rate mal: Wer
trinkt am häufigsten mit dir?“. Drei Stilrichtungen als Vergleichsseite.

Seit 2026-12-23: **Neuer Jahresrückblick als Entwurf** (D-148) — nur mit
`?entwurf` am Dashboard, der heutige bleibt unverändert. Sechs Seiten:
Summe (Zahl läuft mit Bier und Schaum voll), bester Abend, Stempelkarte,
Mittrinker zum Raten mit anstoßenden Krügen, Trinktyp mit Walze und sechs
eigenen Zeichnungen, Sammelkarte (umdrehen, neigen, als Bild speichern).
`/review` liefert dazu `type` und `mate`. Geprüft in der Demo (375×812,
360×640, langer Name, ein Abend, ohne Mittrinker) und mit
`test/review.test.js`; offen: Blick auf einem echten Handy.

Seit 2026-12-23: **Spielleitung auf dem iPad geprüft** — Hoch- und Querformat
(744 bis 1180 px) passen ohne Umbau, am besten im Hochformat. Eingabefelder
in Spielleitung und Admin auf Touch-Geräten jetzt 17 statt 15 px, sonst
zoomt iOS beim Antippen in die Seite. Offen: Test auf dem echten iPad.

Seit 2026-12-23: **Spielleitung bleibt simpel** (D-147) — Startcheck und
Vorschau vor dem Werten (D-146) nach kurzem Ausprobieren wieder entfernt, auf
Wunsch des Nutzers. Geblieben ist nur: Fehlermeldungen stehen über dem Knopf
„nächster Schritt“ statt darauf.

Seit 2026-12-22: **Cup vor Silvester gehärtet** (D-145) — nach einem Review
der ganzen App: Pause im Quiz gibt am Handy den Zähler wieder frei;
Siegerehrung zeigt bei Gleichstand alle Ersten; eine korrigierte Wertung
bringt Zwischenstand und Reihenfolge nicht mehr durcheinander; Neujahrsgruß
auch auf der Cup-Ebene; Team-Karte unter den Getränken; Probefragen nur mit
zweitem Tipp, fehlender Fragensatz startet nicht. Cup steht in der Sicherung,
der laufende Abend wird spätestens alle 15 Minuten gesichert, auf Wunsch auch
auf einen USB-Stick (`BACKUP_COPY_DIR`). Fehlversuche zählen je Ziel, tote
Verbindungen fallen nach 5 s auf, `npm run seed` schützt echte Datenbanken,
Pakete aktualisiert, erste Tests (`npm test`).

Seit 2026-12-09: **Quiz-Farben wärmer** (D-144) — richtig/falsch in der
Auflösung (TV und Handy) kräftiger und weniger kalt: eigene Tokens
`--right` #36c027 und `--wrong` #ee3124 statt `--gain`/`--loss`.

Seit 2026-12-09: **Cup-TV Feinschliff** (D-143) — Ansage mit Zeichnung zum
Spiel statt Punkte je Platz (`js/cup-art.js`, Striche zeichnen sich ein);
Ergebnis-Spiele zeigen nach „Spiel starten“ eine eigene Ansicht „Spiel
läuft“ (Titel, Zeichnung, Teams mit Spielern); große Titel verkleinern sich
statt „TURMBA / U“ (`fitText`, `data-fit`, auch Spielleitung und Handy);
Höhenlinien über den ganzen Bildschirm statt nur über die 16:9-Bühne;
Quiz: haben alle geantwortet, verschwindet die Zahl und der Ring schließt
sich schnell (Server sendet `allIn`); Time Stop würfelt das Ziel zu Beginn
und nach jedem Versuch; Gleichstand im Gesamtstand: wer zuerst da war,
bleibt vorne; nach dem letzten Spiel „Endstand“.

Seit 2026-12-09: **Cup: ein Ablauf** (D-142) — Werten („Wertung speichern“,
„Quiz werten“, „Time Stop werten“) liegt jetzt im Knopf für den nächsten
Schritt unten, ausgegraut, bis etwas eingetragen ist bzw. Quiz oder Time
Stop stehen; die Wertungsknöpfe in der Spielkarte sind weg. Die TV-Ansage
zeigt keine Art-Chips mehr („Time Stop“, „Blind stoppen“ usw.).

Seit 2026-12-09: **Rückblick weich schließen** — Höhenlinien und Filmkorn
blenden beim Schließen im Takt der Farbe aus (beim Öffnen ein), statt am
Ende hart auf die orange Kachel zu springen. Die Fläche schrumpft in einem Zug
direkt in die Kerbenform der Kachel (gleicher Pfadaufbau in beiden Zuständen,
`notchPath` mit x/y), statt erst zum Rechteck und dann zur Kerbe.

Seit 2026-12-09: **Gestaltungsregeln im Check** (D-141) — acht Regeln
durchgemessen und umgesetzt: Laufweite als Token (`--track-*`, 40 Stellen),
verschachtelte Ecken (Reiterleiste, Cup-Antworttasten), TV-Text ab 22 px
(Podest-Etikett nur noch Zahlen), Avatar-Initialen optisch mittig
(`text-box`), 44-px-Trefferflächen ohne Überlappen (Dock-Pille, Admin-Felder,
Schalterzeilen, Regler, Effekt-Knöpfe, Cup-Farbpunkte, PIN-Schließen,
Zurück im Cup), Kontrast (Mischen-Schrift über `--mix-text`, Cup-Schloss).
Mischen-Farbe als Fläche bleibt. Am Handy (375 und 320 px, Touch) alle
Seiten geprüft; dabei behoben: Cup-Schalter ragte bei 320 px über den Rand,
Fußkarte stapelt ihre zwei Zeilen unter 360 px, „Weniger gewinnt“ bricht um.
Allgemeine Lehren in [docs/DESIGNREGELN-ALLGEMEIN.md](docs/DESIGNREGELN-ALLGEMEIN.md).

Seit 2026-12-09: **Strichstärke der Symbole** (D-140) — jede Icon-Linie
ist so dick wie der Buchstabenstamm der Schrift daneben: Regel `.ico`/`--stem`
in theme.css, Formen in js/icons.js für kräftige Linien neu gezeichnet
(Stift, Papierkorb, Schlüssel, Auge). Angepasst: Pfeil in Knöpfen (drei
Stufen), Plus, Admin-Menü, Protokoll, Archiv-Stift, PIN-Löschtaste (jetzt ←),
Plus auf den Getränkekarten, Cup-Teamzeichen und Haken/Kreuz. Vorher
gemessen (8 Stellen 17–51 % zu dünn), danach im Testserver nachgemessen.

Seit 2026-12-08: **Persönlicher und reibungsloser** (D-139) — Onboarding
zeigt auf Podest, Rangliste, Fun-Fact-Band und beim Nachbarn echte Gäste
statt Beispielnamen; die Fußkarte im Profil grüßt mit Namen; nach Standby
oder WLAN-Rückkehr verbindet das Handy sofort neu. Im Testserver (Kopie der
Datenbank) bei 375 px geprüft.

Seit 2026-12-08: **Abendsieger erst nach dem Abend** (D-138) — Abzeichen,
Lorbeer/Chip, Jahresrückblick, Fun-Fact „meiste Tagessiege“ und Hall of
Fame zählen den laufenden Abend nicht mehr; Archiv und TV-Plakat sagen dort
„Führt gerade“. Per API und im Archiv geprüft.

Seit 2026-12-08: **Silvester Cup, Quiz-Auflösung deutlicher** — richtig
grün mit Haken, getippte falsche Antworten rot mit Kreuz (TV und Handy),
Team-Leiste am TV mit Haken/Kreuz, am Handy großes Banner Richtig/Falsch.
Im Testserver mit richtiger, falscher und fehlender Antwort geprüft.

Seit 2026-12-08: **Silvester Cup, Spielleitung als geführter Ablauf**
(D-137) — Spiele per Pfeil statt Raster, TV-Stufen Ansage · Spiel · Stand
direkt in der Spielkarte, Ablaufknopf schaltet den TV mit (Spiel ansagen →
Spiel/Quiz starten → Zwischenstand → Weiter), weitere TV-Ansichten
eingeklappt. Time Stop schlägt die nächste Person vor. Server nimmt ohne
Wahl das erste offene Spiel. Bei 375 px durchgeklickt (Ergebnis-Spiel,
Quiz-Start, Blättern).

Seit 2026-12-08: **Silvester Cup, weiche Übergänge** (D-136) — TV-Show per
View Transition: Szenenwechsel gleiten, innerhalb eines Spiels gleiten
bleibende Teile an ihren Platz (Time Stop: Person von links, Ziel-Markierung
wandert, Versuche sortieren sich ein; Quiz: Timer und Teams bleiben stehen,
nur frisch eingeloggte Teams poppen). Handy-Einblendung fährt herein und
sinkt weg. Im Testserver geprüft, Rückfall ohne View Transition ebenfalls.

Seit 2026-12-08: **Silvester Cup, Spielleitung am Handy** — kompakter Kopf,
Spiele als Raster statt Seitwärts-Leiste, Knopf „nächster Schritt“ unten
(Ansagen → Zwischenstand → Weiter → Siegerehrung), gewertete
Ergebnis-Spiele erst als Ergebnis mit „Ändern“, Team-Zuteilung per Tipp
aufs Team-Zeichen statt Auswahlliste. Bei 375 px im Browser durchgeklickt. Die Pillen
Art/Wertung im Kopf der Spielkarte entfernt.

Seit 2026-12-08: **Silvester Cup, Treppchen der Ansage** — bei flacher
Punkteverteilung (z. B. 5 · 3 · 2 · 1) ragten die Zahlen aus den kleinen
Kästen. Jetzt 128 px Grundhöhe, gestaffelt wird nur der Rest.

Seit 2026-12-07: **Silvester Cup, schneller auflösen** (D-134) — haben alle
Teams geantwortet, springt die Quizuhr auf 1 s und löst dann auf (vorher
sofort). Per Skript getestet.

Seit 2026-12-07: **Silvester Cup, Rückfragen im Knopf** (D-135) — „Wertung
verwerfen“ ging im eingebetteten Browser nicht, weil `confirm()` dort sofort
Abbrechen liefert. Alle Rückfragen der Spielleitung (Wertung verwerfen,
Versuch, Team, Spiel löschen, alle Wertungen löschen) jetzt per zweitem
Tipp auf den rot gewordenen Knopf; im Pane getestet.

Seit 2026-12-07: **Silvester Cup, Spielleitung spielt mit** (D-134) — Quiz
läuft nach „Quiz starten“ von selbst (Anlauf, Frage, Auflösung, nächste
Frage, am Ende automatisch gewertet); die Spielleitung sieht keine Fragen
mehr, nur Fortschritt, eingeloggte Teams und Punkte, mit Pause/Weiter und
Frage verwerfen. Time Stop: Zielzeit in ganzen Sekunden; TV-Uhr neu mit
Ziffern in fester Breite, Hundertstel klein, Zeitstrahl mit Zielmarke,
danach Abweichung mit „Volltreffer“/„Zu früh“/„Zu spät“ und Platz.
Faktor je Spiel entfernt. Getestet per Skript (kompletter Quizlauf mit
Pause, Verwerfen, Auto-Wertung) und im Browser (TV, Spielleitung).

Seit 2026-12-07: **Silvester Cup umgesetzt** (D-133) — zuschaltbar im
Admin (Einrichtung), sonst unsichtbar. Eigene Spielleitung `/<bereich>/cup`
mit TV-Steuerung, Teams und Zuteilung der Konten, Punkte je Platz
(4 · 3 · 2 · 1, einstellbar) und Spielplan mit Faktor. Startplan: Quiz,
Orte erraten, Turmbau, Musikquiz, Autorennen, Time Stop, Geschicklichkeit,
Brezel rausbrechen, Biersorten — alle außer Quiz und Time Stop nur mit
Ergebniserfassung. Quiz: jedes Handy im Team, erste Antwort zählt, Probe-
Satz eingebaut, echte Sätze geheim in `data/cup-quiz.json`. Time Stop:
Zielzeit und Knopf am Handy der Person, laufende Zeit groß auf dem TV.
TV-Ebene mit Teams, Ansage, Spiel, Zwischenstand und Siegerehrung,
Team-Karte im Dashboard. Im Browser durchgespielt (Quiz mit Auflösung,
Ergebnis nach Wert und Platz, Time Stop am Handy, alle TV-Ansichten).

Seit 2026-12-07: **Silvester Cup, Orte außerhalb** — Orte erraten wird
außerhalb der App gespielt; Ansicht 07 im Mockup ist jetzt die
Ergebniserfassung (Spielleitung trägt Punkte je Team ein, TV zeigt
Rangfolge und Cup-Punkte). Europa-Punktkarte entfernt.

Seit 2026-12-07: **Silvester Cup, Absprachen** — Biersorten: Lösung kennt
vorher niemand (Becher unten beschriftet und gemischt oder Eltern schenken
ein), die Spielleitung tippt sie bei der Auflösung ein. Orte erraten:
weltweit, schwer, Alltagsszenen statt Sehenswürdigkeiten, Punkte
`1000 · e^(−km/1500)`. Steht in [docs/SILVESTER-CUP.md](docs/SILVESTER-CUP.md).

Seit 2026-12-07: **Silvester Cup, feste Spiele** — Mockup um Biersorten
(Becher zuordnen, Auflösung Becher für Becher), Orte erraten (Pin auf
Europa-Punktkarte, Zoom auf die Pins, Entfernung und Punkte) und Quiz
(Team-Handy, 20 Sekunden, Zeitbonus) erweitert; Spielplan umgestellt.
Neuer Quiz-Probelauf
[docs/inspiration/quiz-probelauf.html](docs/inspiration/quiz-probelauf.html)
mit 15 Wegwerf-Fragen in drei Stufen. Regeln in
[docs/SILVESTER-CUP.md](docs/SILVESTER-CUP.md). Nicht umgesetzt.

Seit 2026-12-04: **Entwurf Silvester Cup** — Minigame-Show mit vier Teams:
[docs/SILVESTER-CUP.md](docs/SILVESTER-CUP.md) (Ablauf, Regeln,
Umsetzungsskizze) und Mockup
[docs/inspiration/silvester-cup.html](docs/inspiration/silvester-cup.html)
mit TV-Teams, Spielansage, Zwischenstand (live vom Spielleitungs-Handy
gesteuert), Mitternacht mit Feuerwerk und Gast-Ansicht. Nicht umgesetzt.

Seit 2026-11-05: **Quellenliste** — [docs/QUELLEN.md](docs/QUELLEN.md)
listet Fremdcode, Schriften, Pakete (mit Lizenz), Vereinsbilder und die
Gestaltungs-Vorbilder außer landonorris.com, jeweils mit Link und
Entscheidung.

Seit 2026-11-05: **Admin-Login → Anmeldung ohne harten Schnitt** (D-132) —
„Zurück zur Nutzeranmeldung“ führte immer zur Anmeldeseite; wer als Gast
angemeldet war, wurde dort unsichtbar ins Dashboard weitergeleitet (Übergang
in eine leere Seite, dann Sprung). Jetzt geht der Link für Angemeldete direkt
ins Dashboard („Zurück“), sonst gleitet „Admin Zugang“ in „Anmeldung“. Der
Platzhalter „Konten werden geladen …“ blitzt nicht mehr auf (erst nach
0,6 s). Hinweis: Im Vorschau-Fenster werden seitenübergreifende Übergänge
übersprungen, der Morph ist dort nur über die Namen geprüft.

Seit 2026-11-05: **PIN-Tastenfeld springt nicht mehr** — beim Anlegen
verschwand „Ohne PIN“ im Schritt „PIN wiederholen“, das unten hängende Blatt
wurde niedriger und das Tastenfeld rutschte mitten in der Eingabe nach unten.
Der Knopf bleibt jetzt unsichtbar stehen (nicht antippbar), das Tastenfeld
bleibt an seinem Platz, auch nach „PINs stimmen nicht überein“.

Seit 2026-11-05: **Schriftskala, Abstandsraster, Trefferflächen** (D-131) —
statt rund 45 Schriftgrößen gibt es 14 Stufen als Token (`--fs-11` …
`--fs-80`), alle festen Größen in `theme.css` und den Handy-Seiten laufen
darüber. Abstände (gap, padding, margin) auf das 4-px-Raster gerundet,
Gleichstand nach unten, damit nichts breiter wird. Kleine Knöpfe, Reiter,
Wortmarke, Zurück, ⋯ und Überspringen haben auf Touch-Geräten eine
unsichtbare 44-px-Trefferfläche. Bei 320/360/375 px geprüft (kein Überlauf,
Trefferflächen greifen), TV in 1600 × 900 unverändert.

Seit 2026-11-05: **Lesbarkeit nach WCAG** (D-130) — keine Schrift mehr
unter 11 px (vorher bis 8,5 px; Zifferblatt im Rückblick mitskaliert).
Kontraste auf AA gehoben: `--ink-faint` dunkel und hell, `--ink-muted` und
`--accent-text` auf Creme; neues Token `--line-control` für Feld- und
Umriss-Knopf-Rahmen. Im Onboarding ist „Gesamt“ der Mischen-Karte wieder
lesbar (vorher 1,55:1). Abend-Kennzahlen bei 11 px enger gesperrt, passen
ab 360 px vierspaltig. Bei 320/360/375 px geprüft, kein Überlauf.

Seit 2026-11-05: **Mobil-Feinschliff** — alle Handy-Seiten (ohne TV) bei
320, 360 und 375 px durchgeprüft. Onboarding-Titel laufen auf 320 px nicht
mehr über den Rand (die Seite ließ sich seitlich verschieben). Im Abend-Archiv
stoßen die Kennzahl-Beschriftungen („Mischen“/„Gesamt“) nicht mehr aneinander;
unter 360 px stehen sie 2 × 2, die Getränkezahl des Siegers unter dem Namen,
das Spitzen-Etikett bricht nicht mehr um. Admin: lange Effekt-Namen brechen
um statt abgeschnitten zu werden. Namensfelder starten mit großem
Anfangsbuchstaben, das QR-Adressfeld zeigt die URL-Tastatur.

Seit 2026-11-05: **Rückblick bleibt dunkel** (D-129) — die ruhige Fassung
ist jetzt die einzige: kein Farbwechsel zwischen den Seiten, keine
Wisch-Fläche, der Schalter `?ruhig` ist entfernt.

Seit 2026-11-05: **Rückblick: ruhige Fassung als Entwurf** — mit `?ruhig`
an der Dashboard-URL bleiben alle Story-Seiten dunkel (kein Farbwechsel), die
Laufbänder sind dann Orange und Creme. Außerdem für beide Fassungen: kein
Kringel mehr unter dem Lieblingsgetränk; die Abendkurve bleibt in der
Spalte, ist vom Rand eingerückt (Spitzenpunkt und Schild werden nicht mehr
abgeschnitten) und etwas höher.

Seit 2026-11-05: **Jahresrückblick überarbeitet** (D-128) — jede Story-Seite
hat ihre Farbstimmung (dunkel, Orange, Creme, Navy; Getränkeseite in der
Farbe des Lieblingsgetränks), die neue Farbe geht beim Blättern als Kreis vom
Tippunkt auf. Neue Grafiken: Jahreszahl als Umriss hochkant am Rand,
Getränkebalken, randlose Abendkurve mit Spitzenpunkt, Stempelkarte auf
Creme, 24-Stunden-Zifferblatt mit Zeiger, Kräftemessen-Balken beim Rivalen,
gekreuzte „Prost“-Laufbänder auf der orangen Abschlussseite; Kringel unter
Serif-Wörtern, feines Filmkorn. Geprüft in der Demo (375×812 und 360×640,
schnelles Tippen, Schließen auf farbiger Seite, Öffnen aus der Kachel).

Seit 2026-11-04: **Krone gezeichnet** — „Du führst!“ in der Ranglisten-Karte
zeigt statt des 👑-Emojis eine flache SVG-Krone in Akzentfarbe, passend zu ▲/▼.

Seit 2026-11-04: **Abschnittszeile ohne Quadrat** — `.sec-title` hat kein
oranges Quadrat mehr davor („Rangliste“, „Rückblick“, Onboarding-Vorschau).

Seit 2026-11-04: **Rückblick-Karte mit Abschnittszeile** — „Rückblick“ im
Profil steht jetzt wie „Rangliste“ als `.sec` (Quadrat + auslaufende Linie),
auf Orange in Akzent-Tinte.

Seit 2026-11-04: **Fußkarte zeigt den Abend** — statt „Stand heute Abend“
steht oben in der Abschiedskarte des Dashboards der Abend-Name (D-028), sonst
das Datum („Mi, 04.11.“). Der Server liefert dafür `todayName` im State.

Seit 2026-11-04: **Entwurf Wochentag im Kopf** — `docs/inspiration/anmeldung-kopf-3.html`:
H3a mit Datum darüber, H3b direkt am Titel, H3c schräg mit Kringel, H3d hell
mit orangem Punkt, H3e riesig und blass im Hintergrund. Der Wochentag folgt
dem Party-Abend (bis 6 Uhr der Vortag, D-005). Noch nichts entschieden.

Seit 2026-11-04: **Entwurf Kopf, Runde zwei** — `docs/inspiration/anmeldung-kopf-2.html`:
H1 „● 7 heute da“ rechts in der Titelzeile (Legende zum Punkt), H2 Titel als
Laufband, H3 Wochentag in der orangen Serif, H4 Karteireiter (die Linie über
der Liste hebt sich um den Titel), H5 Umriss füllt sich (Idee D5).
Vorschlag: H4 + H1. Noch nichts entschieden.

Seit 2026-11-04: **„Heute da“-Punkt in der Anmeldeliste** (D-127, Entwurf O4
ohne Puls) — wer am laufenden Abend schon etwas gezählt hat, bekommt einen
orangen Punkt unten rechts am Namenskreis. `GET /api/players` liefert dafür
`today` (nur ja/nein). Der Punkt sitzt neben dem Kreis, nicht darin, damit er
beim Anmelden nicht mit in den Dashboard-Kopf gleitet. Geprüft in der Demo
(neues Konto ohne Getränk ohne Punkt, Anmelden bis ins Dashboard).

Seit 2026-11-04: **Entwurf kleine Details für die Anmeldeseite** —
`docs/inspiration/anmeldung-details.html`: O1 Kringel unter „Anmeldung“,
O2 Kontozahl als orange Serif-Hochzahl, O3 Umriss-Zahl hinter der Titelzeile
(Idee D6), O4 „Heute da“-Punkt am Namenskreis (bräuchte ein Feld mehr in
`/api/players`), O5 Auftakt (Titel wischt herein, Linie zeichnet sich).
Vorschlag: O1 + O2 + O4 + O5. Noch nichts entschieden.

Seit 2026-11-04: **Anmeldeseite mit schlichtem Kopf** (D-126, Entwurf N1 ohne
„Neu hier“) — das Logo steht oben rechts in der Kopfleiste wie im Dashboard,
darunter nur „Anmeldung“ als Titelzeile, dann die Liste (unverändert). Weg
sind „Wer bist du?“ mit Kringel, der „Neu hier“-Sprung und die Zeile „Dein
Konto · 15 Konten“. Am Handy (375 × 667) steht der erste Name bei 126 statt
444 px, sieben Namen sind ohne Scrollen zu sehen. Am Rechner Liste links,
Registrierkarte rechts (klebt beim Scrollen). „Anmeldung“ aus dem Menü
gleitet weiter in die Überschrift.

Seit 2026-11-04: **Entwurf Kopf der Anmeldeseite** —
`docs/inspiration/anmeldung-kopf.html`: die Liste bleibt unverändert, nur der
Kopf wird kleiner, das Logo wandert (außer in K3) in die Kopfleiste. K1 eine
Titelzeile „Wer bist du?“ mit Kringel (erster Name bei 182 statt 444 px),
K2 nur eine Abschnittszeile (118 px), K3 eine kleine Kerbenkarte mit „Neu
hier“ in der Kerbe (256 px). Dazu ohne „Wer bist du?“, nur mit „Anmeldung“: N1 Titelzeile mit „Neu
hier“ daneben (128 px), N2 groß über die ganze Breite (182 px), N3 nur die
Abschnittszeile (118 px). Noch nichts entschieden.

Seit 2026-11-04: **Registrieren mit dem PIN-Blatt** (D-125) — „Neu hier?“
fragt nur noch den Namen. „Konto anlegen“ öffnet das Blatt mit Ziffernblock:
„PIN festlegen“, dann „PIN wiederholen“ (passen sie nicht: Punkte wackeln rot,
zurück zu „festlegen“), oder „Ohne PIN“ (gleitet in „Weiter“ des
Onboardings). Ein vergebener Name meldet sich schon vor dem Blatt. Geprüft in
der Demo: vergebener Name, falsche Wiederholung, Anlegen mit PIN (Konto
verlangt danach die PIN) und ohne PIN, jeweils bis ins Onboarding.

Seit 2026-11-04: **PIN-Ziffernblock reagiert auch bei schnellem Tippen** —
die Tasten lösen schon beim Aufsetzen des Fingers aus (`pointerdown` statt
`click`); vorher verschluckte der Browser Klicks, wenn sich zwei Berührungen
überlappten oder der Finger beim Loslassen verrutschte. Nach einer falschen
PIN ist die Eingabe sofort wieder frei (vorher gingen Ziffern in den ersten
0,45 s verloren). Tastatur (Enter/Leertaste auf einer Taste, Ziffern,
Rücktaste, Esc) geht weiter.

Seit 2026-11-04: **PIN-Eingabe als Blatt mit Ziffernblock** (D-124, Entwurf
P1) — die aufklappende PIN-Zeile in der Anmeldeliste ist weg. Ein Tipp auf ein
Konto mit PIN öffnet ein Blatt von unten (ab 640 px als Karte in der Mitte):
Namenskreis, Name, vier Punkte, eigener Ziffernblock. Nach der vierten Ziffer
wird sofort angemeldet; eine falsche PIN färbt die Punkte rot, sie wackeln
und leeren sich. Schließen über ✕, Tipp daneben oder Esc; am Laptop gehen auch
Zifferntasten und Rücktaste. Beim Anmelden gleiten Namenskreis und Name aus
dem Blatt in den Dashboard-Kopf. Geprüft in der Demo am Handy (375 px) und am
Rechner: falsche PIN, Löschen, Esc, richtige PIN bis ins Dashboard.

Seit 2026-11-04: **Entwurf neue Anmeldeseite** — `docs/inspiration/anmeldung-neu.html`
(über `ideen-mockups`, Port 3198): Kopf auf eine Zeile „Wer bist du?“
verkleinert, Logo in die Kopfleiste. Liste A (kompakte Zeilen, „Neues Konto“
unten angedockt, 8 von 15 Namen sichtbar), B (Raster, letztes Konto als breite
Kachel, 9 von 15), C (Namensplakat, alle 15). PIN P1 als Blatt mit eigenem
Ziffernblock (Auto-Absenden nach 4 Ziffern, falsche PIN wackelt) oder P2 als
aufgeräumte Inline-Karte. Noch nichts entschieden.

Seit 2026-11-04: **Zählseite passt sich der Displayhöhe an** — am Handy
füllt die Seite genau den Bildschirm: die drei Getränkekarten teilen sich die
freie Höhe bis „Abmelden“ (94–220 px), Name, Plus und Zahl wachsen mit der
Kartenhöhe (Container-Einheiten), die Tageszahl mit der Displayhöhe. Geprüft
auf 375 × 667 (unverändert kompakt), 390 × 844, 430 × 932 und 532 × 1100.
Seit 2026-11-04: **Zählseite passt aufs Handy** — Entwurf A aus
[docs/inspiration/zaehlen-kompakt.html](docs/inspiration/zaehlen-kompakt.html)
umgesetzt (nur unter 960 px): kleinerer Kopf, flachere Umschalter, Tageszahl
84 statt 112 px, Getränkekarten 94 statt 124 px. Auf 375 × 667 endet die
Mischen-Karte bei 636 px statt 802 px; Andocken und Profil-Tab geprüft,
Desktop unverändert.
Seit 2026-11-04: **Getränkeknöpfe ohne „Heute“** — die Zahl auf den
Bier/Shots/Mischen-Karten (Dashboard und Onboarding-Vorschau) steht allein.
Seit 2026-11-04: **Design angeglichen** — Menüknopf überall 44 px (Archiv
und Admin waren kleiner, der Morph sprang); die Fußkarte des Dashboards ist
jetzt Baustein `.farewell` in theme.css und steht so auch im Archiv (statt der
eigenen Karte mit Schimmer; Etikett „Nach oben“ auf Creme dunkel, ohne
Hex-Wert); Blatt von unten nur noch als `.sheet` aus theme.css (Rangliste im
Dashboard, Protokoll-Blatt im Admin; gemeinsame Höhe, Kante und Abgang). In
der Demo-Instanz am Handy und Rechner geprüft.
Seit 2026-10-29 (D-123): **Server-Status im Admin** — verbundene Geräte
nach TV/Handys/Admin, Adresse im WLAN mit „Als QR“, letzte automatische
Sicherung, Laufzeit; alle 10 s neu. In der Demo-Instanz geprüft (Zählung je
Art, QR übernehmen, Sicherung erscheint nach dem ersten Getränk, Desktop und
Handy ohne Überlauf).
Seit 2026-10-29 (D-121, D-122): **Automatische Sicherung und TV-Neuladen**
— das erste Getränk eines Abends legt je Bereich eine Sicherung nach
`data/backups/` (drei rollierend, gitignored); der TV lädt nach einem Update
selbst neu, wenn sich `public/` geändert hat. In der Demo-Instanz geprüft:
eine Sicherung beim ersten Getränk, keine beim zweiten, nach vier älteren
bleiben drei; Neustart ohne Änderung lässt den TV stehen, mit geänderter
Datei lädt er neu.
Seit 2026-10-29 (D-120): **Tipps ohne WLAN puffern** — das Dashboard
zählt bei Verbindungsabriss sofort weiter und reicht die Tipps nach dem
Wiederverbinden (auch nach Neuladen) zur Tippzeit nach; der Server erkennt
doppelte Tipps an ihrer Kennung (Tabelle `taps`). In der Demo-Instanz
geprüft: online +1, offline drei Tipps mit sofortiger Anzeige, Nachreichen
nach dem Wiederverbinden, Neuladen mit wartenden Tipps, doppelter Tipp zählt
einmal, ungültige Kennung abgelehnt.

Seit 2026-10-29: **Strich unter „Zugang“** — beim Admin-Login lag der
Kringel auf den Buchstaben, jetzt sitzt er wie auf den übrigen Seiten darunter.
Seit 2026-10-27 (D-119): **SV-Logo auf dem Youngstars-TV** — der TV zeigt
in beiden Bereichen links das Logo vor der Wortmarke; auf den übrigen
Youngstars-Seiten bleibt es weg.
Seit 2026-10-27 (D-118): **Weniger Kringel** — höchstens einer pro Seite im
Kopf, dazu nur noch die mit Bedeutung (neue Nr. 1, Sprung zu einem Abend,
Pfeile, Menü-Strich, Unterschrift). Weg sind die Kringel unter „Zentrale“
(Admin), dem TV-Titel, „nächsten“ (Archiv-Fuß), „Abende“ (Archiv leer) und
„live“/„Profil“ (Onboarding). In der Demo-Instanz geprüft.
Seit 2026-10-24 (D-117): **DECISIONS.md neu geschrieben** — nach Themen
geordnet, beschreibt nur noch, was heute gilt (je Regel die D-Nummern in
Klammern, unten ein Verlauf je Nummer); alle Einträge D-001–D-116 stehen im
alten Wortlaut in `docs/DECISIONS-ARCHIV.md`. Regel 2 in CLAUDE.md
entsprechend geändert.
Seit 2026-10-24 (D-116): **Doku aufgeräumt** — 8 vollständig abgelöste
Entscheidungen wortgleich nach `docs/DECISIONS-ARCHIV.md`, der Verlauf bis
2026-10-16 samt Meilensteinen M0–M8 und Verifikationen wortgleich nach
`docs/PROGRESS-ARCHIV.md`; hier stehen nur noch Stand, Offenes und der
jüngste Verlauf.
Seit 2026-10-24 (D-115): Rekordkurs-Pille auf dem TV wieder mit dem alten,
kurzen Text (der Satz aus D-113 war zu lang).
Seit 2026-10-24 (D-114): Im Admin wieder „Danger Zone" und „Backup" (die
Umbenennung aus D-113 war nicht gewünscht).
Seit 2026-10-24 (D-113): **Feinschliff nach Gesamtdurchsicht** — Story-Bild
mit der Wortmarke des Bereichs, Profil-Stapel „Gesamt / nach …“, Mischen-
Gesamtzahl lesbar, Archiv ohne Laufband und mit Hall of Fame als Bestenliste
der Abendsiege, Anmeldung und Archiv-Fuß ohne Doppeltes, TV-Liste
rückt zusammen statt wegen einer Zeile zu rotieren,
tote CSS-Regeln raus. In der
Demo-Instanz geprüft (beide Bereiche, Handy, Desktop, TV 1600 × 900 und
1280 × 720 mit vielen Teilnehmern, Story-Bild Youngstars).
Seit 2026-10-24 (D-112): **Meilenstein-Bild öfter** — die Hausmarke fällt
jetzt bei jedem 50. Getränk im Bereich statt bei jedem 500.; persönliche
Marken unverändert.
Seit 2026-10-24 (D-111): **Höhenlinien am PC wie am Handy** — das Leuchten
folgt nicht mehr der Maus, sondern ein unsichtbarer Finger wischt ab und zu
in einem Bogen darüber, ein Klick leuchtet auf; Verwirbelung und Verbiegen
der Linien halbiert; CSS-Lichtkreis ohne WebGL2 entfernt. Am Desktop in
der Demo-Instanz geprüft (Wischer, Klick, keine Konsolenfehler).
