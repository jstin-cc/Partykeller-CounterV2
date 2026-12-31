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
    Pfeilen zum Blättern (gesperrt, solange Quiz, Time Stop oder eine Uhr laufen;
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
    Wertung, Einheit, beim Quiz dem Fragensatz und bei Ergebnis-Spielen der
    Uhr (beim Timer mit den Minuten);
    „Alle Wertungen löschen“ (Teams und Plan bleiben) und „Ganzen Cup
    löschen“ (D-159): nach dem ersten Tipp dreimal bestätigen, dann sind
    Teams, Zuteilung, Spielplan und Wertungen wie beim ersten Einschalten.
    Eigene Fragen und Orte, Gäste und Getränke bleiben. Vorher entsteht
    `backups/<bereich>-vor-cup-reset-<zeit>.json` neben der Datenbank,
    einspielbar im Admin (setzt dann auch die Getränke auf diesen Stand).
    Derselbe Knopf steht auf „Spiele einrichten“.
- **Spiele einrichten** (`/<bereich>/spiele`, D-153): eigene Orte für den Geo
  Guesser und eigene Quizfragen direkt im Browser, siehe unten. Erreichbar
  aus dem Admin (auch bei ausgeschaltetem Cup) und aus dem Plan, nur mit
  Admin-Passwort. Beim Öffnen ist alles verdeckt; wer mitspielt, tippt nicht
  auf „Lösungen anzeigen“.

## Spiele einrichten

- **Spoilerschutz (D-165):** Beim Öffnen zeigt die Seite nur Spielarten,
  Reihenfolge, Anzahlen und was noch fehlt. Zum Bearbeiten „Lösungen
  anzeigen“ antippen und bestätigen, danach „Wieder verdecken“; neu laden
  verdeckt ebenfalls. „Mitnehmen“ geht auch verdeckt, die Datei selbst enthält
  aber alles im Klartext.
- **Schalter „Spoilerschutz“ im Admin (D-166):** ohne Wahl an, gilt für alle
  Geräte des Bereichs. An: Auch die Spielleitung zeigt von kommenden Spielen nur
  die Art, der Name erscheint mit der Ansage. Im Plan lassen sie sich dann nur
  verschieben, die Pfeile neben dem Spiel sind vor Verdecktem gesperrt. Aus:
  alles offen, diese Seite öffnet direkt mit Lösungen. Der Fernseher zeigt die
  Namen immer, in der Ansicht „Teams“ alle auf einmal.
- Jede Änderung speichert sich selbst; oben rechts steht „Gespeichert“ oder
  „Nicht gespeichert“ (dann versucht es die Seite weiter). Gilt für
  Partykeller und Youngstars gemeinsam.
- **Geo Guesser:** „Bilder hinzufügen“ nimmt mehrere Fotos auf einmal, der
  Browser verkleinert sie auf TV-Größe. Den Ort auf der Weltkarte antippen
  (ziehen, mit zwei Fingern, Mausrad oder +/− zoomen) oder die Zahlen aus
  Google Maps bei „Lage“ einfügen. Dazu Name und, wenn gewünscht, Land.
- **Quiz:** Frage, vier Antworten, die richtige über ihren Buchstaben
  markieren. Mehrere Fragensätze sind möglich, welcher gespielt wird, steht im
  Plan. Steht dort noch der Probe-Satz, übernimmt der erste eigene Satz mit
  einer fertigen Frage von selbst.
- Was noch fehlt, steht rot am Eintrag. Unvollständiges bleibt gespeichert,
  wird aber nicht gespielt.
- HEIC-Fotos vom iPhone am besten direkt am iPhone hochladen (Safari kann sie
  lesen); andere Browser melden, wenn sie ein Format nicht öffnen können.

### Mitnehmen auf einen anderen PC (D-161)

Reiter „Mitnehmen“ auf derselben Seite:

1. Am ersten PC alles vorbereiten, dann „Alles herunterladen“. Es entsteht
   `silvester-cup-<bereich>-<tag>.json`; die Seite zeigt, was drin ist und was
   noch unvollständig ist.
2. Datei auf den anderen PC bringen (USB-Stick, Cloud). Sie enthält die
   Lösungen.
3. Dort dieselbe Seite öffnen, „Datei hochladen“, „Jetzt einspielen“, danach
   in der Spielleitung „Cup aktiv“ einschalten.

Drin sind Fragen, Orte samt Bildern, Spielplan mit Uhren und Sets, Punkte,
Teams und die zugeteilten Leute (mit PIN als Hash). Nicht drin sind Wertungen,
Getränke und Leute ohne Team. Das Einspielen ersetzt Teams, Spielplan und
Wertungen des Bereichs sowie Fragen und Orte; Leeres in der Datei lässt
Vorhandenes stehen. Konten am Ziel bleiben samt Getränken, gleicher Name gilt
als dieselbe Person. Vorher entstehen in `backups/`
`<bereich>-vor-cup-import-…json` (Admin, „Backup einspielen“) und
`<bereich>-mitnehmen-vor-import-…json` (an derselben Stelle hochladen). Beide
PCs brauchen eine Version mit diesem Reiter.

Eine **reine Fragendatei** (D-162: gleiches Format, `quiz.add: true`, sonst
leer) lädt man an derselben Stelle hoch. Ihre Sätze kommen zu den eigenen
dazu, nur ein Satz mit gleicher `id` wird ersetzt; alles andere bleibt. Steht
das Quiz noch auf der Probe, spielt es danach den neuen Satz.

## Teams

Die Gäste bleiben mit ihren normalen Konten angemeldet, die Spielleitung
teilt sie Teams zu. Im Dashboard erscheint dann unter den Getränken die Karte
„Dein Team“ mit Platz, Punkten und Rückstand. Teamfarben sind die Tokens `--t1` …
`--t6` in `theme.css`, jedes Team hat ein Strich-Zeichen.

## Spielplan (D-151)

1. Quiz · 2. Geo Guesser · 3. Lieder raten / Baseline · 4. Turmbau ·
5. Bierdeckel im Fass · 6. Bier erraten · 7. Zeit Stoppen · 8. Blind Bauen

**Bonus: Brezel rausbrechen** ist der Tiebreaker. Er erscheint auf TV,
Handy und im Reiter „Spiel“ erst, wenn alle acht Spiele gewertet sind und
mehrere Teams auf Platz 1 stehen; vorher steht er nur im Reiter „Plan“ am
Ende. Nur die Teams im Gleichstand spielen mit. Er gibt keine Cup-Punkte,
sondern entscheidet allein die Reihenfolge dieser Teams. Gleichstand weiter
hinten löst ihn nicht aus.

**Nachfrage ohne Gleichstand (D-163):** Ist nach dem letzten Spiel vorne kein
Gleichstand, fragt nur die Spielleitung „Brezel rausbrechen noch nötig?“; TV
und Handys zeigen davon nichts. „Nicht nötig“ blendet die Frage aus,
„Trotzdem spielen“ sagt das Spiel an, dann spielen alle Teams. Der Sieger
bleibt, entschieden werden nur gleiche Plätze dahinter. „Doch nicht spielen“
führt zurück zum Stand, „Doch spielen“ steht nach einem Nein im Plan. Wird ein
Spiel neu gewertet, kommt die Frage noch einmal.

**Reihenfolge:** auf „Spiele einrichten“ im Reiter „Ablauf“ mit den Pfeilen,
sobald die Lösungen angezeigt sind
(auch bei ausgeschaltetem Cup) oder im Plan mit „Hoch“ und „Runter“. Sie gilt
je Bereich und kommt beim Mitnehmen mit.

## Spielarten

| Art | Spiele (Startplan) | Wertung |
| --- | --- | --- |
| Ergebnis | Turmbau, Bier erraten, Blind Bauen, Bonus: Brezel rausbrechen | Platzierung antippen oder Messwert je Team eintragen (höher bzw. weniger gewinnt) |
| Quiz | Quiz | Punkte aus den Fragen, höher gewinnt |
| Geo Guesser | Geo Guesser | Plätze je Ort antippen, daraus Punkte, höher gewinnt |
| Musik | Lieder raten / Baseline | Punkte je Team mit + und −, höher gewinnt |
| Time Stop | Zeit Stoppen | mittlere Abweichung von der Zielzeit, weniger gewinnt |
| Schätzen | Bierdeckel im Fass | Abstand zur richtigen Zahl, weniger gewinnt |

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
- **Fragensätze:** eingebaut ist nur der Probe-Satz. Eigene schreibt man auf
  der Seite „Spiele einrichten“ oder von Hand in die Datei; sie liegen in
  `data/cup-quiz.json` (gitignored, nie ins Repo) und erscheinen in der
  Satzauswahl des Plans. Format:
  `{ "sets": [ { "name": "…", "questions": [ { "q": "…", "a": ["…","…","…","…"], "ok": 0 } ] } ] }`
  (Frage bis 200, Antworten bis 60 Zeichen, `ok` 0–3). Die Datei wird bei
  jedem Zugriff neu gelesen, ein laufendes Quiz behält seinen Satz. Der Plan
  zeigt, wie viele Fragen unvollständig sind und ob die Datei kaputt ist. Fehlt
  der gewählte Satz, startet das Quiz nicht; Probefragen brauchen einen
  zweiten Tipp auf den Startknopf. Frage und Antworten gehen erst beim Stellen an
  die Geräte, die Lösung erst bei der Auflösung.
- **Auflösung:** richtige Antwort grün mit Haken, von Teams getippte falsche
  rot mit Kreuz, der Rest blass. Auf dem TV zeigt die Team-Leiste je Team
  Haken und Punkte, Kreuz oder Strich (keine Antwort); am Handy steht unten
  ein großes Banner „Richtig +Punkte“, „Falsch“ oder „Keine Antwort“.

### Geo Guesser

- **Ablauf je Ort**, jeder Schritt ein Tipp auf den Knopf unten in der
  Spielleitung: Bild des Orts auf dem TV → „Karte zeigen“: Weltkarte, jeder
  klebt einen **echten Sticker** auf den Bildschirm → „Auflösen“: Punkt mit
  weißer Linie, ihr unteres Ende ist genau der Ort, oben Name und Land → Sticker ab, „Nächster Ort“.
- Die Karte auf dem TV zeigt absichtlich keine Ländergrenzen; nur beim
  Einrichten der Orte sind sie zu sehen.
- Die Karte steht zwischen Kleben und Auflösung pixelgenau still. Am Browser
  des TVs deshalb zwischendurch weder Zoom noch Fenstergröße ändern.
- „Bild nochmal zeigen“ bzw. „Zurück“ geht einen Schritt zurück. Ein
  Neustart des Servers macht an derselben Stelle weiter.
- **Wertung (D-155):** Wer am nächsten dran ist, entscheidet ihr am Bildschirm.
  Nach jeder Auflösung tippt die Spielleitung bei 1., 2., 3. … das Zeichen des
  Teams an, wie bei der Zuteilung im Reiter „Teams“. **Erst wenn jedes Team
  steht, geht es weiter.** Ein schon vergebener Platz wird getauscht, nochmal
  tippen nimmt das Team raus. Der letzte Platz gibt 1 Punkt, jeder davor einen
  mehr; nach dem letzten Ort (oder nach „Hier aufhören“) wird die Summe gewertet.
  Teams ohne zugeteilte Leute zählen nicht mit.
- **Die Spielleitung spielt mit:** Sie sieht Name und Land erst bei der
  Auflösung.
- **Eigene Orte:** am einfachsten auf der Seite „Spiele einrichten“. Von Hand
  geht es auch: Ordner `data/cup-geo/` anlegen (gitignored, nie ins Repo),
  Bilder hineinlegen und daneben `orte.json`:

  ```json
  { "places": [
    { "img": "1.jpg", "name": "Machu Picchu", "country": "Peru", "pos": "-13.1631, -72.5450" },
    { "img": "2.jpg", "name": "Uluru", "country": "Australien", "pos": "-25.3444, 131.0369" }
  ] }
  ```

  `pos` ist Breite, Länge, wie Google Maps sie kopiert (Rechtsklick auf den
  Ort, dann auf die Zahlen). Name bis 40, Land bis 30 Zeichen (`country` darf
  fehlen). Bilder als JPG, PNG, WebP, AVIF oder GIF; **HEIC vom iPhone vorher
  umwandeln**. Gespielt wird in der Reihenfolge der Datei. Sie wird bei jedem
  Zugriff neu gelesen; von Hand während des Spiels nicht umsortieren (über
  „Spiele einrichten“ geht das, das laufende Bild bleibt). Orte in der
  Antarktis liegen nicht auf der Karte.
- Der Plan zeigt, wie viele Orte da sind und wie viele unvollständig (Bild
  fehlt, `pos` unlesbar …). Ohne eigene Orte gibt es drei gezeichnete
  Probebilder, sie brauchen einen zweiten Tipp auf den Startknopf. Ist die
  Datei kaputt, lässt sich das Spiel nur noch werten.

### Musik: Lieder raten (D-156)

- Der TV zeigt einen laufenden Equalizer und darunter groß die Punkte jedes
  Teams; das führende Team ist hervorgehoben. Die Musik selbst spielt ihr wie
  gewohnt über die Anlage.
- Die Spielleitung gibt Punkte mit **+** und nimmt sie mit **−** zurück, der
  TV zieht sofort nach. „Wertung speichern“ übernimmt den Stand.
- Der Stand steht in der Datenbank und übersteht einen Neustart.

### Schätzen: Bierdeckel im Fass (D-164)

- **Vorher:** auf „Spiele einrichten“ im Reiter „Ablauf“ beim Spiel die
  **richtige Zahl** eintragen. Sie steht nur in der Datenbank (und in
  Sicherung und „Mitnehmen“), nie im Repo, und geht erst bei der Auflösung an
  die Geräte. Fehlt sie, zeigt die Spielleitung ein Feld dafür; ohne sie lässt
  sich nicht auflösen.
- **„Spiel starten“** startet auch den Timer, 10 Minuten (im Plan änderbar).
  Auf allen Handys der Teams öffnet sich die Eingabe. „Zurück zum Zähler“ macht
  die Getränke frei, die Team-Karte führt wieder hin.
- **Ein Tipp je Team**, jede Person im Team kann ihn abgeben und ändern, bis die
  Zeit um ist oder aufgelöst wird. Den eigenen Tipp sieht nur das Team. TV und
  Spielleitung zeigen nur, wer schon getippt hat. Streikt ein Handy, trägt
  die Spielleitung den Tipp ein, auch nach der Zeit.
- **Auflösung**, je Schritt ein Tipp auf den Knopf unten: erst die richtige
  Zahl, dann das Team, das am weitesten daneben liegt, dann immer das nächstbessere, Platz 1
  zuletzt. Gleich weit daneben kommt zusammen und teilt sich den Platz. „Wertung
  speichern“ schließt ab; ein Team ohne Tipp bekommt keine Punkte.
- „Von vorn“ löscht Zeit und Tipps, die richtige Zahl bleibt. Ein Neustart des
  Servers ändert nichts.
- Das Spiel ersetzt das frühere Rennspiel: in bestehenden Plänen, Sicherungen und
  Mitnehmen-Dateien einmalig von selbst. Ein schon gewertetes Rennen bleibt,
  bis seine Wertung verworfen wird.

### Uhren für Spiele auf Zeit (D-154)

Ergebnis-Spiele können eine Uhr haben. Sie steht groß auf dem TV, bedient
wird sie in der Spielleitung; Uhr und Minuten stellt man im Plan ein.

| Uhr | Startplan | So geht es |
| --- | --- | --- |
| Timer | Turmbau, 15 Minuten | Start, Pause, Weiter, Zurücksetzen; bei 0:00 „Zeit um“. Die Höhen trägt man wie bisher ein. |
| Stoppuhr je Person | keines, für eigene Rennen | Erst antippen, wer spielt (oben steht ein Vorschlag), dann Start und Stopp: Die Zeit gehört der Person und ihrem Team. |
| Stoppuhr je Team | Blind Bauen | Ein Start für alle, dann hat jedes Team seinen eigenen Stopp-Knopf. Das × daneben nimmt einen Stopp zurück, die Zeit lief dabei weiter. |
| Stoppuhr | Brezel rausbrechen | Start, Pause, Weiter, Zurücksetzen; die Plätze tippt man selbst an. |

**Zwei Sets beim Bauen (D-160):** Je drei Teams bauen dasselbe Set. Vor dem
Start tippt man an, wer Set 1 und wer Set 2 baut (vorgeschlagen: die erste
Hälfte Set 1), dann läuft je Set eine eigene Uhr. Unten kommt erst „Weiter:
Set 2“, danach „Wertung speichern“. Jedes Set hat seinen eigenen 1. bis
3. Platz mit 5, 3 und 1 Punkten statt der normalen Cup-Punkte. Im Plan lässt
sich das beim Spiel umstellen („Alle bauen dasselbe“ / „Zwei Sets“, Punkte).
Hat ein Set mehr Teams als Punktwerte, gilt der letzte Wert für alle weiteren.
Mit weniger als vier Teams bauen alle dasselbe.

- **Gestoppte Zeiten füllen die Wertung aus**, weniger gewinnt. Sie lassen sich
  überschreiben („1:23,45“ oder Sekunden).
- **Rennen, Zeit eines Teams:** Alle Fahrten des Teams werden zusammengezählt,
  bei zwei Fahrten also beide Zeiten. Dafür muss jedes Team gleich oft fahren;
  sonst warnt die Spielleitung und fragt beim Werten nach. „Abbrechen“ verwirft
  die laufende Fahrt, × löscht eine gespeicherte (nötig, wenn jemand eine Fahrt
  wiederholt).
- **Rennen auf dem TV:** links groß die Bestenliste mit allen Fahrten, rechts
  die Uhr und darunter „Zu schlagen“ mit der schnellsten Zeit.
- Teams ohne zugeteilte Leute haben bei „je Team“ keinen Stopp-Knopf.
- Ein Neustart des Servers oder neu geladene Seiten halten keine Uhr an.
- Ein Wechsel zu einem anderen Spiel hält die Uhr an.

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
Spiel) · Spiel (Quiz, Geo Guesser, Time Stop; Ergebnis-Spiele zeigen „Spiel läuft“ mit
Titel, Zeichnung und den Teams samt Spielern, nach dem Werten das Ergebnis)
· Zwischenstand mit Zuwachs und Platzwechseln, nach dem letzten Spiel
„Endstand“ · Sieger mit Lorbeer und Feuerwerk (bei Gleichstand alle Ersten). Die Zeichnung ergibt sich
aus dem Spielnamen (Quiz, Orte/Geo, Turm, Musik/Lieder, Auto/Rennen, Time Stop/Zeit,
Geschicklichkeit, Blind, Brezel, Fass/Bierdeckel, Bier), sonst aus der Art (Ergebnis-Spiele: Pokal),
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
  `cup_results`, `cup_quiz`, `cup_attempts`, `cup_entries` je Bereich), Quiz-Sätze in
  `server/cup-quiz.js`, Uhren in `server/cup-clock.js`, Orte in
  `server/cup-geo.js`; das Bild kommt über
  `GET /<bereich>/api/cup-geo/<nr>`, nur für den Ort, der gerade dran ist.
- „Spiele einrichten“: `server/cup-config.js` (liest und schreibt dieselben
  Dateien), `GET/PUT /<bereich>/api/cup-config…` und Bild-Upload nur mit
  Admin-Token.
- Ein öffentlicher WS-Stand `{ type: 'cup', … }` für alle Geräte. Der Tipp beim
  Schätzen läuft deshalb über `GET/POST /<bereich>/api/cup-guess` mit dem Token
  des Kontos.
- Frontend: `public/cup.html` (Spielleitung), `public/spiele.html` mit
  `public/js/cup-map-picker.js` (Ort antippen), beide mit
  `public/js/cup-admin.js` und `public/css/cup-admin.css`; `public/js/cup-tv.js`,
  `public/js/cup-geo.js` (Bild und Karte), `public/js/cup-world.js`
  (Projektion), `public/js/cup-phone.js`, `public/js/cup-ui.js`, `public/js/cup-art.js`,
  `public/css/cup.css`.
- Der Cup steht in der Vollsicherung und in der automatischen Sicherung
  (D-145), Quizfragen und Geo-Guesser-Bilder nicht: dafür
  `data/cup-quiz.json` und `data/cup-geo/` kopieren.
