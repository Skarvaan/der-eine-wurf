/* ============================================================
   BEUTE „CIRRUSHEIM“ — Daten für den Beute-Generator der SL
   ============================================================

   Gehört zum Tabellen-Set „Cirrusheim“ (siehe daten/sets.js) und
   wird von beute.js gelesen. Die SL wählt, WIE gelootet wird
   (ARTEN) und wie wertvoll der Ort ist (STUFEN); der Generator
   zieht daraus passende Funde.

   ACHTUNG, ÖFFENTLICH wie alle Set-Dateien: nur allgemein
   Bekanntes, keine Spoiler, keine Wahrheiten über Fälle. Papiere
   und Kuriositäten sind Aufhänger, die die SL selbst füllt.

   Aufbau
     STUFEN   Seltenheit von Plunder bis Sehr selten. sg = wie stark
              die Stufe den SG der Probe verschiebt.
     ARTEN    Wie gelootet wird. Probe(n) und Grund-SG stehen NUR in
              der SL-Ansicht über dem Generator. menge ist ein
              Würfelausdruck (1, 1W3, 1W4 …). gewichte sagt, aus
              welchen Kategorien die Funde bevorzugt kommen.
     FUNDE    Kategorie → Stufe → Liste. Leere Stufen sind erlaubt,
              beute.js weicht dann auf die nächste Stufe aus.
     AUFFAELLIG  Ein Detail, das an einem Fund hängt (Spur, Haken).

   Regeln dahinter (Regelwerk): SG 10 leicht, 15 normal, 20 schwer,
   25 sehr schwer. Geld gibt es ohne Preisliste, nur als „wie lange
   reicht das“. Waffenarten und Elemente wie im Kapitel Kampf.
   ============================================================ */

export const STUFEN = [
  { schluessel: 'plunder',     name: 'Plunder',     sg: -5, hinweis: 'Geflecht, Bettler, Schrott, Taschen von Tagelöhnern' },
  { schluessel: 'gewoehnlich', name: 'Gewöhnlich',  sg: 0,  hinweis: 'Gewerk, Arbeiter, Wachleute, normale Wohnungen' },
  { schluessel: 'gut',         name: 'Gut',         sg: 0,  hinweis: 'Galerien, Händler, Offiziere, Kontore' },
  { schluessel: 'selten',      name: 'Selten',      sg: 5,  hinweis: 'Krone, Gildenmeister, Tresore, Labore der Akademie' },
  { schluessel: 'sehrSelten',  name: 'Sehr selten', sg: 10, hinweis: 'Ratsfamilien, verschlossene Sammlungen. Höchstens einmal pro Abenteuer.' }
];

export const KATEGORIEN = {
  geld: 'Geld', kram: 'Kram', wertsache: 'Wertsache', ausruestung: 'Ausrüstung',
  papier: 'Papiere', mittel: 'Verbrauchbar', teile: 'Maschinenteile', kurios: 'Kurios'
};

export const ARTEN = [
  {
    schluessel: 'taschen',
    name: 'Taschendiebstahl',
    proben: ['Geschick + Fingerfertigkeit'],
    sg: 15,
    vorteil: 'Gedränge, Schichtwechsel, jemand lenkt ab',
    nachteil: 'wachsames Ziel, Blaue Röcke in der Nähe, Handschuhe an',
    menge: '1',
    preis: 'Das Ziel merkt kurz darauf, dass etwas fehlt, und sieht sich um.',
    misserfolg: 'Erwischt. Eine Hand am Handgelenk, jemand ruft nach den Blauen Röcken.',
    gewichte: { geld: 4, kram: 3, papier: 2, wertsache: 1, mittel: 1 }
  },
  {
    schluessel: 'besiegte',
    name: 'Besiegte durchsuchen',
    proben: ['Wahrnehmung + Ermittlung'],
    sg: 10,
    vorteil: 'genug Zeit, ruhige Umgebung',
    nachteil: 'der Kampf ist noch nicht ganz vorbei, Dunkelheit, Dampf',
    menge: '1W3',
    preis: 'Es dauert. Jemand kommt um die Ecke, oder ein Besiegter kommt zu sich.',
    misserfolg: 'Nur das Offensichtliche: die Waffe und etwas Kleingeld (Plunder). Das Versteckte bleibt verborgen.',
    gewichte: { ausruestung: 3, geld: 2, kram: 2, mittel: 2, papier: 1 }
  },
  {
    schluessel: 'kiste',
    name: 'Kiste, Truhe, Koffer',
    proben: ['Geschick + Fingerfertigkeit (Schloss knacken, leise)', 'Körper + Athletik (aufbrechen, laut)'],
    sg: 15,
    vorteil: 'Dietriche oder Brecheisen dabei',
    nachteil: 'ohne Werkzeug, in Eile',
    menge: '1W4',
    preis: 'Es kracht laut, oder der Dietrich bricht im Schloss ab.',
    misserfolg: 'Das Schloss klemmt. Aufbrechen geht noch, aber das hört man.',
    gewichte: { geld: 2, kram: 2, wertsache: 2, ausruestung: 2, mittel: 1, papier: 1 }
  },
  {
    schluessel: 'tresor',
    name: 'Tresor, Geldkassette',
    proben: ['Verstand + Technik (Mechanik verstehen)', 'Wahrnehmung + Fingerfertigkeit (Zahlenschloss abhören)'],
    sg: 20,
    vorteil: 'Werkzeug einer Uhrmacherin, Zeit ohne Störung',
    nachteil: 'ohne Werkzeug, Geräusche ringsum',
    menge: '1W3',
    preis: 'Es dauert eine Ewigkeit, oder irgendwo schlägt verspätet ein Alarm an.',
    misserfolg: 'Der Mechanismus sperrt. Heute geht hier nichts mehr auf, und jemand wird es merken.',
    gewichte: { geld: 4, wertsache: 3, papier: 3 }
  },
  {
    schluessel: 'raum',
    name: 'Zimmer, Wohnung, Büro',
    proben: ['Wahrnehmung + Ermittlung'],
    sg: 15,
    vorteil: 'man weiß, wonach man sucht',
    nachteil: 'nur Minuten Zeit, Bewohner in der Nähe',
    menge: '1W4',
    preis: 'Spuren bleiben: Unordnung, ein umgekippter Stuhl. Wer zurückkommt, weiß Bescheid.',
    misserfolg: 'Nichts Brauchbares, und draußen auf der Treppe sind Schritte.',
    gewichte: { kram: 3, papier: 2, wertsache: 2, geld: 1, mittel: 1, kurios: 1 }
  },
  {
    schluessel: 'lager',
    name: 'Werkstatt, Lager, Fracht',
    proben: ['Verstand + Handwerk (erkennen, was etwas wert ist)'],
    sg: 15,
    vorteil: 'jemand aus dem Gewerk ist dabei',
    nachteil: 'Dunkelheit, alles in Kisten ohne Aufschrift',
    menge: '1W6',
    preis: 'Das Beste ist schwer oder sperrig. Wer es trägt, kann nicht rennen.',
    misserfolg: 'Ein Haufen wertloses Zeug, und ein Wächter oder Hund ist aufgewacht.',
    gewichte: { ausruestung: 3, teile: 3, kram: 2, mittel: 1 }
  },
  {
    schluessel: 'maschine',
    name: 'Maschine ausschlachten',
    proben: ['Verstand + Technik'],
    sg: 15,
    vorteil: 'Werkzeug, die Maschine ist abgeschaltet',
    nachteil: 'die Maschine läuft noch, Dampf unter Druck',
    menge: '1W3',
    preis: 'Ein Teil geht dabei kaputt, oder heißer Dampf zischt heraus (1W6 Schaden).',
    misserfolg: 'Nur Schrott. Ist die Maschine geweckt, nimmt sie das sehr persönlich.',
    gewichte: { teile: 5, ausruestung: 1, kurios: 1 }
  },
  {
    schluessel: 'strandgut',
    name: 'Strandgut fischen',
    proben: ['Wahrnehmung + Überleben (Haken, Netz, Geduld)'],
    sg: 15,
    vorteil: 'Netz der Netzfischer, Nebel zieht gerade ab',
    nachteil: 'Wind, Nacht, kein Halt an der Kante',
    menge: '1',
    preis: 'Der Haken zieht nach unten: Geschick + Athletik gegen 15, sonst hängt jemand über der Kante.',
    misserfolg: 'Das Netz kommt leer hoch, oder mit etwas, das niemand haben will.',
    gewichte: { kurios: 5, kram: 2, wertsache: 1, teile: 1 }
  }
];

export const FUNDE = {

  geld: {
    plunder: ['ein paar Kupfermünzen, reicht für einen Kaffee', 'Pfandmarken vom Flaschenmarkt, zusammen eine Suppe',
      'eine angebohrte Münze, als Glücksbringer getragen', 'Wechselgeld, eingeknotet in ein Taschentuch'],
    gewoehnlich: ['eine Handvoll Münzen, reicht für Essen und ein Bett', 'eine Lohntüte einer Gewerkschicht, noch zugeklebt',
      'ein Bündel Fahrmarken für den Paternoster', 'ein paar Scheine, mit Ruß verschmiert'],
    gut: ['ein Bündel Scheine, eine Woche gut leben', 'eine Geldbörse aus Krokodilleder, gut gefüllt',
      'Wettscheine vom Luftschiffrennen, einer davon gewinnt', 'Silbermünzen in einer Zigarrenkiste'],
    selten: ['eine volle Geldkassette, ein Monat ohne Sorgen', 'ein Wechsel einer Bank aus den Galerien, einlösbar',
      'Goldmünzen, eingenäht in einen Mantelsaum', 'ein Umschlag mit Bestechungsgeld, sauber gezählt'],
    sehrSelten: ['genug Geld, um eine Ebene höher zu ziehen', 'Anteilsscheine an einem Luftschiff, auf den Inhaber ausgestellt',
      'ein Säckchen Goldbarren, klein wie Zuckerwürfel', 'die Monatskasse eines Gildenhauses']
  },

  kram: {
    plunder: ['ein abgebrochener Kamm', 'ein Knopf von einer Uniform der Blauen Röcke', 'eine halbe Wurst in Zeitungspapier',
      'Streichhölzer, drei davon trocken', 'ein Bleistiftstummel', 'eine Schnur mit vielen Knoten', 'ein Zuckerstück mit Fusseln',
      'ein Fahrschein von gestern'],
    gewoehnlich: ['eine Blechdose Tabak', 'ein Taschenmesser mit Korkenzieher', 'eine Feldflasche Kaffee, noch warm',
      'eine Schutzbrille mit Rußrändern', 'ein Taschenspiegel', 'ein Kartenspiel, ein Ass fehlt', 'eine Kerze und Zunder',
      'Handschuhe aus Ziegenleder'],
    gut: ['ein Feuerzeug aus Messing mit Gravur', 'ein Opernglas', 'ein Seidenschal aus der Krone', 'eine Kurbellampe',
      'eine Thermosflasche aus der Akademie', 'ein Rasiermesser mit Perlmuttgriff'],
    selten: ['ein Fotoapparat im Taschenformat', 'ein ausziehbares Fernrohr, sehr scharf', 'Parfum aus dem Glashaus, nach Zitronen',
      'eine Spieldose, die ein Wiegenlied spielt'],
    sehrSelten: ['ein Phonograph mit einer Walze, auf der jemand spricht', 'ein Kompass vom Luftschiffhafen mit Höhenmesser',
      'ein Mantel, der nie nass wird']
  },

  wertsache: {
    plunder: ['ein Blechring, vergoldet, die Farbe blättert', 'eine Brosche mit Glassteinen', 'eine Taschenuhr ohne Zeiger'],
    gewoehnlich: ['ein Ehering aus Silber', 'eine Taschenuhr, die nachgeht', 'Manschettenknöpfe aus Perlmutt', 'ein Medaillon mit einer Haarlocke'],
    gut: ['eine goldene Taschenuhr mit Monogramm', 'Ohrringe mit echten Granaten', 'eine Krawattennadel mit Perle',
      'ein silbernes Zigarettenetui'],
    selten: ['ein Siegelring einer Ratsfamilie', 'eine Perlenkette aus der Krone', 'ein Orden für Verdienste am Luftschiffbau',
      'eine Schatulle mit Saphiren'],
    sehrSelten: ['ein Diadem, das auf dem letzten Ratsball vermisst wurde', 'eine Taschenuhr, die nicht tickt, sondern summt',
      'ein goldenes Ei mit einem Uhrwerk darin', 'ein Rubin, so groß wie eine Walnuss']
  },

  ausruestung: {
    plunder: ['ein verbogener Dietrich', 'ein Schraubenschlüssel, der nirgends passt', 'ein Kettenglied als Schlagring (leicht, wackelt)',
      'zehn Schritt Seil, ausgefranst'],
    gewoehnlich: ['ein Satz Dietriche', 'ein Kletterseil mit Haken', 'ein Nietenhammer (leicht)', 'ein Klappmesser (leicht)',
      'eine Schleuder mit Muttern (leicht)', 'ein Brecheisen'],
    gut: ['ein Taschenrevolver mit sechs Schuss (leicht)', 'ein Säbel der Blauen Röcke (mittel)',
      'die Werkzeugrolle einer Uhrmacherin (Vorteil bei feiner Mechanik)', 'eine Lederweste mit Platten (leichte Rüstung)',
      'Steigeisen und Gurte zum Klettern an Kränen'],
    selten: ['ein Dienstrevolver mit Munition (mittel)', 'eine Federarmbrust, sehr leise (mittel)', 'ein Funkenstab (Elektro, 3 Ladungen)',
      'ein Brustpanzer aus Kesselblech (mittlere Rüstung)', 'ein Generalschlüssel für Paternosterkabinen'],
    sehrSelten: ['eine Dampflanze aus dem Kesselhaus (Dampf, voll geladen)', 'ein Galvanikhandschuh aus der Akademie (Elektro)',
      'ein Rucksack mit Fallschirm', 'das Jagdgewehr eines Kapitäns mit Zielfernrohr (schwer)']
  },

  papier: {
    plunder: ['ein Zettel mit einer Einkaufsliste', 'eine Seite aus dem Höhenboten, Kreuzworträtsel halb gelöst',
      'ein Pfandschein über einen Wintermantel', 'eine Postkarte vom Wolkenmeer, nie abgeschickt'],
    gewoehnlich: ['ein Schuldschein über eine kleine Summe', 'ein Liebesbrief ohne Unterschrift',
      'ein Schichtplan, ein Name ist eingekreist', 'eine Eintrittskarte für die Oper, morgen Abend'],
    gut: ['ein Passierschein für die Galerien', 'ein Notizbuch voller Zahlen, die keine Preise sind',
      'eine Fotografie mit Namen auf der Rückseite', 'der Bauplan einer kleinen Maschine'],
    selten: ['ein echter Duldungsschein, auf einen anderen Namen', 'ein Passierschein für alle Ebenen',
      'ein Schlüssel und ein Zettel mit einer Adresse', 'Briefe, die jemanden erpressbar machen'],
    sehrSelten: ['eine Seite aus einer verbotenen Schrift', 'blanko gesiegelte Papiere mit Ratssiegel',
      'eine Skizze von Wegen unter der Kante']
  },

  mittel: {
    plunder: ['Kautabak', 'ein Fläschchen Hustensaft, fast leer', 'Lampenöl in einer Bierflasche', 'eine Rolle Verband, nicht ganz sauber'],
    gewoehnlich: ['Riechsalz (weckt jemanden am Boden mit 1 LP, einmal)', 'ein Flachmann Kornbrand',
      'Verbandszeug (Vorteil beim Versorgen, einmal)', 'Pastillen gegen Rußhusten', 'wasserfeste Zündhölzer'],
    gut: ['Heiltinktur aus der Apotheke (1W6 LP, einmal)', 'Wachbleibe-Pastillen (eine Nacht ohne Schlaf, ohne Nachteil)',
      'eine Rauchkerze (wie Dampf: alle in Nah sehen nichts)', 'ein Brandsatz aus Lampenöl (Feuer, einmal)'],
    selten: ['eine Phiole Flüssigluft (Kälte, einmal)', 'Nervenwasser aus der Akademie (1W6 Stabilität, einmal)',
      'eine Blitzbirne aus einem Fotoatelier (Licht, einmal)'],
    sehrSelten: ['ein Elixier aus dem Glashaus der Krone (alle LP zurück, einmal)', 'ein Fläschchen Wolkenmilch. Niemand weiß genau, was es tut.']
  },

  teile: {
    plunder: ['eine Handvoll Muttern und Schrauben', 'ein Stück Kupferdraht', 'ein zerbrochenes Zahnrad', 'eine rissige Gummidichtung'],
    gewoehnlich: ['eine Uhrfeder', 'ein gut erhaltenes Ventil', 'ein Manometer', 'Zahnräder in einer Zigarrenkiste'],
    gut: ['eine Spule mit feinem Silberdraht', 'ein Kugellager aus der Akademie', 'eine heile Vakuumröhre', 'ein polierter Messingkolben'],
    selten: ['der Regler eines Luftschiffmotors', 'eine Glasbatterie, die schwach leuchtet (1 Ladung Elektro für eine Erfindung)',
      'ein Uhrwerk, das ohne Aufziehen läuft'],
    sehrSelten: ['das Herzstück einer geweckten Maschine, noch warm', 'eine Linse aus einem Leuchtfeuer am Hafen',
      'ein Motorteil, das keine Gilde kennt']
  },

  kurios: {
    plunder: ['eine Feder, nass und schwer', 'eine leere Flasche, die nach Regen riecht', 'ein Knochen, zu leicht für seine Größe',
      'ein Stück Wolle, das ein wenig schwebt'],
    gewoehnlich: ['eine Münze aus einer Stadt, die niemand kennt', 'ein Kinderschuh, trocken, obwohl er aus den Wolken kam',
      'ein Stück Takelage mit eingeritzten Zeichen', 'ein Glöckchen ohne Klöppel, das trotzdem klingt'],
    gut: ['ein Kompass, der nach oben zeigt', 'eine Laterne, die nur im Nebel leuchtet', 'eine Schuppe, schillernd wie Öl',
      'Leckerbissen für Lieblinge, sehr begehrt'],
    selten: ['ein gläsernes Auge, warm', 'eine Taschenuhr, die rückwärts läuft', 'ein Einmachglas mit einem schlafenden Funkenwichtel',
      'eine Feder, größer als ein Arm'],
    sehrSelten: ['ein Puppenkopf, der blinzelt, wenn niemand hinsieht', 'ein versiegelter Brief an „wer immer das findet“',
      'ein Ei, das leise summt']
  }
};

export const AUFFAELLIG = [
  'trägt ein Monogramm', 'riecht nach Kohle', 'ist in ein Spitzentaschentuch gewickelt', 'hat eine Pfandmarke daran',
  'ist noch warm', 'hat einen Blutfleck', 'jemand hat einen Namen eingeritzt', 'gehört eindeutig jemandem aus der Krone',
  'trägt das Zeichen einer Gilde', 'wird vermisst, und zwar laut', 'ist gestohlen, aber nicht von euch', 'ist feucht vom Nebel',
  'liegt in einem doppelten Boden', 'hat einen Zettel dran: „Nicht anfassen“'
];

export const BEUTE_CIRRUSHEIM = { STUFEN, KATEGORIEN, ARTEN, FUNDE, AUFFAELLIG };
