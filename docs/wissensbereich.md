# Wissensbereich

Stand: 9. November 2026. Gilt für die Kadetten App unter `/v2/`. Entscheid des Eigentümers: Die Regeln wandern aus «Ich» in einen eigenen Bereich «Wissen», der auch typische Aufstellungen und Positionen zeigt (die Spielzüge wurden am 3.12.2026 entfernt). Das Konzept lag als Boards «Wissen · Konzept» und «Wissen · Skizzen» im Design-Canvas.

## Aufbau

- **Eintritt:** seit 19.11.2026 Block «Wissen» in «Mein Bereich» (Tab «Ich», nach «Spieltag») mit den drei Kapiteln; das Buch-Symbol im Titelband entfällt. Dazu Verweise aus Quiz, Spielerprofil und Spielwerten. Die Seite selbst hat ein schmales Band mit Zurück zu «Mein Bereich».
- **Kapitel (seit 3.12.2026):** Regeln, Aufstellungen, Positionen. Die Spielzüge (animierte Grundmuster mit Zeitleiste) wurden auf Wunsch des Eigentümers entfernt, samt Bewegungs- und Wiedergabe-Code; sie liegen in der Git-Historie.
- **Adressen:** `#/wissen` (Regeln), `#/wissen/aufstellungen` (Übersicht Abwehr), `#/wissen/aufstellungen/angriff` (Übersicht Angriff), `#/wissen/positionen`, je Artikel `#/wissen/<kapitel>/<artikel>`. Unbekannte Kapitel führen zu den Regeln, unbekannte Artikel zur Kapitelübersicht. Alte Links `#/wissen/spielzuege/…` führen zu den Positionen.
- **Aufstellungen:** oben der Umschalter Abwehr/Angriff, darunter alle Formationen der Art als Raster mit Mini-Feldbild, Stärke und Schwäche. Ein Tipp öffnet die Detailseite (grosses Feldbild, Idee, Stärke, Schwäche, «Dazu passt»); Zurück führt zur Übersicht der Art.
- **Positionen:** alle sieben Positionen als Raster mit Mini-Feldbild (die Position hervorgehoben); ein Tipp öffnet den Artikel.
- **Inhalte:** Regeln in den Gruppen Spiel, Strafen, Statistik-Begriffe (20 Artikel). Aufstellungen: Abwehr (5) und Angriff (3), je mit Feldbild sowie Idee, Stärke, Schwäche. Positionen (7) mit Feldbild und Text.
- **Verknüpfungen:** Jedes «?» in der App öffnet das Kurzblatt (`rules.js`) mit «Mehr dazu» zum Artikel. Der Spielbericht verweist bei «Woher die Würfe kamen» auf «Wurfzonen». Das Spielerprofil verweist auf die Position (`positionArticle`, Kapitel Positionen). «Ich» enthält keine Regelliste mehr.

## Technik

- Alle Inhalte stehen in `src/kadetten/js/wissen/inhalt.js` (eine Quelle für Seiten, «?»-Blätter und Feldbilder). `rules.js` leitet die Blätter daraus ab.
- Feldbilder (`wissen/feld.js`) sind SVG aus Datensätzen. Koordinaten in einem Rahmen von 220 × 150, Tor oben in der Mitte. Keine Bilder, keine `style`-Attribute, Farben über Klassen und Tokens (Angreifer Akzent, Verteidiger Graphit, jeweils mit Beschriftung). Spieler sind Figuren von oben (Schultern, Blickrichtung, Nummer, Schatten), der Boden hat feine Streifen, der Torraum ist getönt, das Tor hat ein Netz. Mini-Bilder (`mini: true`) sind für Screenreader verborgen; der Titel steht im Link.
- **Nachladen:** Der Wissensbereich (Inhalte, Feldbilder, Regelblätter) ist eine eigene Datei (`chunks/modul-…js`, Einstieg `wissen/modul.js`) und wird erst beim Öffnen von «Wissen» oder beim Tippen auf ein «?» geladen. Der Service Worker nimmt sie in die Hülle auf, offline funktioniert alles. Das Spielerprofil verlinkt die Position über das kleine Modul `wissen/positionen.js`, ohne den Bereich zu laden.
- **Zurück-Taste:** Das Umschalten Abwehr/Angriff ersetzt den Verlaufseintrag (`replacesHistory` in `router.js`); eine Detailseite ist ein eigener Schritt, «Zurück» führt von dort zur Übersicht ihrer Art (`parentHash`). Kapitelwechsel und Regel-Artikel bleiben eigene Schritte.
- Alles liegt in der App: funktioniert offline, braucht keinen Datendienst, speichert nichts.

## Inhalte pflegen

- Neue Regel: Eintrag in `REGELN` (`R(id, gruppe, titel, kurzfassung, absätze, {app, related})`). Kurzfassung ist zugleich das «?»-Blatt.
- Neue Formation: `FORMATION(...)` mit Kennung `abwehr-…` oder `angriff-…` (daraus leitet der Router die Übersicht für «Zurück» ab). Neue Position: `POSITIONEN`.
- `tests/app-wissen.test.mjs` prüft eindeutige Kennungen, Verweise, Gruppen und dass alle Spieler im Feld liegen.

## Offen

- Die Texte sind in eigenen Worten nach den IHF-Spielregeln geschrieben, aber nicht von einer Schiedsrichter- oder Trainerperson geprüft. Vor allem Angriffsformen (Benennung), Verlängerungsregeln im Cup und Angaben zu Linkshändern auf den Positionen sollten gelesen werden.
- Keine vereinsspezifischen Taktiken: Die Bilder zeigen Grundformen, nicht, was die Kadetten spielen.

