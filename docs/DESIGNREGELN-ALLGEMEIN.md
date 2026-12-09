# Designregeln und Erkenntnisse – projektübergreifend

Regeln für Weboberflächen (Handy, Desktop, großer Bildschirm), die sich in
der Praxis bewährt haben. Jede Regel lässt sich messen. Projektspezifische
Werte stehen nicht hier, sondern in der Designdatei des jeweiligen Projekts.

## 1. Grundhaltung

- **Messen statt schätzen.** Jede Regel bekommt ein kleines Prüfskript
  (Browser-Konsole oder Node), das alle Stellen aufzählt, die sie verletzen.
  Augenmaß übersieht systematisch dieselben Fehler.
- **Tokens statt Zahlen.** Farben, Schriftgrößen, Abstände, Radien,
  Laufweiten und Strichstärken stehen als Custom Properties an einer Stelle.
  Eine freie Zahl in einer Seite ist ein Hinweis auf eine fehlende Regel
  oder eine ungewollte Abweichung.
- **Ausnahmen begründen.** Wo eine Regel bewusst gebrochen wird, steht ein
  kurzer Kommentar mit Grund daneben. Sonst „repariert“ sie die nächste
  Prüfung wieder.
- **Erst prüfen, dann ändern, dann wieder prüfen.** Eine Regel-Korrektur
  (z. B. weitere Laufweite) kann an anderer Stelle Platzprobleme auslösen.
- **Keine Fülltexte.** Erklärende Untertitel, Taglines und „Hier kannst
  du …“-Hinweise wirken generiert. Es bleiben Überschriften, Labels, Zahlen,
  Fehlermeldungen, Leer-Zustände und Warnungen.

## 2. Typografie

### Schriftskala

- Feste Größen nur aus einer Skala, z. B. 11 · 12 · 13 · 15 · 17 · 19 · 21 ·
  24 · 28 · 32 · 40 · 48 · 64 · 80 px.
- **Untergrenze 11 px** auf dem Handy, auch für Eyebrows, Chips und
  Achsenbeschriftungen.
- Eingabefelder auf iOS mindestens 16 px, sonst zoomt Safari beim Fokus.
- Erlaubte Ausnahmen: an eine Form gebundene Ziffern (Avatar-Initialen,
  Deko), fließende `clamp()`-Titel, SVG-Text (skaliert mit).

### Großer Bildschirm (TV, Beamer)

- Der Betrachter sitzt etwa dreimal so weit weg. Auf einer 1080-px-Bühne
  sollte Text **mindestens 22 px** groß sein, das entspricht 11 px am Handy.
- Für Laufweite und Stärke zählt die „gefühlte“ Größe: 22 px am TV verhält
  sich wie 11 px am Handy.
- Wird Text dadurch zu breit für ein festes Etikett, besser Inhalt
  reduzieren (nur Zahlen, Farbe als Bedeutung) als die Schrift verkleinern.

### Laufweite (letter-spacing)

Laufweite hängt von Größe, Stärke und Schreibweise ab. Als Kurve:

| Einsatz | Laufweite |
|---|---|
| Versalien ≤ 12 px, Stärke ≤ 650 | +0,06 em |
| Versalien ≤ 12 px, Stärke ≥ 700 | +0,04 em |
| Knopftext 13–15 px | +0,02 em |
| Fließtext | 0 |
| Überschriften | −0,02 em |
| Display-Titel | −0,03 em |
| Große Zahlen | −0,05 em |
| Serif-Akzente | −0,01 em |

- Kleine Versalien brauchen Luft, große Schrift braucht Enge.
- Fette Versalien brauchen weniger Luft als normale (die Stämme füllen schon).
- **Feste Breiten eine Stufe enger:** Etiketten mit fester Breite, Text neben
  einem Namen oder in einer schmalen Spalte bekommen die nächstengere Stufe.
  Sonst schneiden lange Inhalte ab.
- Als Tokens anlegen (`--track-caps`, `--track-caps-bold`, `--track-btn`, …)
  und jede freie `letter-spacing`-Zahl durch ein Token ersetzen.

### Ziffern

- Proportionale Ziffern wirken ruhiger. `tabular-nums` bringt bei manchen
  Schriften eine durchgestrichene Null und einen „1“ mit Fuß, das wirkt wie
  Code.
- Spalten dann über feste Breiten und rechtsbündig ausrichten; tickende
  Zähler bekommen eine Mindestbreite, damit nichts springt.

### Optische Mitte

- Text in Kreisen und Quadraten (Avatare, Badges) sitzt mit normaler
  Zentrierung zu tief, weil die Zeilenbox Ober- und Unterlängen mitzählt.
- Lösung: `text-box: trim-both cap alphabetic` auf das Textelement (die
  Box endet dann an Versalhöhe und Grundlinie), in `@supports` kapseln.
  Achtung: Auf einem Grid-Container wirkt es nicht, das Textelement selbst
  muss ein Block sein (`display: block; align-content: center`).
- Browser ohne Unterstützung behalten die alte Zentrierung.

## 3. Formen

### Verschachtelte Ecken

- **Innen = außen − Rand − Abstand.** Eine Karte mit 14 px Radius, 1 px Rand
  und 8 px Innenabstand braucht innen 5 px.
- Gilt nur, solange der Innenabstand kleiner als der äußere Radius ist. Bei
  großem Abstand wirken die Ecken unabhängig, dort normale Radien.
- Praktisch als abgeleitetes Token: `--radius-in: calc(var(--radius) - 5px)`
  im Elternelement, Kinder nutzen `var(--radius-in, var(--radius-sm))`.

### Strichstärke von Symbolen

- **Eine Icon-Linie ist so dick wie der Buchstabenstamm der Schrift
  daneben.** Stammdicke je Schriftstärke einmal messen (z. B. 500 → 0,1 em,
  700 → 0,145 em, 900 → 0,19 em) und als Token (`--stem`) in em hinterlegen.
- SVG-Linien mit `vector-effect: non-scaling-stroke`, damit die Stärke beim
  Skalieren nicht mitwächst.
- Formen für kräftige Linien zeichnen: wenige Details, genug Luft zwischen
  den Strichen. Ein feines Icon wird nicht besser, nur weil man die Linie
  verdickt.
- Masken und Bilder, die kein Token annehmen, bekommen feste Stufen je Größe.
- Ringe, Rahmen und Konturen sind keine Icons und bleiben fein.

### Abstände

- 4-px-Raster (4, 8, 12, 16, 20, 24, 32, 40, 48 …); 2 und 6 px nur für
  Feinheiten, 1 px für optische Korrekturen.

## 4. Bedienung

### Trefferflächen

- **Mindestens 44 × 44 px** für alles, was man antippt.
- Klein aussehende Elemente behalten ihre Größe und bekommen auf Touch-Geräten
  eine unsichtbare Fläche:

  ```css
  @media (pointer: coarse) {
    .klein { position: relative; }
    .klein::after {
      content: ''; position: absolute;
      inset: min(0px, calc(50% - 22px));
    }
  }
  ```

- **Abstand Mitte zu Mitte ≥ 44 px.** Liegen kleine Knöpfe dicht
  beieinander, überlappen die erweiterten Flächen und der spätere Nachbar
  „klaut“ den Tipp. Dann den Abstand vergrößern (z. B. 34 px Knopf + 12 px
  Lücke), nicht nur die Fläche.
- **`inset` zählt ab der Innenkante (Padding-Box).** Ein Element mit 2 px
  Rand braucht 2 px mehr negativen `inset`, sonst fehlen 4 px.
- Flex-Kinder mit fester Größe `flex: none` geben, sonst schrumpfen sie
  bei Platzmangel unter die Zielgröße.
- **Zerstörende Knöpfe** (Löschen) mit mindestens 8 px Luft zum Nachbarn,
  besser getrennt platziert.
- Ein `<label>` um einen Schalter ist selbst Trefferfläche: der Zeile eine
  Mindesthöhe von 44 px geben, dann darf der Schalter optisch kleiner sein.
- Eingabefelder auf dem Handy mindestens 44 px hoch, Schieberegler mit 44 px
  hoher Spur.

### Hover

- Hover-Effekte nur in `@media (hover: hover) and (pointer: fine)`. Sonst
  bleiben auf dem Handy Zustände nach dem Tippen hängen.

### Bewegung

- Jede Animation hat einen Pfad für `prefers-reduced-motion: reduce`: Ziel-
  zustand sofort, keine Endlosschleifen, keine Parallaxe.
- Einblend-Animationen verfälschen Messungen. Vor dem Prüfen alle laufenden
  Animationen abschließen (`document.getAnimations().forEach(a => a.finish())`)
  und `scrollTo({ behavior: 'instant' })` verwenden.

## 5. Farbe und Kontrast

- **Text 4,5:1**, große Schrift (≥ 24 px oder ≥ 19 px fett) 3:1.
- **Grafik und Bedienelemente 3:1:** Rahmen von Eingabefeldern, Umriss-Knöpfe,
  Fokusringe, Diagrammlinien.
- **Flächen- und Schriftfarbe trennen.** Eine Farbe, die als Balken oder Punkt
  gut funktioniert, ist als Schrift oft zu dunkel. Dafür ein eigenes
  Schrift-Token anlegen (`--x` für Flächen, `--x-text` für Schrift) und die
  Flächenfarbe behalten.
- Die leiseste Schriftfarbe gegen **jeden** Hintergrund prüfen, auf dem sie
  vorkommt, auch auf erhabenen Chips und Karten. Dort reicht sie oft nicht.
- Kontrast mit einem Skript über alle Text-Elemente berechnen (berechnete
  Farbe gegen den ersten deckenden Hintergrund der Vorfahren).

## 6. Layout auf kleinen Bildschirmen

- Prüfbreiten: **375 px** (Standard-Handy) und **320 px** (kleinstes
  verbreitetes Gerät), jeweils mit Touch-Emulation (`pointer: coarse`).
- Kopfzeilen mit Titel und Schalter nebeneinander: `flex-wrap: wrap` mit
  Zeilenabstand, sonst ragt der Schalter auf schmalen Geräten über den Rand.
  Ein `overflow-x: clip` weiter oben versteckt das, statt es zu verhindern.
- Zwei Zeilen nebeneinander, die unter einer Breite nicht mehr passen, lieber
  untereinander stapeln als mit Auslassungspunkten kürzen.
- Auslassungspunkte nur für Inhalte, deren Länge man nicht kennt (Namen),
  nicht für feste Beschriftungen.
- Festen Beschriftungen in schmalen Spalten das Umbrechen erlauben.

## 7. Prüfskript (Muster)

Ein Skript im Browser, das pro Seite und Scrollposition meldet:

- **Überlauf:** `document.documentElement.scrollWidth > innerWidth`.
- **Abgeschnittener Text:** Elemente mit Text, `overflow: hidden` oder
  `text-overflow: ellipsis` und `scrollWidth > clientWidth`.
- **Text, der aus festen Etiketten ragt:** `Range.getBoundingClientRect()`
  des Inhalts gegen die Box des Etiketts.
- **Zu kleine Schrift:** berechnete `font-size` unter der Untergrenze.
- **Trefferflächen:** für jedes interaktive Element per
  `document.elementFromPoint` 21 px über, unter, links und rechts der Mitte
  prüfen, ob das Element selbst getroffen wird. Das findet auch Überlappungen
  durch Nachbarn.

Fehlalarme kommen vor allem von laufenden Animationen, weichem Scrollen,
fixierten Leisten am Rand und Labels, die einen Schalter umschließen.
Verdachtsfälle einzeln nachmessen, bevor man ändert.

## 8. Arbeitsweise

- Regeln als Liste führen, jede mit Messverfahren und Ergebnis
  („8 Stellen 17–51 % zu dünn“).
- Entwürfe für sichtbare Änderungen vorab als Vergleich zeigen
  (vorher/nachher). Mockups dabei nicht nachbauen, sondern echte Seiten
  verwenden: nachgebaute Ausschnitte verrutschen leicht und täuschen.
- Nach der Umsetzung auf allen Seiten, in allen Zuständen (leer, voll, lange
  Namen, Admin-Ansicht) und auf beiden Prüfbreiten nachmessen.
- Entscheidungen mit Grund festhalten, damit spätere Änderungen sie nicht
  versehentlich zurückdrehen.
