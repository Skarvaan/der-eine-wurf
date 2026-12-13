# Projektkontext für Claude Code

Wird bei jedem Sitzungsstart gelesen. Der größte Einzelhebel dafür, dass Claude die Konventionen kennt, statt zu raten.

## Was das ist

Drei Seiten für das eigene Pen-&-Paper-Regelwerk „Der Eine Wurf":

- `index.html` — öffentlich, ohne Anmeldung. Erklärt das Spiel. Wird an Spieler verschickt.
- `regelwerk.html` — öffentlich, ohne Anmeldung. Die vollständigen Regeln zum Nachschlagen (alles aus `daten/regeln.js` außer Spielleitungswissen).
- `spiel.html` — Spielbereich mit Anmeldung, drei Zonen, Echtzeit-Synchronisierung.
- `kampf-spickzettel.html` — öffentlich, ohne Anmeldung. Was Spielende im Kampf tun können, am Bildschirm und als A4-Blatt (2 Seiten) zum Drucken.

Benutzt wird das auf einem iPad am Spieltisch, oft bei wenig Licht und schlechtem Netz.

## Technische Grundsätze

- **Vanilla HTML/CSS/JS. Kein Build-Schritt, kein npm, kein Framework.** Was im Repo liegt, läuft im Browser.
- Firebase kommt als ES-Modul vom Google-CDN, mit fester Versionsnummer in `firebase-konfig.js`.
- ES-Module (`type="module"`). Lokal testen braucht einen Server: `python3 -m http.server`.
- Ziel-Browser ist **Safari auf dem iPad**.

## Konventionen

- **Alles auf Deutsch**: Variablen, Funktionen, Kommentare, Oberfläche. `zeichneFall()`, nicht `renderCase()`.
- **Ausführliche Kommentare** — nicht was der Code tut, sondern warum er so ist.
- Keine Umlaute in Dateinamen und Objektschlüsseln (`koerper`, nicht `körper`).
- Benutzertext wird vor `innerHTML` immer durch `sicher()` geschickt.
- Neue Farben als Variable in `:root`, nicht als Hex-Wert im Regelblock.
- Tippflächen mindestens 44 px. Eingabefelder mindestens 16 px Schrift, sonst zoomt iOS beim Fokus hinein.
- `data-attribute-mit-strichen` landen in JavaScript als `dataset.attributeMitStrichen` — häufige Fehlerquelle.

## Architektur

```
app.js               Anmeldung, Runden, Rollen, Zonen, Würfelleiste,
                      gemeinsame Hilfsfunktionen (werden exportiert)
speicher.js           Die EINZIGE Datei mit Firestore-Code
charakter.js          Zone „Mein Charakter“
geteilt.js            Zone „Gemeinsam“
sl.js                 Zone „Spielleitung“ (Vorbereitung: Fall, Welt, Tabellen, Runde)
spieltisch.js         Zone „Spieltisch“ — nur SL, ersetzt dort „Mein
                      Charakter“: Gruppe, NSC/Gegner, Festhalten, Spickzettel
hausregeln.js         Hausregel-Baukasten der SL (Formular in Zone „Regeln“)
regelwerk.js          Bootstrapt die öffentliche Seite regelwerk.html
daten/regeln.js       Die Regeltexte (Datenquelle)
daten/regeln-render.js  Baut daraus HTML — von app.js UND regelwerk.js
                      benutzt, absichtlich ohne Firebase-Abhängigkeit
daten/verweise.js     Verweis-Knöpfe [[Regel: Gegner]], „Erwähnt in“,
                      Auswahlfenster „Verweis einfügen“ (ohne Firebase)
daten/sets.js         Tabellen-Sets (Grundset, Cirrusheim …), aktives Set
                      der Runde, eintraegeVon() über alle Sets
daten/tabellen-cirrusheim.js  Set „Cirrusheim“ (nur allgemein Bekanntes!)
daten/beute-cirrusheim.js     Beute-Daten des Sets (Arten, Stufen, Funde)
beute.js              Beute-Generator der SL (Spieltisch + Tabellen)
ortgen.js             Ort-Generator der SL: Raum, Haus, Firma, Lager,
                      Dungeon (Spieltisch + Tabellen)
daten/orte-generator.js  Listen dazu (öffentlich, allgemein, keine Spoiler)
stadtplan.js          Stadtplan (Ebenen) und Reittiere in Welt (privat)
daten/werte.js        ATTRIBUTE, FERTIGKEITEN und die „?“-Schnellhilfe
                      (Texte aus regeln.js) — für charakter.js UND sl.js
```

Die Ansichtsmodule kennen weder Firestore noch Firebase Auth direkt — sie benutzen ausschließlich `Charaktere`, `Geteilt`, `SLNotizen`, `Gruppen` und `Auth` aus `speicher.js`. **Diese Trennung nie durchbrechen.**

`regelwerk.html`/`regelwerk.js` sind bewusst NICHT an `app.js` gekoppelt: `app.js` verbindet sich beim Laden sofort mit Firebase und sucht Elemente wie `#schirm-app`, die es auf einer rein öffentlichen Seite nicht gibt. Neue öffentliche (nicht angemeldete) Seiten bekommen deshalb ein eigenes, schlankes Bootstrap-Skript statt `app.js` einzubinden.

Jedes Modul exportiert `starteX(gid)` und `beendeX()`. Beim Wechsel der Runde werden alle Abos beendet, damit keine Zuhörer auf alten Daten hängenbleiben.

## Sicherheitsmodell — das Wichtigste

Der Schutz der Bereiche kommt **ausschließlich** aus `firestore.rules`, die auf Googles Servern laufen. Was die Oberfläche ausblendet, ist Bequemlichkeit.

Daraus folgen zwei harte Regeln für jede Änderung:

1. **Nie etwas Geheimes in eine Sammlung legen, die Spieler lesen dürfen** — auch nicht in einem Feld, das die Oberfläche versteckt. Geheimes gehört in `sl`, Freigegebenes in `geteilt`. Freigeben heißt: eine gekürzte Kopie anlegen.
2. **Nach jeder Änderung am Datenmodell die Regeln nachziehen.** Eine neue Sammlung ohne Regel ist gesperrt; ein neues Feld in einer offenen Sammlung ist für alle lesbar.

## Wichtig bei jeder Änderung

Wenn eine Datei aus der Liste in `sw.js` geändert wird, **muss dort die `VERSION` hochgezählt werden** (`dew-v1` → `dew-v2`). Sonst ist die Änderung auf dem iPad unsichtbar.

## Inhaltliche Grundsätze des Regelwerks

Das System ist bewusst minimal. Einfachheit hat Vorrang vor Vollständigkeit. Keine Sonderregeln erfinden, wenn eine allgemeine Regel reicht. Im Zweifel: W20 + Attribut gegen SG 15.

Bei der Horror-Mechanik gilt: Der Spieler behält immer die Kontrolle über seine Figur. Der Spielleiter sagt, *dass* etwas passiert, nie *was*.

**Tonfall der Regeltexte: neutral und sachlich, keine Ich/Wir-Perspektive der Autoren.** Also nicht „das ist uns wichtig" oder „wir finden", die Regel einfach direkt hinschreiben. Betrifft `index.html`, `regelwerk.html` und `daten/regeln.js`.

**Keine Gedankenstriche (— / –) in Regeltexten**, stattdessen Punkt, Komma oder Doppelpunkt; Bereiche als „1 bis 4". Keine geschraubten Floskeln, die nach KI klingen („sie tragen davon", „nicht X, sondern Y" in jedem Satz). Kurze, normale Sätze.

**Beispiele** sollen nach einem echten Spielabend klingen (konkrete Namen, Orte, ein Moment mit Spannung), nicht nach Lehrbuch. Die Runden spielen gemischt: übernatürliche Wesen, Steampunk, Murder Mystery, Fantasy im D&D-Stil, Horror. Jedes Beispiel in `regeln.js` trägt ein `genre`. **Keine Vampire als Dauerbeispiel**: eine Spielerin will einen spielen, die Texte sollen ihr keine Ideen vorwegnehmen. Übernatürliches allgemein halten (Hexen, Werwesen, Feen …).

**Laienverständlich:** Alltagswörter statt Fachbegriffe (keine „Persenning", kein „Tender"). Was sich nicht einfach erklären lässt, fliegt im Zweifel raus. Begriffe, die aus D&D bekannt sind (natürliche 20, Initiative, Manöver, Rettungswurf, W20), dürfen ohne Erklärung bleiben. Fehlendes regelt die SL per Hausregel am Tisch.

**Anker und Ventil schließen sich aus:** Menschen haben einen Anker
(Erholung über Zeit mit ihm), Wesen haben stattdessen ein Ventil (was
sie zur Erholung tun müssen) und KEINEN Anker. Baukasten, Bogen,
SL-Ansicht und PDF blenden den Anker bei Wesen aus; alte Einträge
bleiben im Dokument stehen. Die einfachen Erklärtexte hinter dem „?“
für Anker, Riss, Gabe, Bann, Zeichen und Ventil stehen in
`BEGRIFFE` in `daten/werte.js` (Feld mit Hilfe: `feldMitHilfe()`).

**Übernatürliches läuft über das Wesen-Modul** (Kapitel „Wesen“ in `daten/regeln.js`, Hilfe für die SL in `WESEN-SL.md`): Gabe, Bann, Zeichen, Ventil, dazu Zähigkeit und Wahres Ende. Keine Klassen- oder Zauberlisten, keine neue Zahl auf dem Bogen. „Keine Arten, nur Menschen, denen etwas widerfahren ist“ gilt je nach Welt; in Fantasy-Runden darf es Völker geben.

**Dateien gehören in `daten/`**, nicht in den Hauptordner. Beim Hochladen über die GitHub-Weboberfläche landen sie leicht im falschen Ordner, und die App liest sie dann nicht.

## Design — Steampunk-Anmutung

Genietete „Messingplatten" statt Fließtext: `.karte` bekommt vier
Eck-Nieten und einen doppelten Rahmen rein über CSS-Verläufe
(kein Bild). Erklärender Text steht in `.hinweis-schild`
(gestrichelter Kupferrahmen), Zustandswarnungen in `.warnschild`.
LP/Stabilität/Schicksal zeigen sich als rundes `.messgeraet`
(Kegelverlauf als Füllstand). Mehrere gleichmäßig hohe Karten stehen im responsiven
`.bogen-gitter` (1 Spalte mobil, 2+ auf Tablet/Desktop). Für eine
lange Liste unterschiedlich langer Karten gibt es
`.regelwerk-spalten` (CSS-Spalten, `break-inside: avoid`).

**Regelwerk und öffentliche Seiten: moderner, ruhiger Stil** (wie
Dokumentationsseiten) statt Nieten. `daten/regeln.js` ist
STRUKTURIERT (kurz, skala, stufen, tabelle, punkte, merke,
warnung, beispiele …, Feldliste oben in der Datei), und
`daten/regeln-render.js` baut daraus `.regel-karte` in einer
Spalte (max. 760 px), mit `.regel-punkte` (Symbol im Kästchen),
`.regel-merke`, `.regel-warnung`, `.beispiel.genre-xyz` und
Tabellen, die unter 560 px zu Kästen umklappen. Symbole liegen
als Pfade in `PFADE` im Renderer; index.html nutzt dieselben
Formen als `<symbol>`-Sammlung mit `<use>`. Genre-Farben stehen
als `--genre-*` in `:root`.
Schriften:
Cinzel für Überschriften, Special Elite fürs Notizbuch — beide per
Google Fonts in `index.html`/`spiel.html` eingebunden, mit
System-Schrift als Fallback.

**Mobil ohne seitliches Scrollen:** `html, body` setzt
`overflow-wrap: anywhere` (bricht auch mitten in einem langen Wort
um, wichtig bei deutschen Komposita) und `overflow-x: clip` als
Sicherheitsnetz. **Nicht `hidden`:** das macht body zum
Scroll-Container, und dann klebt kein `position: sticky` mehr. Ein Flex-Kind mit Text bekommt zusätzlich
`min-width: 0`, sonst verweigert es laut Flexbox-Standard das
Schrumpfen unter seine Inhaltsbreite und drückt Nachbarelemente aus
der Zeile (z. B. `.kopf-info`, `.attribut-schild-text`).

## Würfeln in der App — standardmäßig AUS

`wuerfelnAktiv()` in app.js liest `localStorage['dew:wuerfelnInApp']`
(Gerät, nicht Runde). Ist es aus, zeigt charakter.js statt
Würfeln-Knöpfen nur den fertigen Bonus, und die Würfelleiste bleibt
eingeklappt (`#wuerfel-koerper[hidden]`). Der Schalter im
Würfelleisten-Kopf löst `wuerfeln-umgeschaltet` aus — Module, die
Würfeln-Knöpfe zeigen, hören darauf und zeichnen neu.

## Notizbuch — private Charakternotizen

Bewusst NICHT im Charakterdokument (das dürfen alle in der Runde
lesen), sondern eigene Sammlung `gruppen/{gid}/notizbuch/{uid}` —
ein Dokument pro Person, Dokument-ID = eigene UID. Nur die Person
selbst schreibt; sie selbst und die Spielleitung lesen. Siehe
`Notizbuch` in speicher.js und `firestore.rules`. **Nach einem
Rules-Update immer daran denken: die Datei muss erneut in der
Firebase-Konsole eingespielt werden, sonst greift die alte Fassung
weiter.**

## Werkstatt — Charaktere ohne Runde

Spieler können vor der Einladung schon bauen: `nutzer/{uid}/charaktere/{cid}`
(`Werkstatt` in speicher.js, eigene Regel in `firestore.rules`, nur
der Besitzer liest/schreibt). Die Rundenwahl listet sie, `werkstattOeffnen()`
in app.js öffnet die App ohne Runde (nur „Mein Charakter“ und „Regeln“),
charakter.js läuft dann mit `werkstattId` statt `gid`, ohne Notizbuch und
Steigerung. In einer Runde ohne eigenen Charakter bietet `zeichneStart()`
die Werkstatt-Charaktere zum **Übernehmen** an: Das ist eine KOPIE
(`ausWerkstatt` merkt die Herkunft), die Vorlage bleibt unverändert.

## Einladung per Link

`spiel.html?einladung=CODE`. Der Code ist die Dokument-ID in
`einladungen/{code}` → `{ gid, name }` (nur per Get lesbar, nicht
auflistbar; anlegen/löschen nur die SL der Runde). Die Runde merkt
den aktuellen Code in `einladungsCode`; erneuern löscht das alte
Dokument, dann gilt der alte Link nicht mehr. Beim Beitritt schreibt
der Spieler `beitrittsCode` mit, die Gruppen-Update-Regel prüft
per `get()`, dass der Code zu genau dieser Runde gehört. app.js
merkt den Code beim Laden in `localStorage['dew:einladungsCode']`
(überlebt Anmeldung/Registrierung), eingelöst wird er per Knopf auf
der Rundenwahl. SL-Oberfläche: Tab „Runde“, Karte „Einladungslink“.

## Gespielt wird offline am Tisch

Die Runden sitzen zusammen und würfeln mit echten Würfeln. Die App ist
Nachschlagewerk und **Sammelstelle für das, was passiert**, keine
Kommandozentrale. Daraus folgt: keine Ansagen im Befehlston
(„Würfelt Initiative!“), Würfelknöpfe nur hinter `wuerfelnAktiv()`.
„Gemeinsam“ startet mit der Chronik „Alles“ (alle Einträge, nach
Tagen gruppiert, durchsuchbar, „neu“ seit `localStorage['dew:gesehen:{gid}']`,
Zähler am Zonenknopf). Die SL arbeitet digital: Tracken, Nachschauen,
LP abziehen gehört auf den Spieltisch.

## Spieltisch und Hinweis — für die SL während des Spiels

Die SL sieht in ihrer Runde statt „Mein Charakter“ die Zone
„Spieltisch“ (`gruppeOeffnen()` in app.js schaltet die Zonenknöpfe um;
charakter.js startet für die SL gar nicht). NSC liegen in `sl` als
`typ: 'nsc'` mit `stufe` (person/schwach/normal/stark/monster), `lp`,
`lpMax`, `notiz`, `aus`, `nr`. Die Gegnerwerte liest spieltisch.js aus
der Tabelle „Gegner“ in `daten/regeln.js`, nicht doppelt pflegen.
Der **Hinweis oben** (Häkchen beim Festhalten) steht im Gruppendokument als `ansage: { text, zeit }`
(`Gruppen.ansageSetzen`), app.js zeigt sie als Banner über allen Zonen;
× merkt sich die `zeit` in `localStorage['dew:ansageGesehen']`. Nichts
Geheimes hinein: Das Gruppendokument lesen auch Eingeladene.

## Regelübersicht und Hausregeln

Die Zone „Regeln“ zeigt `regelUebersichtHtml()` (regeln-render.js):
Kapitel und Regeln als `<details>` zum Aufklappen, mit einem Satz
Vorschau. Mit Suchtext gibt es die volle Trefferliste. Offene Kapitel
merkt sich app.js (`offeneKapitel`), weil jede Änderung am
Gruppendokument neu zeichnet. Die öffentliche regelwerk.html nutzt
weiter `regelListeHtml()`.

**Hausregeln** liegen im Gruppendokument als `hausregeln: [{ id,
gruppe, titel, text, zeit }]` (`Gruppen.hausregelnSetzen`, nur SL darf
schreiben, keine neue Firestore-Regel nötig). `hausregelnAlsRegeln()`
macht daraus normale Regeleinträge mit `hausregel: true`; sie stehen
im gewählten Kapitel hinter den festen Regeln und gesammelt oben.
Kapitel zur Auswahl: alle für Spieler sichtbaren plus „Sonstiges“.
Das Formular lebt in `#hausregel-sl`; der Spieltisch springt per
Ereignis `hausregel-neu` dorthin.

## Weltbuch und Verweise

**Weltbuch** = Reiter in „Gemeinsam“, Einträge in `geteilt` mit
`typ: 'welt'` und `bereich` (Liste `WELT_BEREICHE` in geteilt.js:
Überblick, Länder und Orte, Wesen und Völker, Magie …). Nur die SL
schreibt (bestehende Regel für `geteilt`), alle lesen. Angezeigt nach
Bereichen zum Aufklappen, nicht nach Datum. Die privaten Notizen
heißen in der SL-Zone „Welt (privat)“; „Ins Weltbuch“ legt dort eine
gekürzte Kopie an.

**Eigene Bereiche** legt die SL unter „Bereiche verwalten“ im Weltbuch
an; sie stehen im Gruppendokument als `weltBereiche: [name, …]`
(`Gruppen.weltBereicheSetzen`), `alleBereiche()` in geteilt.js setzt
feste und eigene zusammen, „Sonstiges“ bleibt am Ende.

**Wissen nach Herkunft**: eigene Sammlung `gruppen/{gid}/wissen/{wid}`
`{ herkunft, titel, text, empfaenger: [uid] }`, NICHT in `geteilt`.
Lesen nur SL und wer in `empfaenger` steht, schreiben nur SL (eigene
Regel in firestore.rules). Spieler laden mit `Wissen.fuerMich()`
(array-contains auf die eigene UID, sonst lehnt Firestore die Abfrage
ab). Angezeigt im Weltbuch-Reiter: für Spieler „nur für dich“, für die
SL mit Formular und Empfängerauswahl (Figur + Person).

**Verweise** stehen als `[[Art: Titel]]` im Text (Arten: Regel, Welt,
Ort, Person, Indiz, Journal) und werden über `textMitVerweisen()` bzw.
im Regel-Renderer zu Knöpfen. Ziel wird über den Titel gesucht. Ein
Klick löst `verweis-oeffnen` aus; app.js springt (Regel: `regelZeigen`,
sonst `geteiltZeigen` in geteilt.js). Module melden Ziele und Texte mit
`verweisQuelleSetzen(name, …)` an (geteilt, regeln, hausregeln),
daraus entstehen „Erwähnt in“ und die Auswahl im Fenster. Neue
Textfelder bekommen den Knopf über `verlinkbar(feldHtml)`.

## Spielersicht der SL (zum Testen)

Knopf „Spielersicht“ in der Kopfleiste (nur echte SL). `sitzung.echteSL`
= ist SL der Runde, `sitzung.istSL` = Oberfläche verhält sich wie SL,
`sitzung.vorschau = { uid, name }` (uid null = „Allgemein“).
`vorschauStarten()`/`vorschauBeenden()` in app.js beenden die Module
und starten sie für die andere Rolle neu; `rolleAnzeigen()` setzt
Zonenknöpfe, Kopfzeile und die violette Leiste unten. Weil die SL
technisch alles lesen darf, filtern die Module in der Vorschau selbst:
charakter.js zeigt Bogen und Notizbuch (nur lesen) der gewählten
Person über `sichtUid()`, nie den Start-Bildschirm; geteilt.js zeigt
nur deren Wissen und trägt nichts ein. Wer ein neues Modul baut, das
nach `sitzung.nutzer.uid` filtert, muss die Vorschau mitdenken.

## Kampf: was Spielende sehen und was nur die SL

Für alle (Kapitel „Kampf“): Initiative, „Ablauf einer Kampfrunde“
(jede Figur einzeln W20 + Wahrnehmung, Gegner ein gemeinsamer W20 und
handeln alle an ihrer Stelle, Abwarten erlaubt), Aktionen,
„Angriffsmöglichkeiten“, Waffen, „Rüstungen“, „Elementarschaden“
(Feuer, Elektro, Dampf, Kälte, Säure, Gift, Licht, Druck; aus
Gegenständen, Ladung leer bei natürlicher 1 oder Erfolg mit Preis).
Nur SL (`nurSL: true`, trotzdem in Gruppe „Kampf“): „Gegner“ (Werte!),
„Viele Gegner auf einmal“ (ab fünf gleichen Gegnern Trupps zu 3 bis 5,
ein Trupp = ein Gegner eine Stufe höher, ein Angriff pro Runde),
„Zauber von Gegnern“ (Ankündigen, Unterbrechen, Wirken, Gegenwurf
gegen 15 bzw. 20) und „Ein Kampf von Anfang bis Ende“. Gegnerwerte nie
in eine Regel ohne `nurSL` schreiben. Achtung: `nurSL` blendet nur in
App und regelwerk.html aus, die Datei daten/regeln.js selbst ist
öffentlich abrufbar.

## Kampf-Spickzettel

`kampf-spickzettel.html` ist bewusst HANDGESCHRIEBEN (eigene Ordnung
„Was kann ich tun?“, knappe Sätze), nicht aus regeln.js gebaut. Wer
Kampfregeln ändert, pflegt ihn mit; die Quell-Einträge stehen im
Kopfkommentar der Seite. Nur Spielerwissen, keine Gegnerwerte. Stile
`.spick-*` in stil.css, Druck auf zwei A4-Seiten. **Drucken:** Wegen
`color-scheme: dark` in `:root` druckten Chrome/Edge die Seitenränder
dunkel; `@media print { :root { color-scheme: light } }` behebt das
für alle Druckausgaben. Druckansicht prüfen geht ohne Drucker:
Edge headless mit `--print-to-pdf` und frischem `--user-data-dir`.

## Tabellen-Sets

Die SL wählt pro Runde ein Set (Spielleitung → Tabellen), gespeichert
als `tabellenSet` im Gruppendokument. `setsFuer(gruppe)` liefert erst
das gewählte Set, dann das Grundset; sl.js (Tabellen) und
spieltisch.js („Schnell erfinden“) zeigen beide. Kombi-Knöpfe tragen
`data-kombi="set:index"`. Gruppenschlüssel je Set mit eigenem Präfix
(`ch…` für Cirrusheim), damit `eintraegeVon(pfad)` eindeutig bleibt.
Labels „Vorname“, „Nachname“, „Beiname“ und „Gegner“ („Normal · …“)
wertet der Spieltisch beim „Als NSC übernehmen“ aus.

**Set-Dateien sind öffentlich** (liegen im Repo und auf der Webseite).
Darum nur allgemein bekanntes Weltwissen hinein, nie Spoiler: keine
Wahrheiten über Fälle, keine Geheimnisse von Fraktionen, nichts über
den Kampagnenbogen. Das Kontextdokument der SL zu Cirrusheim gehört
NICHT ins Repo.

## Nachschlagen (nur SL, `nachschlagen.js`)

Startzone der SL („Nachschlagen“, `#zone-buch`), vor dem Spieltisch.
Drei Stufen wie eine Kontakte-App: **Kacheln** (Personen, Orte,
Gruppen, Kreaturen, Geheimnisse und Notizen, Fall, Am Tisch) →
**Liste** (eine Zeile pro Eintrag, gruppiert nach Ebene über
`ebenenVon()` aus stadtplan.js, sonst A bis Z; Filterfeld, beim
Filtern erst Treffer im Namen) → **Steckbrief** (Kurztext und
Wirkt/Spielertext als „Auf einen Blick“, jede Zeile „Feld: Inhalt“
ein eigener Teil zum Aufklappen, Farben nach `FELD_STIL`). Oben ein
Pfad zurück. Fall-Punkte lassen sich dort abhaken, `siehe` springt
zum Steckbrief. Bearbeiten bleibt in Welt (privat):
`weltEintragOeffnen()` und `inDieSzene()` exportiert sl.js dafür.
**Erschaffen** (Kachel und „+ Neu“ in jeder Liste): Eintrag von
Hand, Würfeln aus den Kombis des Sets (füllt dasselbe Formular, Labels
wie beim Spieltisch: Vorname/Nachname → Person, „Normal · …“ →
Kreatur mit Stufe), Ort-Generator und Beute. Speichern legt einen
Welteintrag an und öffnet seinen Steckbrief; der Entwurf lebt im
Modul, beim Erschaffen wird nicht neu gezeichnet.
Zonenwechsel aus Modulen über das Ereignis `zone-zeigen`, „+ Log“
über `log-vormerken` (suche.js hört darauf).

## Suche und Logbuch (nur SL, `suche.js`)

Knopf „Suche · Log“ in der Kopfleiste (nur echte SL, nicht in der
Spielersicht) öffnet eine Seitenleiste über allen Zonen. **Suche**:
ein Feld über Welt (privat), NSC am Spieltisch, Fall-Punkte,
Logbuch, „Gemeinsam“ und Regeln, Umlaute egal, Personen zuerst.
Treffer sind Kurzkarten (Kurztext plus bis zu drei Zeilen wie Wirkt,
Will, Verschweigt), den ganzen Text gibt es per „Ganz lesen“.
**Logbuch**: Stichworte am Tisch, jede Zeile mit Uhrzeit, Eingabetaste
notiert, „+ Log“ bei einem Treffer setzt den Namen ein. Liegt in `sl`
als `typ: 'logbuch'` `{ titel, datum, zeilen: [{ zeit, text }] }`, ein
Dokument pro Abend, „Alles kopieren“ für die Nachbereitung.
`FELD_STIL` steht dafür jetzt in daten/verweise.js.

## Beute-Generator (nur SL)

`beute.js` zeigt auf dem Spieltisch (Karte „Beute“) und unter
Spielleitung → Tabellen dieselbe Karte: Art des Lootens
(Taschendiebstahl, Besiegte, Kiste, Tresor, Raum, Lager, Maschine,
Strandgut) und Stufe (Plunder bis Sehr selten). Oben steht die Probe
mit SG (Grund-SG der Art + Verschiebung der Stufe, 10 bis 25),
Vorteil/Nachteil und was jedes der vier Ergebnisse bringt. Die SL
tippt das Ergebnis am Tisch an, trägt die gewürfelte Menge ein (leer = App würfelt, Bonus +1 kommt dazu) und würfelt die Funde: der erste in der
gewählten Stufe, der Rest eine darunter. Daten kommen aus dem Set
(`beute` in `daten/sets.js`, `beuteFuer()`), bisher nur Cirrusheim.
Zustand nur im Modul, nichts in Firestore. „Für alle festhalten“
füllt das Formular auf dem Spieltisch vor (Ereignis
`beute-festhalten` wechselt die Zone). Beute-Dateien sind öffentlich:
keine Spoiler.

## Ort-Generator (nur SL)

`ortgen.js` steht auf dem Spieltisch (Karte „Ort erfinden“, Sprung
„Ort“) und unter Spielleitung → Tabellen. Arten Raum, Haus, Firma,
Lager, Dungeon, dazu eine Stimmung (allgemein, reich, arm,
unheimlich). Jeder Raum hat einen kursiven Vorlesetext (Sehen,
Riechen, Hören) und Felder wie Benutzbar, Versteckt (mit Probe und
SG), Wer ist da; beim Dungeon Falle, Rätsel mit Lösung, Gegner mit
Stufe, Weg weiter, der letzte Raum ist „Innerstes“. Einzelne Räume
lassen sich neu würfeln. Zustand nur im Modul wie bei der Beute.
„In Welt (privat) speichern“ legt einen Ort mit Zeilen „Feld:
Inhalt“ an; das Speichern reicht der Aufrufer als Funktion herein,
ortgen.js selbst kennt kein speicher.js. Die Listen in
`daten/orte-generator.js` sind öffentlich und allgemein gehalten.
Proben nur mit echten Fertigkeiten aus `daten/werte.js`.

## Pakete: vorbereitete Welteinträge (Kampagnenfiguren)

Spielleitung → Welt (privat) → „Vorbereitete Einträge einspielen“
liest eine .json-Datei `{ paket, eintraege: [{ art, titel, kurz,
text }] }` und legt daraus private Welteinträge in `sl` an (art aus
`WELT_ARTEN`, `reihe` hält die Reihenfolge, gleiche Art + Titel wird
übersprungen). **Solche Pakete gehören NIE ins Repo**: Kampagnenfiguren
tragen Spoiler, das Repo ist öffentlich. Das Cirrusheim-Paket liegt
bei der SL lokal (`cirrusheim-figuren-SL.json`, `cirrusheim-welt-SL.json`).
Personen und Kreaturen haben den Knopf „In die Szene“: legt einen NSC
mit `kurz` als Notiz auf dem Spieltisch an. Kreaturen (Art `kreatur`)
dürfen `stufe` (schwach/normal/stark/monster) tragen, dann kommen sie
mit Gegnerwerten (lp null = LP aus der Tabelle „Gegner“) und ihrer
Zeile „Besonderheit:“ in der Notiz. Welt (privat) filtert nach Art.
Darstellung (`weltKarteHtml()` in sl.js): Zeilen „Feld: Inhalt“ werden
zur Tabelle, Feldfarben nach `FELD_STIL` (rot = geheim, Messing =
Kampf, grün = ohne Töten, blau = vorlesen), Kreaturen mit Stufe zeigen
die Werte aus der Tabelle „Gegner“. Erneutes Einspielen sortiert
Einträge, die eine ältere App-Fassung als „Notiz“ abgelegt hat, in
ihre richtige Art um (Schlüssel Art + Titel, Text bleibt unangetastet).
Art und Stufe lassen sich auch unter „Ändern“ setzen.
**Fall mit Strängen** (Spielleitung → Fall): Ein Fall trägt neben
den fünf Wahrheitszeilen `abschnitte: [{ id, titel, hinweis, punkte:
[{ id, text, info, siehe: [Titel aus Welt (privat)], erledigt }] }]`
und optional `uhrFelder: [Text]` (eigene Uhr statt der vier
Standardfelder). Haken schreiben sofort, Texte ändert man pro
Abschnitt unter „Bearbeiten“, „Ergänzen“ hängt Punkte an. `siehe`
springt in Welt (privat), „Zurück zum Fall“ führt an dieselbe Stelle
zurück (`fallStraengeHtml()`/`weltEintragZeigen()` in sl.js). „Fall
aus Datei einspielen“ liest `{ ziel: 'fall', fall: {…} }`; gleicher
Titel aktualisiert nach Rückfrage und behält Haken (über die Punkt-ID),
selbst ergänzte Punkte, Festlegungen, Theorien und Uhr. Fall-Pakete
gehören wie alle SL-Pakete NIE ins Repo (`cirrusheim-akt1-fall-SL.json`
liegt bei der SL).
**Zum Vorlesen im Fall:** `vorlesen: [{ titel, text }]` im
Falldokument (und im Fall-Paket), ganz oben als große kursive
Pergamentkästen, „Bearbeiten“ schreibt erst bei „Fertig“. Für
Einstiegstexte wie Stadt und Fest.
**Tags und Weitergeben in Welt (privat):** Welteinträge tragen
optional `tags: [Text]` (Paket oder „Ändern“, Komma getrennt), z. B.
„Session 1“ für die Lore eines Abends; eine Tag-Leiste filtert.
„An einzelne geben“ legt Wissen nach Herkunft an (Sammlung `wissen`,
Herkunft = erster Tag) und merkt `verteiltAn` am Eintrag. Weitergeben,
Freigeben und Ins Weltbuch belegen den Text mit den Zeilen
„Spielertext:“ vor, sonst mit dem ganzen Text. Feld „Geben an:“ ist
ein eigener Kasten („Weitergeben an“), „Vorschlag:“ zählt als SL-Wissen.
Fall-Pakete dürfen `alterTitel: [Text]` tragen: Dann wird ein
umbenannter Fall wiedererkannt und behält Haken, Festlegungen und Uhr.
**Überarbeitete Pakete:** `ersetzen: true` überschreibt Text und
Kurztext gleichnamiger Einträge (Art + Titel), `entfernen: [{ art,
titel }]` löscht veraltete. Beides fragt vorher nach, weil eigene
Änderungen an diesen Einträgen verloren gehen. Ohne die Felder bleibt
vorhandener Text unangetastet. Das Paket der SL zu Akt 1
(`cirrusheim-akt1-SL.json`) nutzt das.

**Buchstil** (Abschnitt „BUCHSTIL“ in stil.css): Welt (privat) und
Weltbuch-Einträge sind `.buch-blatt` mit Symbol je Art (`ART_SYMBOL`
in sl.js), Untertitel, verjüngter Trennlinie `.buch-trenner` und
Werteblock `.blatt-werte`. `feldTextHtml()` macht aus „Feld: Inhalt“
Absätze „**Feld.** Inhalt“, farbige `.buch-kasten` für gestylte Felder
(Überschriften in `KASTEN_TITEL`, verweise.js) und bei vielen kurzen
Feldern eine Preisliste mit Punktlinie (`.buch-liste`). Alle
`.karte-kopf h2` stehen in Cinzel mit verjüngter Messinglinie.

**Stadtplan und Reittiere** (`stadtplan.js`, nur wenn das Set `ebenen`
hat, siehe `ebenenFuer()` in daten/sets.js): Umschalter „Einträge |
Stadtplan | Reittiere“ über Welt (privat). Der Plan stapelt die Ebenen
als Bänder und zeigt die Einträge als Knöpfe (`data-welt-zeige` springt
zur Karte). Ebene eines Eintrags: Feld `ebenen: [schluessel]` (Paket
oder Häkchen unter „Ändern“), sonst die Zeile „Ebene:“/„Wo:“ über die
`woerter` der Ebenen; `ueberall` ist ein eigenes Band. Einträge mit
`steckbrief: true` füllen den Kopf ihres Bandes. Reittiere = Kreaturen
mit Titel „Reittier …“ oder Zeile „Wer reitet:“; ihre Ställe sind Orte,
deren Text den Tiernamen nennt. Erneutes Einspielen ergänzt fehlende
`ebenen`. Pakete der SL: `cirrusheim-orte-SL.json` (Ebenen, Häuser,
Märkte, Ställe) kommt zu den beiden anderen dazu.

**Spielerpakete fürs Weltbuch:** Ein Paket mit `ziel: 'weltbuch'`
(Einträge mit `bereich`) landet nach einer Rückfrage direkt in
`geteilt` als `typ: 'welt'` (`weltbuchPaketEinspielen()` in sl.js),
gleicher Titel wird übersprungen. Nur reines Spielerwissen hinein. Einträge mit `typ: 'journal'` landen stattdessen im Journal (und damit in der Chronik „Alles“), z. B. die Chronik eines Abends.
Weltbuch und Welt (privat) zeichnen „Feld: Inhalt“-Zeilen mit
`feldTextHtml()` aus daten/verweise.js als Tabelle. Cirrusheim-Geld
(nur im Paket `cirrusheim-spielerwissen.json` der SL): Niete, Rad
(= 10 Nieten), Krone (= 10 Räder), Schein (= 10 Kronen); Startgeld
arm 2W6 Nieten, kommt zurecht 2W6 Räder, reich 2W6 Kronen. Der Bogen
hat dafür das Textfeld `geld` (charakter.js, Druckbogen, SL-Ansicht).

## SL ändert Charaktere (Spielleitung → Charaktere)

Jede Karte zeigt „Gespielt von …“ (aus `gruppe.mitglieder[besitzer]`).
LP, Stabilität, Schicksal per −/+ und Attribute/Fertigkeiten im Modus
„Werte ändern“ schreiben SOFORT einzelne Felder (Punktpfad
`attribute.koerper`), Texte über „Texte speichern“. Die Firestore-Regel
erlaubt der SL das schon. Grenze: Speichert ein Spieler danach seinen
Bogen mit ungespeicherten Änderungen, schreibt charakter.js das ganze
Dokument und überschreibt die SL-Änderung.

## Konto — Name, E-Mail, Passwort

`<dialog id="konto-dialog">` in spiel.html, erreichbar über „Konto“ in
der Kopfleiste und „Mein Konto“ auf der Rundenwahl (`kontoAufbauen()`
in app.js, Firebase-Teil in `Auth` in speicher.js). Der Name steht
dreifach: Auth-Profil, `nutzer/{uid}` und als Kopie in jeder Runde
unter `mitglieder.{uid}.name` — `Auth.nameAendern()` zieht alle mit.
Die Gruppen-Update-Regel erlaubt Mitgliedern dafür genau den eigenen
`mitglieder`-Eintrag ohne Rollenänderung. E-Mail läuft über
`verifyBeforeUpdateEmail` (gilt erst nach Klick auf den Link),
E-Mail und Passwort verlangen das aktuelle Passwort.

## Offene Punkte

- Bilder werden verlinkt, nicht hochgeladen (Firebase Storage bräuchte den Blaze-Tarif)
- Kein Sitzungsprotokoll für Würfe
- Ein Charakter pro Spieler in der Oberfläche
- Spielleitung nicht übertragbar
