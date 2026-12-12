/* ============================================================
   DATEN FÜR DEN ORT-GENERATOR (ortgen.js)
   ============================================================

   Raum, Haus, Firma, Lager, Dungeon: Die Gruppe geht durch eine Tür,
   die nicht vorbereitet war. Diese Listen liefern in einem Tipp,
   was die SL vorlesen kann (Sehen, Riechen, Hören), was man benutzen
   kann, was versteckt ist (mit SG) und wer da ist.

   Bewusst allgemein gehalten (Steampunk und Fantasy gemischt), damit
   es in jeder Runde passt. Die Datei ist ÖFFENTLICH: keine Spoiler,
   keine Geheimnisse einer Kampagne.

   Aufbau:
   - STIMMUNGEN: Schlüssel → Sinneseindrücke. „allgemein“ wird immer
     mit der gewählten Stimmung gemischt.
   - RAUM_ARTEN je Generator (raum, haus, firma, lager, dungeon)
   - Listen für Benutzbares, Verstecktes (mit SG), Leute
   - Kopfdaten je Generator (Haus-Art, Branche, Ware …)
   Sätze sind fertig zum Vorlesen: kurz, ohne Gedankenstriche.
   ============================================================ */

export const STIMMUNGEN = {
  allgemein: {
    name: 'Allgemein',
    sieht: [
      'Staub tanzt im Licht einer einzelnen Lampe.',
      'Auf dem Boden liegen Papiere, als hätte jemand sie fallen lassen.',
      'Ein Stuhl steht schief, ein zweiter liegt umgekippt daneben.',
      'An der Wand hängt ein Bild, das jemand umgedreht hat.',
      'Eine Uhr an der Wand ist stehen geblieben.',
      'In der Ecke stapeln sich Kisten bis fast an die Decke.',
      'Auf dem Tisch stehen zwei Tassen, eine noch halb voll.',
      'Rohre laufen an der Decke entlang und tropfen an einer Stelle.',
      'Ein Vorhang bewegt sich, obwohl kein Fenster offen ist.',
      'Kratzspuren am Boden führen zu einem schweren Schrank.'
    ],
    riecht: ['Staub und altem Papier', 'Lampenöl', 'kaltem Rauch', 'Seife und nasser Wolle', 'Metall und Maschinenöl', 'gekochtem Kohl', 'Tinte', 'feuchtem Holz'],
    hoert: [
      'Irgendwo tickt eine Uhr, zu laut.',
      'Die Dielen knarren bei jedem Schritt.',
      'Aus einem Rohr kommt ein leises Gluckern.',
      'Draußen bellt ein Hund, dann ist es still.',
      'Etwas summt, gleichmäßig wie eine Maschine.',
      'Es ist so still, dass man den eigenen Atem hört.'
    ]
  },
  reich: {
    name: 'Reich und vornehm',
    sieht: [
      'Teppiche, so dick, dass die Schritte darin versinken.',
      'Ein Kronleuchter aus geschliffenem Glas wirft Lichtflecken an die Wand.',
      'Ölgemälde von strengen Vorfahren schauen auf euch herab.',
      'Auf einem Beistelltisch steht eine Schale mit Früchten, die niemand isst.',
      'Alles glänzt, als würde hier stündlich poliert.',
      'Ein Grammophon mit goldenem Trichter, die Nadel steht noch auf der Platte.'
    ],
    riecht: ['Bienenwachs und Politur', 'Rosen aus dem Glashaus', 'teurem Tabak', 'Parfum', 'frisch gebügelter Wäsche', 'Zitronen'],
    hoert: [
      'Leise Kammermusik aus einem anderen Zimmer.',
      'Ein Diener räuspert sich irgendwo im Flur.',
      'Das Ticken einer Standuhr, schwer und langsam.',
      'Gläser klirren, gedämpftes Lachen.'
    ]
  },
  arm: {
    name: 'Arm und eng',
    sieht: [
      'Wäsche hängt an einer Leine quer durch den Raum.',
      'Die Tapete löst sich in langen Streifen.',
      'Ein Eimer fängt Wasser auf, das von der Decke tropft.',
      'Drei Matratzen liegen nebeneinander auf dem Boden.',
      'Ein kleiner Ofen glüht, daneben ein Haufen Kohlenstaub.',
      'Kinderzeichnungen sind mit Nägeln an die Wand geheftet.'
    ],
    riecht: ['Ruß und Kohle', 'Schimmel', 'dünner Suppe', 'nassem Hund', 'Rauch aus dem Ofen', 'zu vielen Menschen'],
    hoert: [
      'Durch die dünne Wand hört man Nachbarn streiten.',
      'Ein Säugling weint, dann singt jemand leise.',
      'Die Schichtglocke einer Fabrik dröhnt in der Ferne.',
      'Wind pfeift durch eine Ritze im Fenster.'
    ]
  },
  unheimlich: {
    name: 'Unheimlich',
    sieht: [
      'Die Spiegel sind mit Tüchern verhängt.',
      'Auf dem Boden ist ein Kreis aus Salz gestreut, an einer Stelle unterbrochen.',
      'Kerzen sind heruntergebrannt, das Wachs ist noch warm.',
      'Im Staub sind Fußspuren, die mitten im Raum aufhören.',
      'Eine Puppe sitzt auf einem Stuhl und schaut zur Tür.',
      'Die Schatten in der Ecke sind dunkler, als sie sein dürften.'
    ],
    riecht: ['Moder und Erde', 'verbrannten Haaren', 'süßlich, wie welke Blumen', 'Eisen, wie Blut', 'nichts, gar nichts, und das ist seltsam'],
    hoert: [
      'Ein Kratzen hinter der Wand. Dann nichts.',
      'Ein Flüstern, das verstummt, sobald man hinhört.',
      'Irgendwo tropft es, im Takt eines Herzschlags.',
      'Eine Spieluhr spielt drei Töne und bricht ab.'
    ]
  }
};

export const RAUM_ARTEN = {
  raum: ['Flur', 'Treppenhaus', 'Hinterzimmer', 'Kammer', 'Saal', 'Büro', 'Werkstatt', 'Keller', 'Dachboden', 'Küche', 'Schlafkammer', 'Waschraum', 'Abstellraum', 'Wartezimmer', 'Gewächshaus', 'Kesselraum'],
  haus: ['Diele', 'Küche', 'Salon', 'Esszimmer', 'Schlafzimmer', 'Kinderzimmer', 'Arbeitszimmer', 'Bibliothek', 'Bad', 'Dachboden', 'Keller', 'Speisekammer', 'Dienstbotenkammer', 'Wintergarten', 'Abstellkammer'],
  firma: ['Empfang mit Tresen', 'Kontor mit Schreibpulten', 'Werkhalle', 'Lager', 'Büro der Chefin', 'Büro des Chefs', 'Labor', 'Kantine', 'Umkleide', 'Kesselraum', 'Laderampe', 'Musterzimmer', 'Archiv', 'Konferenzraum'],
  lager: ['Laderampe', 'Regalgang', 'Kühlraum', 'Wachstube', 'Büro des Lagermeisters', 'Verschlag mit Gittertür', 'Halle mit Flaschenzug', 'Keller unter dem Lager', 'Hof mit Wagen', 'Dachboden mit Säcken'],
  dungeon: ['Eingangshalle', 'enger Gang', 'eingestürzte Kammer', 'Zisterne', 'Gruft', 'Maschinenraum', 'Wachraum', 'Schacht', 'Kapelle', 'Lagerraum', 'Höhle', 'Brücke über einem Abgrund', 'überflutete Halle', 'Kammer mit Zahnrädern', 'Schlafstätte', 'Werkstatt']
};

export const BENUTZBAR = [
  'ein schwerer Kerzenleuchter, gut als Waffe',
  'ein Seil, aufgerollt an einem Haken',
  'eine Laterne mit etwas Öl',
  'ein Brecheisen hinter der Tür',
  'ein Schrank, groß genug, um sich darin zu verstecken',
  'ein Fenster, durch das man auf ein Dach kommt',
  'ein Kamin, in dem man hochklettern kann',
  'ein Werkzeugkasten',
  'eine Glocke, die man läuten kann',
  'ein Flaschenzug an der Decke',
  'ein Notizbuch mit Terminen',
  'eine Flasche starker Schnaps',
  'ein Schlüsselbund an einem Nagel',
  'ein Speiseaufzug zum nächsten Stockwerk',
  'ein Dampfventil, das man aufdrehen kann'
];

/* { text, sg, probe } */
export const VERSTECKT = [
  { text: 'ein Brief unter einer losen Diele', probe: 'Wahrnehmung + Ermittlung', sg: 15 },
  { text: 'ein Geheimfach im Schreibtisch', probe: 'Wahrnehmung + Ermittlung', sg: 15 },
  { text: 'Geld in einer Teedose', probe: 'Wahrnehmung + Ermittlung', sg: 10 },
  { text: 'eine Tür hinter einem Regal', probe: 'Wahrnehmung + Ermittlung', sg: 20 },
  { text: 'ein Schlüssel, mit Wachs unter die Tischplatte geklebt', probe: 'Wahrnehmung + Ermittlung', sg: 15 },
  { text: 'Kratzer am Boden, dort wurde etwas Schweres verschoben', probe: 'Wahrnehmung + Ermittlung', sg: 10 },
  { text: 'ein Guckloch in der Wand zum Nebenraum', probe: 'Wahrnehmung + Ermittlung', sg: 15 },
  { text: 'ein Tresor hinter einem Bild', probe: 'Geschick + Fingerfertigkeit', sg: 20 },
  { text: 'ein Tagebuch mit herausgerissenen Seiten', probe: 'Wahrnehmung + Ermittlung', sg: 10 },
  { text: 'ein Sprachrohr, durch das jemand mithört', probe: 'Wahrnehmung + Ermittlung', sg: 15 },
  { text: 'eine Schrift mit seltsamen Zeichen, eingenäht in ein Kissen', probe: 'Wahrnehmung + Ermittlung', sg: 20 },
  { text: 'ein Fläschchen ohne Etikett im Ofenrohr', probe: 'Wahrnehmung + Ermittlung', sg: 15 }
];

export const WER_DA = [
  'niemand. Noch nicht.',
  'eine Katze, die euch genau beobachtet',
  'ein Dienstbote, der so tut, als hätte er nichts gesehen',
  'ein Kind, das sich versteckt',
  'zwei Leute, die sofort aufhören zu reden',
  'jemand schläft, schnarchend',
  'ein alter Mann, der Selbstgespräche führt',
  'eine Wache, gelangweilt, mit Zeitung',
  'eine Frau, die gerade etwas einsteckt',
  'eine geweckte Maschine, die vor sich hin brummt',
  'ein Hausgeist, der mitsummt'
];

export const STIMMT_NICHT = [
  'Ein Stuhl ist noch warm.',
  'Das Fenster ist von innen verriegelt, aber die Tür war offen.',
  'Jemand hat hier vor kurzem geputzt. Nur hier.',
  'Ein Bild hängt schief, die Wand dahinter ist heller.',
  'Auf dem Tisch ist für drei gedeckt, aber nur zwei Stühle stehen da.',
  'Die Uhren im Raum zeigen alle eine andere Zeit.',
  'Ein Geruch passt nicht hierher.',
  'Der Hund im Hof bellt nicht. Er hat immer gebellt.'
];

/* ---------- Haus ---------- */
export const HAUS = {
  arten: ['schmales Stadthaus mit vier Stockwerken', 'Reihenhaus mit Werkstatt im Erdgeschoss', 'Villa mit Glashaus', 'Hütte, an Seilen aufgehängt', 'Mietskaserne mit einem Hof voller Wäsche', 'alter Wehrturm, zum Wohnhaus umgebaut', 'Hausboot an einer Ankerkette', 'Witwenhaus mit verhängten Fenstern'],
  fassade: [
    'Die Fassade ist frisch gestrichen. Nur ein Fenster oben ist zugenagelt.',
    'Efeu wächst über die Tür, das Messingschild ist blind geworden.',
    'Aus allen Schornsteinen raucht es, obwohl es warm ist.',
    'Vor der Tür stehen leere Milchflaschen, eine Woche alt.',
    'Ein Wappen über dem Eingang ist abgeschlagen worden.',
    'Die Klingel ist eine kleine Maschine, die nach dem Namen fragt.'
  ],
  bewohner: ['eine Witwe mit drei Katzen', 'ein Erfinder, der nie schläft', 'eine Familie mit zu vielen Kindern', 'ein Händler, der selten da ist', 'zwei Schwestern, die nicht miteinander reden', 'ein pensionierter Wachmann', 'eine Wahrsagerin', 'ein junges Paar mit Schulden', 'ein Arzt, der nachts Besuch bekommt'],
  geheimnis: ['Im Keller wohnt jemand, von dem keiner weiß.', 'Das Haus ist bis unters Dach verpfändet.', 'Hier wird nachts etwas gebrannt, das nicht erlaubt ist.', 'Ein Zimmer ist seit Jahren verschlossen.', 'Unter dem Haus führt ein alter Gang zum Nachbarhaus.', 'Die Hausherrin ist ein Wesen und hält es geheim.', 'Hier wurde einmal ein Verbrechen vertuscht.', 'Im Garten liegt etwas vergraben.']
};

/* ---------- Firma ---------- */
export const FIRMA = {
  namen: ['Brenner', 'Kessler', 'Hofmann', 'Lindqvist', 'Ambros', 'Feldhaus', 'Morgenstern', 'Rabe', 'Silbermann', 'Wendt', 'Zahnfeld', 'Quast'],
  zusatz: ['& Söhne', '& Töchter', 'und Partner', 'Gebrüder', 'Witwe', 'Erben', '& Co.'],
  branchen: [
    { name: 'Uhrmacherei', ware: 'Uhren und Zeitzünder' },
    { name: 'Dampfkesselbau', ware: 'Kessel und Ventile' },
    { name: 'Druckerei', ware: 'Zeitungen, Flugblätter, Ausweise' },
    { name: 'Apotheke', ware: 'Pulver, Tinkturen, Gifte' },
    { name: 'Spedition', ware: 'Kisten, deren Inhalt keiner kennt' },
    { name: 'Schneiderei', ware: 'Uniformen und Abendkleider' },
    { name: 'Brauerei', ware: 'Bier und schlechten Schnaps' },
    { name: 'Glasbläserei', ware: 'Linsen, Flaschen, Laternen' },
    { name: 'Versicherung', ware: 'Versprechen' },
    { name: 'Luftschiffwerft', ware: 'Ballonhüllen und Gondeln' },
    { name: 'Bank', ware: 'Kredite und Schließfächer' },
    { name: 'Automatenbau', ware: 'mechanische Diener' }
  ],
  chef: ['geizig, zählt jede Münze zweimal', 'freundlich, aber hört nie zu', 'jung, hat die Firma gerade geerbt', 'alt, will nicht aufhören', 'nervös, schaut ständig zur Tür', 'eiskalt und sehr höflich', 'laut, lacht über eigene Witze'],
  geheimnis: ['Die Bücher sind gefälscht.', 'Ein Teil der Ware ist gestohlen.', 'Die Arbeiter werden seit drei Monaten nicht bezahlt.', 'Ein Konkurrent hat einen Spion eingeschleust.', 'Im Keller wird etwas Verbotenes hergestellt.', 'Die Firma gehört in Wahrheit jemand anderem.', 'Es gab einen Unfall, der vertuscht wurde.', 'Ein Mitarbeiter verkauft Geheimnisse.'],
  sicherung: ['ein Nachtwächter mit Hund', 'Schlösser überall (Geschick + Fingerfertigkeit 15)', 'eine Alarmglocke an jeder Tür', 'zwei Wachen, bestechlich', 'ein Wachautomat, der Runden dreht', 'fast keine, die Tür klemmt nur']
};

/* ---------- Lager ---------- */
export const LAGER = {
  arten: ['Lagerhalle am Hafen', 'Kohlenlager', 'Zolllager', 'Speicher mit fünf Böden', 'Lagerkeller unter einer Kneipe', 'umgebaute Kapelle', 'Lagerplatz unter freiem Himmel mit Zaun', 'Kühlhaus'],
  waren: ['Kohle und Koks', 'Tee und Gewürze', 'Wein in Fässern', 'Ersatzteile für Maschinen', 'Stoffballen', 'beschlagnahmte Ware der Wache', 'Möbel aus einer Haushaltsauflösung', 'Kisten mit der Aufschrift „Zerbrechlich“', 'Munition', 'Eis in Stroh', 'Getreide', 'Waren ohne Papiere'],
  sicherung: ['ein alter Wächter, schläft nach Mitternacht', 'Hunde im Hof', 'ein Gittertor mit Kette', 'Zollbeamte mit Stempel', 'eine Bande, die das Lager „beschützt“', 'ein Wachautomat mit Laterne'],
  besonderheit: ['Eine Kiste bewegt sich.', 'Ein Regal ist leer geräumt, frisch.', 'Die Lieferscheine passen nicht zur Ware.', 'Im Lager wohnt heimlich jemand.', 'Ratten. Sehr viele Ratten.', 'Ein Kran hängt mit Last über dem Gang.', 'Eine Ladung soll heute Nacht abgeholt werden.']
};

/* ---------- Dungeon ---------- */
export const DUNGEON = {
  frueher: ['eine alte Zisterne', 'eine verlassene Fabrik', 'eine Gruft unter einer Kirche', 'ein Schmugglertunnel', 'ein stillgelegter Schacht', 'ein Labor, das ausgebrannt ist', 'eine Festung aus alten Zeiten', 'ein Kanal, der zugemauert wurde', 'ein Bergwerk', 'ein Gefängnis'],
  jetzt: ['eine Schmugglerbande', 'ein Kult mit Kerzen und Kutten', 'Ratten, groß wie Hunde', 'eine verrückt gewordene Maschine', 'ein Wesen, das niemand stören soll', 'Flüchtlinge, die sich verstecken', 'Geister der früheren Bewohner', 'eine Hexe und ihre Gehilfen', 'niemand mehr, nur Fallen'],
  herz: ['eine Schatzkammer', 'ein Altar mit einer verbotenen Schrift', 'eine Maschine, die nicht ausgehen darf', 'ein Gefangener', 'ein Tor nach unten', 'das Lager der Bande', 'ein Grab, das nicht zu bleiben scheint', 'eine Werkstatt voller Pläne'],
  gaenge: ['ein enger Gang', 'eine Tür, verschlossen (Geschick + Fingerfertigkeit 15)', 'eine Leiter nach unten', 'ein Schacht nach oben (Körper + Athletik 15)', 'eine Geheimtür (Wahrnehmung + Ermittlung 20)', 'eine eingestürzte Stelle zum Durchkriechen', 'eine Treppe, glitschig', 'ein Gitter, rostig (Körper + Athletik 15)'],
  // Was in einem Raum ist (gewichtet)
  inhalt: { leer: 3, falle: 2, raetsel: 1, gegner: 2, schatz: 1, hinweis: 2 },
  fallen: [
    { text: 'Eine Bodenplatte gibt nach, Pfeile aus der Wand', probe: 'Geschick + Athletik 15', folge: '1W6 Schaden' },
    { text: 'Ein Netz fällt von der Decke', probe: 'Geschick + Athletik 15', folge: 'gefangen, Körper + Athletik 15 zum Befreien' },
    { text: 'Dampf schießt aus einem Rohr', probe: 'Geschick + Athletik 15', folge: '1W8 Schaden (Dampf)' },
    { text: 'Der Boden ist morsch, darunter ein Loch', probe: 'Wahrnehmung + Ermittlung 15', folge: 'Sturz, 2W6 Schaden' },
    { text: 'Ein Stolperdraht an einer Glocke', probe: 'Wahrnehmung + Ermittlung 15', folge: 'alles in der Nähe ist gewarnt' },
    { text: 'Giftiger Staub in einer Truhe', probe: 'Körper + Widerstand 15', folge: 'Nachteil auf alles für eine Stunde' },
    { text: 'Die Tür schließt sich hinter euch, Wasser steigt', probe: 'Verstand + Technik 15', folge: 'jede Runde 1 LP, bis jemand den Hebel findet' }
  ],
  raetsel: [
    { text: 'Drei Hebel, aber nur eine Reihenfolge öffnet die Tür. An der Wand: „Erst das Wasser, dann das Feuer, dann der Wind.“', loesung: 'Die Hebel tragen Zeichen. Reihenfolge wie im Spruch.' },
    { text: 'Eine Tür mit vier Zahlenrädern. Darüber: „So viele Stufen, wie ihr herabgestiegen seid.“', loesung: 'Die Stufen der Treppe zählen. Wer nicht gezählt hat, muss zurück.' },
    { text: 'Eine Statue hält eine leere Waagschale.', loesung: 'Etwas Schweres hineinlegen, dann gleitet eine Wand zur Seite.' },
    { text: 'Ein Mosaik am Boden, ein Stein fehlt. Der fehlende Stein liegt in einem anderen Raum.', loesung: 'Den Stein holen und einsetzen.' },
    { text: 'Eine Orgel mit fünf Tasten. Ein Notenblatt an der Wand, halb verbrannt.', loesung: 'Die lesbaren Töne spielen, der Rest ergibt sich (Verstand + Wissen 15 hilft).' },
    { text: 'Spiegel an den Wänden. Nur in einem steht ihr nicht.', loesung: 'Der Spiegel ohne Spiegelbild ist eine Tür.' }
  ],
  gegner: ['Normal · Wachautomat mit Laterne', 'Schwach · Riesenratten (Trupp)', 'Normal · Kultist mit Dolch', 'Stark · Rostgolem', 'Normal · hungriger Schatten', 'Schwach · Schmuggler, der lieber flieht', 'Stark · Wächter in alter Rüstung', 'Monster · etwas, das im Wasser lebt', 'Normal · Spinne so groß wie ein Hund', 'Stark · die Anführerin der Bande'],
  hinweise: ['Kreidepfeile an der Wand, alle zeigen tiefer hinein.', 'Ein Tagebuch des letzten Besuchers, die letzte Seite unvollendet.', 'Frische Fußspuren von mehreren Leuten.', 'Eine Karte, in Wachs geritzt, mit einem Kreuz.', 'Ein Geräusch von unten, gleichmäßig.', 'Eine Warnung, in die Tür gekratzt: „Nicht weiter.“'],
  schatz: ['eine Kiste (Beute-Generator: Kiste)', 'ein Tresor (Beute-Generator: Tresor)', 'ein Toter mit Taschen (Beute-Generator: Besiegte)', 'ein Regal mit Gerümpel (Beute-Generator: Raum)']
};
