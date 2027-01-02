# Gestaltungsrichtlinie der Kadetten-App – «Schnitt»

Stand: 2. Januar 2027. Diese Richtlinie ist die einzige gültige Beschreibung der Gestaltung; sie ersetzt die Fassung vom 7. November 2026 mit ihren Nachträgen und das frühere Brand-Kit. Massgebend im Code: `src/kadetten/css/tokens.css` (Werte) und `src/kadetten/css` (Bausteine). Aufbau und Daten der Seiten: [Spezifikation](kadetten-app.md).

## 1. Die Idee in einem Satz

Die App sieht aus wie das Trikot: Kadettenorange, ein einziger schräger Schnitt und grosse Rückennummern auf ruhigem Grund.

Vier Merkmale tragen sie auf jeder Seite:

| Merkmal | Herkunft | Einsatz |
|---|---|---|
| **Schnitt, 8°** | die schräge «1791»-Platte im Wappen | Kopfband, Bilder, Knöpfe, Chips, Marken, Marker, kursive Ziffern. Es gibt keinen zweiten Winkel |
| **Rückennummer** | die Nummern auf dem Trikot | Zahlen sind Grafik: gross, kursiv, Barlow Condensed |
| **Streifen** | die Diagonalstreifen auf dem Trikot | Band an der Schnittkante, Rand der eigenen Zeile, auslaufend in der Ecke einer Hinweis-Kachel; nie als volle Fläche |
| **Wappen-Anschnitt** | das grosse K im Wappen | als Tonwert im Kopfband jeder Seite |

## 2. Zwei Lautstärken

Der Grundsatz, an dem sich jede Entscheidung misst: **Der Alltag ist ruhig, der Höhepunkt ist laut.**

| | Ruhig (Normalfall) | Laut (Ausnahme) |
|---|---|---|
| Wo | alle Seiten mit Navigation | Spiel-Story, Rückblick und sein Auftakt, leuchtender Platz auf der Startseite, Aufdecken von Sammelkarten |
| Wann | immer | nur bei Titeln, Siegen, Rückblicken und Belohnungen |
| Fläche | Papier oder Graphit, weisse bzw. graue Karten | ganze Fläche in Orange oder Tinte |
| Erlaubt zusätzlich | – | Strahlen, Konfetti, Stempel mit leichter Drehung, Leuchten, ein Ausrufezeichen («Cupsieger!») |
| Bewegung | nur Rückmeldung auf Antippen | einmaliger Auftritt, aus bei «Bewegung reduzieren» |

Eine Niederlage ist nie laut: Sie kommt ohne orange Fläche, Strahlen, Konfetti und Stempel aus. Nie zwei laute Elemente auf einem Bildschirm. Was laut ist, hat ein Ende: Nach dem Ansehen kehrt die Seite in die ruhige Form zurück.

## 3. Farbe

Faustregel: 70 % ruhige Fläche, 20 % Orange, 10 % Tinte. Es gibt **keine zweite Akzentfarbe**.

| Name | Hell | Dunkel | Verwendung |
|---|---|---|---|
| Orange `--c-accent` | `#ff5d00` | `#ff5d00` | aus dem Wappen gemessen: Kopfband, Auswahl, Hauptaktion, Siege, Kadetten-Anteil in Grafiken |
| Tinte `--c-ink` | `#141415` | `#141415` | Schrift auf Orange |
| Orange als Schrift `--c-accent-text` | `#b23c08` | `#ff8a4d` | Links, Überzeilen, hervorgehobene Zahlen |
| Grund `--c-bg` | `#f6f3ee` (Papier) | `#141415` | Seitenhintergrund |
| Karte `--c-card` | `#ffffff` | `#232326` | Karten; hell mit weichem Schatten, dunkel mit feinem Rand |
| Kachel `--c-surface-2` | `#ece8e1` | `#2a2a2d` | ruhige Flächen auf Karten |
| Text / Nebentext | `#141415` / `#525252` | `#ededed` / `#b0b0b6` | |
| Gegenspieler im Feldbild `--c-figure` | `#141415` | `#b0b0b6` | |
| Live `--c-live` | `#dc2626` | `#e5484d` | nur der Live-Punkt |

- Farben nur über Tokens. Verläufe bleiben innerhalb von Orange (Kopfband, Orangeschein auf Hinweis-Kacheln) oder dienen der Lesbarkeit auf Fotos.
- Kontrast: Text mindestens 7:1, Nebentext und Orange als Schrift mindestens 4,5:1 (geprüft in `tests/app-design.test.mjs`).
- Ergebnisse nie nur über Farbe: S, U, N stehen immer als Buchstabe.

## 4. Schrift

**Barlow Condensed 600** für Titel und Zahlen, immer kursiv. **Inter 400, 500, 600** für alles andere. Beide werden mitgeliefert (SIL OFL). Andere Stärken gibt es nicht.

| Rolle | Schrift |
|---|---|
| Titel der Hauptseiten | Barlow 80 |
| Titel der Unterseiten | Barlow 56 |
| Abschnittstitel, mit orangem Marker | Barlow 22 |
| Spielstand, Anpfiff | Barlow 56 bis 96 |
| Kennzahlen, Rang, Punkte, Preise | Barlow 20 bis 40 |
| **Überzeile** (`--over`, `--over-ls`) | Inter 600, 12 px, Grossbuchstaben, Sperrung 0,08 em |
| Zeilentitel, Knöpfe, Text | Inter 15 |
| Angaben, Beschriftungen | Inter 12 bis 13 |

- Die Überzeile ist die einzige Stelle mit Grossbuchstaben. Sie steht über einem Titel oder Wert («Nächster Match», «Winterpause»), nie allein und nie als Satz. Der Zusatz im Kopfband («Saison 2026/27») bleibt normal geschrieben.
- Eine Zahl, die für sich steht, ist kursiv in Barlow. Datumsangaben, Spalten mit Nebenwerten und Zahlen im Satz bleiben in Inter.
- Grössen stehen als `--fs-*` in `tokens.css`.

## 5. Raster und Form

- Seitenrand 16 px, Abstand zwischen Abschnitten 24 px, Innenabstand der Karten 16 px, Zwischenräume in Schritten von 4 px (`--s-*`).
- **Radien** (ganze App): Spieltagskachel 32 (`--r-plate`), Karte 24 (`--r-card`), Glasleiste 22 (`--r-glass`), Knöpfe darin, Sammelkarte und kleine Wahlkarte 15 (`--r-bar`), Kachel, Bild und Eingabefeld 12 (`--r-tile`), Knöpfe, Chips und Reiter 11 (`--r-ctl`), Marken 7 (`--r-tag`), feine Balken 3 (`--r-line`), runde Zähler und «Zurück» (`--r-round`). Knöpfe, Chips und Marken bleiben schräg, nur ihre Ecken sind weich. Fotos im 8°-Schnitt sind oben weich und unten scharf. Vollbild-Story und Rückblick behalten ihre harten Plakatformen.
- **Rund** sind nur «Zurück» und Symbolknöpfe im Kopfband sowie Klubwappen.
- Breite Knöpfe schliessen mit den Karten ab: links und rechts 4 px Luft für die Schräge.
- Antippziele mindestens 44 px.

## 6. Bausteine

| Baustein | Regel |
|---|---|
| **Kopfband** | Auf jeder Seite, mit genau einem Titel. **Hauptseite** (fünf Tabs und News): Zusatz und grosser Titel, kein Zurück. **Unterseite:** «Zurück» mit dem Namen des Ziels, Zusatz, Titel. **Ohne Titel im Band** nur, wo ein Bild oder Spielstand die Hauptrolle hat: Spielerprofil, Artikel, Spielseite |
| **Spieltagskachel** `.plate` | Startseite und Spielseite, genau eine pro Seite: weisse Platte im 8°-Schnitt, die parallel zur Schnittkante ins orange Titelband ragt, Anspielzeit oder Spielstand gross, beide Wappen ragen über die Kante, die zwei Wege liegen als beige Glasleiste `.glassbar` auf dem unteren Rand (`css/platte.css`) |
| **Kachelpaar** `.duo` | Spielseite: zwei Karten nebeneinander mit Beschriftung, grosser Zahl und höchstens drei kurzen Zeilen. Fehlt eine, füllt die andere die Breite |
| **News-Aufmacher** `.news-lead` (Startseite und News) | Bild über die ganze Breite im 8°-Schnitt, Titel und Datum darunter, kein Text auf dem Bild, danach Zeilen |
| **Abschnitt** | Titel mit orangem Marker, rechts höchstens ein Link. Ausnahme Startseite: Die drei festen Plätze tragen ihre Überzeile in der Karte |
| **Karte** | weiss bzw. grau, 24 px Radius, weicher Schatten. Eine Karte, ein Gedanke |
| **Liste** | **In einer Karte**, wenn sie kurz ist oder Werte zeigt (Spiele, Tabelle, Einstellungen, Verein). **Offen auf dem Grund mit Linien**, wenn man sie liest (News, Regeln, Live-Ticker) |
| **Aufklappzeile** | Karte mit Pfeil nach unten, 12 px Luft oben und unten, offen wie geschlossen gleich |
| **Hinweis-Kachel** `.teaser` | Orangeschein, Überzeile, kursive Schlagzeile, Pfeil im schrägen Feld. Führt zu etwas Besonderem, höchstens zwei pro Seite direkt untereinander |
| **Knopf** | schräg, Text gerade. Orange nur für die Hauptaktion, sonst ruhig. Mindestens 48 px. Plus und Minus ebenfalls schräg |
| **Umschalter und Filter** | Umschalter orange. Steht darunter ein Filter, ist dessen Auswahl Tinte bzw. Papier, damit nie zwei orange Auswahlen konkurrieren |
| **Marke** | schräge Form, gerader Text («Sieg», «in 38 Tagen») |
| **Eigene Zeile** | Kadetten und das nächste Spiel: heller Orangeton und Streifenrand links |
| **Kennzahl-Kacheln** | erste Kachel orange, die übrigen Tinte und Papier. Unterzeile nur mit echten Daten |
| **Bild** | untere Kante im Schnitt. Text auf Fotos nur mit dunklem Verlauf |
| **Wappen** | Schild ohne Sterne (`kadetten-wappen.png`) in der App; mit drei Sternen (`kadetten-logo.png`) nur auf hellem Grund in der Geschichte. Nie einfärben oder drehen, ausser als Tonwert im Kopfband |
| **Navigation** | fünf Tabs mit Symbol und Wort, aktiv mit orangem Balken |

### Statistik und Spielerwahl im Detail

| Baustein | Beschreibung |
|---|---|
| Spielerwahl | Vorschläge nach Spieldaten als Zeilen (Porträt im Schnitt, Nummer, Begründung als schräges Etikett, schräger Wählen-Knopf, Streifenrand bei Auswahl); weitere Spieler eingeklappt; fester Bestätigungsknopf mit Namen. Live: Karte «Dein Favorit?» mit schrägen Chips. Details: [Spielerwahl](spielerwahl.md) |
| Statistik der European League | Alle Werte der Matchday-App: Teamvergleich mit Würfen, Fehlwürfen, Wurfquote, Disqualifikationen und technischen Fehlern; Spielerwerte mit Rückennummer, Toptorschützen und Rot (R); Wurfanalyse mit «Wie die Würfe endeten» (Tore, gehalten, Pfosten, daneben, geblockt), Wurfzonen mit Quote, Quote je Halbzeit und den Paraden der Torhüter nach Wurfzone inkl. gehaltener Siebenmeter. Zeilen ohne Werte beider Teams entfallen, nichts wird geschätzt |
| Spielverlauf (Statistik) | Wie in Matchday je Team eine Kurve der erzielten Tore über die Spielzeit (Kadetten orange und kräftig, Gegner neutral und gestrichelt, damit nie nur die Farbe unterscheidet), Halbzeitmarke, Endpunkte. Legende mit Toren und der Tordifferenz als schräges Etikett; darunter die Tordifferenz als Verlauf. Die Kurve läuft nur bis ans Spielende, wenn die Torfolge vollständig ist |
| Teamvergleich als Skala | Kadetten immer links in Orange, Gegner rechts; grosse Zahlen aussen (Zusatz wie Quote klein darunter), schräge Spur mit Füllung für den Anteil der Kadetten und schmalem Strich (2 px) als Marke; bei «weniger ist besser» (Fehlwürfe, Strafen, technische Fehler) wird eine ungünstigere Füllung abgeschwächt |

- **Formkurve** (`formCurve()` in `views/team.js`, `.fc`): Tore bzw. Paraden der letzten QHL-Spiele als weiche Linie, darunter die Spiele als schräge Knöpfe (`data-ui="formGame:<id>"`). Das gewählte Spiel ist orange markiert und steht ausgeschrieben darunter mit Link zum Spielbericht. Spiele ohne Bericht sind nicht wählbar.
- **Story-Fotokarte** (`storyShell`, Option `photo`, Klasse `.rb-ph`): Die erste Karte der Spiel-Story zeigt das Bild des besten Werfers stark verwischt, mit feinem Korn (`assets/korn.svg`) und Tinte darüber; Text steht immer auf dunklem Grund. Die Schlagzeile mischt normal und fett, der Wettbewerb steht als schräge Marke im Satz (`storyHeadlineMixed`).

## 7. Glas und Bewegung

- Milchglas nur über Farbe oder Bild: Aktionsleiste der Spieltagskachel, Navigation, Knöpfe im Kopfband, Legende am Spielort, News-Aufmacher. Nie auf Listen, Tabellen oder Fliesstext, höchstens drei Flächen pro Bildschirm. Ohne Unterstützung und bei «Transparenz reduzieren» gelten deckende Flächen (`css/glass.css`).
- Eine Kurve (`--ease`) für alle Bewegungen, Farbwechsel 150 ms, Druck 0,98. Längere Bewegungen nur in der lauten Form (Abschnitt 2).

## 8. Sprache

- Die App duzt, auch in Datenschutz und Kasse.
- Schweizer Rechtschreibung, kurze Sätze, normale Schreibweise. Knöpfe sagen, was passiert («Rückblick ansehen»).
- Fehlende Werte heissen «–» oder werden erklärt; nichts wird geschätzt oder erfunden.
- «1791» ist die Gründung des Kadettencorps, nicht der Handballmannschaft. Deshalb «Tradition seit 1791» (siehe [Vereinsseite](club-history.md)).
- Solange die App inoffiziell ist, sagt sie das unter «Einstellungen» und «Datenschutz».

## 9. Nicht verwenden

Zweite Akzentfarbe, zweiter Winkel, Knöpfe ohne Schräge, Torschützen im laufenden Spiel, aufrechte Zahlen in Barlow, Emoji, Serifen, Kapseln, Pastellverläufe, hellgraue Schrift unter 4,5:1, laute Elemente im Alltag.

## 10. Prüfen, bevor etwas Neues dazukommt

1. Gibt es dafür schon einen Baustein? Dann diesen verwenden.
2. Ist es Alltag oder Höhepunkt? Danach richtet sich die Lautstärke.
3. Stimmt es hell und dunkel, bei 320 und 390 px?
4. Sind die Tests grün? `tests/designsystem.test.mjs` prüft Farben, Schriftgrössen, Stärken, Radien und Überzeilen, `scripts/browser-test.mjs` die Knopfbreiten und das Kopfband.

Seiten erzeugen keine `style`-Attribute (Content-Security-Policy); berechnete Breiten laufen über `data-style`. Entwürfe liegen im privaten Design-Canvas des Eigentümers.
