// Vereinsgeschichte und Titel. Redaktion und Quellen: docs/club-history.md. Eigene Kopie für die Companion App.
export const TROPHIES = [
 {
  "id": "master",
  "title": "Schweizer Meister",
  "short": "Meisterschaften",
  "years": [
   2005,
   2006,
   2007,
   2010,
   2011,
   2012,
   2014,
   2015,
   2016,
   2017,
   2019,
   2022,
   2023,
   2024,
   2025
  ]
 },
 {
  "id": "cup",
  "title": "Schweizer Cupsieger",
  "short": "Cupsiege",
  "years": [
   1999,
   2004,
   2005,
   2007,
   2008,
   2011,
   2014,
   2016,
   2021,
   2024,
   2026,
   2027
  ]
 },
 {
  "id": "super",
  "title": "Schweizer Supercupsieger",
  "short": "Supercups",
  "years": [
   2005,
   2006,
   2007,
   2008,
   2011,
   2012,
   2013,
   2014,
   2015,
   2016,
   2017,
   2018,
   2020,
   2023,
   2024,
   2025
  ]
 }
];
/** Epochen der Vereinsgeschichte, in Reihenfolge der Kapitel. */
export const EPOCHS = [
 {"id": "wurzeln", "title": "Wurzeln", "span": "1791–1973"},
 {"id": "aufstieg", "title": "Aufstieg", "span": "1974–1992"},
 {"id": "titel", "title": "Erste Titel", "span": "1993–2010"},
 {"id": "arena", "title": "Arena", "span": "2011–2021"},
 {"id": "heute", "title": "Heute", "span": "seit 2022"}
];
// Kapitel der Zeitreise. nav: kurze Jahreszahl im Jahresstrahl; card: false = keine Sammelkarte, sonst eigene Angaben der Karte.
export const HISTORY = [
 {
  "id": "roots",
  "year": "1791",
  "title": "Die Wurzeln reichen weit zurück.",
  "text": "Das Kadetten Corps Schaffhausen entsteht 1791. Hier beginnt die Vorgeschichte – noch nicht die des Handballteams.",
  "detail": "Handball kommt erst nach dem Zweiten Weltkrieg dazu.",
  "image": "assets/kadetten-logo.png",
  "caption": "Das heutige Vereinswappen · Wurzeln im Kadettencorps",
  "epoch": "wurzeln",
  "card": {
   "text": "Das Kadetten Corps Schaffhausen entsteht 1791. Hier beginnt die Vorgeschichte – noch nicht die des Handballteams. Handball kommt erst nach dem Zweiten Weltkrieg dazu: unter Martin Keller, zunächst auf dem Grossfeld. 1966 folgt der Wechsel zum Kleinfeld."
  }
 },
 {
  "id": "1945",
  "epoch": "wurzeln",
  "year": "nach 1945",
  "nav": "1945",
  "title": "Handball beginnt auf dem Grossfeld.",
  "text": "Kurz nach dem Zweiten Weltkrieg spielen die Kadetten unter Martin Keller erstmals Handball. Keller wird später Stadtrat.",
  "detail": "Früh kommt der Hallenhandball dazu, auch im Zelt der Messe Frauenfeld: auf Asphalt und wegen der Kälte mit Mütze und Trainingsanzug.",
  "card": false
 },
 {
  "id": "1966",
  "epoch": "wurzeln",
  "year": "1966",
  "title": "Der Wechsel aufs Kleinfeld.",
  "text": "Weil Hallen fehlen, wird meist im Freien auf hartem Boden gespielt. Den Aufstieg in die neue NLB verpassen die Kadetten nur wegen der schlechteren Tordifferenz gegenüber dem BSV Stans.",
  "card": false
 },
 {
  "id": "1974",
  "year": "1974",
  "title": "Eine Generation macht den Anfang.",
  "text": "Die Junioren steigen unter Giorgio Behr nach einem Final mit zwei Verlängerungen in die interregionale Klasse auf. Auch im Feldhandball geht es in die 1. Liga.",
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Mannschaft_74_farbig.jpg",
  "caption": "Kadetten-Mannschaft 1974 · Vereinsarchiv",
  "epoch": "aufstieg",
  "card": {
   "text": "Die Junioren steigen unter Giorgio Behr in die interregionale Klasse auf. Auch im Feldhandball geht es in die 1. Liga."
  }
 },
 {
  "id": "1979",
  "year": "1979",
  "title": "Der Schritt in die Nationalliga.",
  "text": "Nach dem Hallenaufstieg 1978 erreichen die Kadetten erstmals die NLB. Trainer ist Giorgio Behr.",
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/1979_01_DL.jpg",
  "caption": "Mannschaft 1979 · Vereinsarchiv",
  "epoch": "aufstieg"
 },
 {
  "id": "1980er",
  "epoch": "aufstieg",
  "year": "1980er",
  "nav": "80er",
  "title": "Abstieg, Neustart, Wiederaufstieg.",
  "text": "Nach einigen erfolgreichen Jahren in der NLB steigen die Kadetten in die 1. Liga ab. Karl Mordasini übernimmt das Präsidium, Giorgio Behr wird nochmals Trainer.",
  "detail": "Der Wiederaufstieg gelingt in der ersten Saison, mit Siegen gegen Yellow Winterthur und Pfader Neuhausen.",
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/1983_DL.jpg",
  "caption": "Mannschaft 1983 · Vereinsarchiv",
  "card": false
 },
 {
  "id": "1988",
  "year": "1988",
  "title": "Zum ersten Mal in der Nationalliga A.",
  "text": "Pál Kocsis, zuvor im ungarischen Nationalteam, führt die Kadetten 1988 erstmals in die NLA.",
  "detail": "Verletzungspech und fehlende Erfahrung führen zum sofortigen Wiederabstieg.",
  "epoch": "aufstieg",
  "card": {
   "title": "Ankommen. Aufstehen. Weitergehen.",
   "text": "1988 gelingt unter Pál Kocsis der erste NLA-Aufstieg. Nach einem Abstieg führt Matjaz Tominec das Team wieder nach oben. 1991/92 gelingt erstmals der Ligaerhalt. 1992 stellt der Verein seine Führung neu auf und stärkt Nachwuchsarbeit und Finanzen.",
   "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Mannschaft_91_92.jpg"
  }
 },
 {
  "id": "1992",
  "epoch": "aufstieg",
  "year": "1992",
  "title": "Oben bleiben und neu aufstellen.",
  "text": "Unter Matjaz Tominec kehren die Kadetten in die NLA zurück und schaffen in der Saison 1991/92 erstmals den Ligaerhalt.",
  "detail": "1992 erneuert der Verein seinen Vorstand. Giorgio Behr wird Präsident, Nachwuchs und Finanzen werden Schritt für Schritt gestärkt.",
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Mannschaft_91_92.jpg",
  "caption": "Mannschaft der Saison 1991/92 · Vereinsarchiv",
  "card": false
 },
 {
  "id": "1993",
  "epoch": "titel",
  "year": "1993",
  "title": "Zum ersten Mal in Europa.",
  "text": "Das erste Europacup-Heimspiel gewinnen die Kadetten 17:16 gegen Bidasoa Irún. Nach dem 18:22 im Rückspiel scheiden sie mit 35:38 aus.",
  "card": false
 },
 {
  "id": "1999",
  "year": "1999",
  "title": "Der erste Pokal gehört uns.",
  "text": "Der erste Schweizer Cupsieg setzt ein Ausrufezeichen. Orange hält erstmals einen nationalen Pokal in den Händen.",
  "trophy": "cup",
  "trophyYear": 1999,
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Mannschaft-98_99_v2_DL.jpg",
  "caption": "Cupsieger der Saison 1998/99 · Vereinsarchiv",
  "epoch": "titel"
 },
 {
  "id": "2005",
  "year": "2005",
  "title": "Ganz oben. Zum ersten Mal.",
  "text": "Die erste Schweizer Meisterschaft. Dazu kommen Cup und Supercup: ein Jahr, das in der Vereinsgeschichte glänzt.",
  "trophy": "master",
  "trophyYear": 2005,
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Meister_2005_B_DL.jpg",
  "caption": "Schweizer Meister 2005 · Vereinsarchiv",
  "epoch": "titel"
 },
 {
  "id": "2008",
  "epoch": "titel",
  "year": "2008",
  "title": "Im Halbfinal gegen Veszprém.",
  "text": "Erstmals stehen die Kadetten in einem Europacup-Halbfinal, im Cupsieger-Cup 2007/08. Zu Hause halten sie gegen den ungarischen Spitzenklub ein 28:28, auswärts verlieren sie 24:30.",
  "detail": "Im selben Jahr gewinnen sie den Schweizer Cup.",
  "trophy": "cup",
  "trophyYear": 2008,
  "card": false
 },
 {
  "id": "2010",
  "year": "2010",
  "trophy": "master",
  "trophyYear": 2010,
  "title": "Orange auf Europas grosser Bühne.",
  "text": "Die Kadetten erreichen den EHF-Cup-Final gegen den TBV Lemgo. Ein Meilenstein über die Schweiz hinaus.",
  "detail": "Nach dem 18:24 auswärts gewinnen die Kadetten zu Hause 30:28. Lemgo holt den Pokal mit insgesamt 52:48. Die Kadetten sind Finalist – und im selben Jahr Schweizer Meister.",
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Kadetten_2010_DL.jpg",
  "caption": "Schweizer Meistermannschaft 2010 · Vereinsarchiv",
  "epoch": "titel"
 },
 {
  "id": "2011-cl",
  "epoch": "arena",
  "year": "2011",
  "title": "Montpellier geschlagen.",
  "text": "Erstmals in der K.-o.-Runde der Champions League: 31:26 zu Hause gegen Montpellier. Nach dem 27:35 auswärts ist im Achtelfinal Schluss.",
  "detail": "In der Schweiz gewinnen die Kadetten 2011 Meisterschaft und Cup.",
  "trophy": "master",
  "trophyYear": 2011,
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Meister_und_Cup_2011_C_DL.jpg",
  "caption": "Meister und Cupsieger 2011 · Vereinsarchiv",
  "card": false
 },
 {
  "id": "2011-arena",
  "epoch": "arena",
  "year": "2011",
  "title": "Die BBC Arena öffnet.",
  "text": "Am 8. September 2011 wird die neue Heimhalle mit dem Spiel gegen den HSC Suhr Aarau eingeweiht. Sie bietet rund 3500 Plätze.",
  "image": "assets/bbc-arena.webp",
  "caption": "Die BBC Arena heute · keine Aufnahme von 2011",
  "card": false
 },
 {
  "id": "2016",
  "epoch": "arena",
  "year": "2016",
  "title": "Wieder zwei Titel in einem Jahr.",
  "text": "Unter Trainer Lars Walther gewinnen die Kadetten Meisterschaft und Cup.",
  "trophy": "cup",
  "trophyYear": 2016,
  "image": "https://kadettensh.ch/wp-content/uploads/2025/12/Cupsieg_2016.jpg",
  "caption": "Cupsieg 2016 · Vereinsarchiv",
  "card": false
 },
 {
  "id": "2022",
  "epoch": "heute",
  "year": "2022–2025",
  "nav": "2022",
  "title": "Vier Meistertitel in Folge.",
  "text": "2022, 2023, 2024 und 2025 heisst der Schweizer Meister Kadetten Schaffhausen. Den ersten dieser vier Titel gewinnt das Team unter Trainer Aðalsteinn Eyjólfsson.",
  "detail": "Der Titel von 2025 ist der fünfzehnte insgesamt. 2024 kommt der Cupsieg dazu.",
  "trophy": "master",
  "trophyYear": 2025,
  "card": false
 },
 {
  "id": "today",
  "year": "2027",
  "title": "Die Geschichte geht weiter.",
  "text": "Der zwölfte Cupsieg: Im Final vom 27. Dezember 2026 schlagen die Kadetten Handball Stäfa in Kriens 42:26. Er zählt zur Saison 2026/27.",
  "trophy": "cup",
  "trophyYear": 2027,
  "image": "assets/team.webp",
  "caption": "Das aktuelle Team · kein historisches Titelbild",
  "epoch": "heute",
  "detail": "Eine neue Generation trägt Orange weiter.",
  "card": {
   "big": "Heute",
   "text": "Vier Meisterschaften in Folge von 2022 bis 2025. Cupsiege elf und zwölf in den Saisons 2025/26 und 2026/27. Eine neue Generation trägt Orange weiter."
  }
 }
];
