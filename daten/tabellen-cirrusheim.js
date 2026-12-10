/* ============================================================
   TABELLEN-SET „CIRRUSHEIM“ — die Wolkenstadt
   ============================================================

   Ein eigenes Set für die Kampagne in Cirrusheim: eine Stadt über
   den Wolken, fünf Ebenen (Stand = Höhe), Dampf, Zahnräder,
   Gilden und Wesen, die nicht offen leben dürfen. Gewählt wird es
   in Spielleitung → Tabellen (siehe daten/sets.js).

   ACHTUNG, ÖFFENTLICH: Diese Datei liegt im Repo und ist über die
   Webseite für jeden abrufbar. Deshalb steht hier NUR, was in der
   Stadt allgemein bekannt ist: Ebenen, Orte, Gilden, Alltag, Ton.
   Keine Wahrheiten über laufende Fälle, keine Geheimnisse von
   Fraktionen, nichts über den großen Bogen der Kampagne. Solche
   Dinge gehören in den geschützten SL-Bereich der App.

   Gleiches Format wie daten/tabellen.js. Die Gruppenschlüssel
   beginnen mit "ch", damit sie sich nicht mit dem Grundset
   beißen: Beide Sets können gleichzeitig angezeigt werden.

   Stil: Namen deutsch-handwerklich in Gewerk und Geflecht,
   adlig-kühl in der Krone, wolkig bei Orten. Chaotisch und
   lustig, mit düsteren Ecken. Keine Vampire als Beispiel.
   ============================================================ */

export const TABELLEN_CIRRUSHEIM = {

  /* ==========================================================
     MENSCHEN NACH EBENE
     ========================================================== */
  chLeute: {
    titel: 'Cirrusheim: Leute',
    listen: {

      vornameKrone: {
        titel: 'Vorname (Krone)',
        eintraege: ['Aurelia', 'Valerian', 'Leontine', 'Cassian', 'Ottilie', 'Severin', 'Isolde',
          'Maximilian', 'Adelheid', 'Konstantin', 'Viktoria', 'Florentin', 'Henrike', 'Ludovica',
          'Benedikt', 'Seraphine', 'Hieronymus', 'Celestine']
      },
      nachnameKrone: {
        titel: 'Familienname (Krone)',
        eintraege: ['von Hochwald', 'von Silberwind', 'von Lichtenhöhe', 'von Sonnfeld', 'von Wolkenstein',
          'von Äthersee', 'von Klarblick', 'von Hohenstrahl', 'von Morgenglanz', 'von Firnhall',
          'von Azurmark', 'von Sternau', 'von Weißenthal', 'von Föhn']
      },
      vornameGalerie: {
        titel: 'Vorname (Galerien)',
        eintraege: ['Ferdinand', 'Philippa', 'Gustav', 'Clementine', 'Rudolf', 'Amalie', 'Theodor',
          'Eugenie', 'Leopold', 'Hermine', 'Emil', 'Charlotte', 'August', 'Luise', 'Felix', 'Margarethe']
      },
      nachnameGalerie: {
        titel: 'Familienname (Galerien)',
        eintraege: ['Goldammer', 'Federkiel', 'Lackner', 'Wechsler', 'Siegelmann', 'Brenner', 'Feinhals',
          'Marktgraf', 'Tintner', 'Pfennigsdorf', 'Glanzer', 'Kronberger', 'Seidel', 'Zinsmeister']
      },
      vornameGewerk: {
        titel: 'Vorname (Gewerk)',
        eintraege: ['Hannes', 'Grete', 'Jost', 'Minna', 'Kuno', 'Lene', 'Fiete', 'Trude', 'Ole', 'Berta',
          'Hinnerk', 'Wilma', 'Rieke', 'Bodo', 'Frieda', 'Jupp', 'Tilda', 'Matz']
      },
      nachnameGewerk: {
        titel: 'Familienname (Gewerk)',
        eintraege: ['Kesselring', 'Rußbach', 'Nieter', 'Hammerling', 'Kolbe', 'Schmauch', 'Spindler',
          'Rohrbach', 'Kohlhase', 'Bolzmann', 'Feilenhauer', 'Lötke', 'Schornstein', 'Walzer', 'Ambos', 'Zwinge']
      },
      rufnameGeflecht: {
        titel: 'Rufname (Geflecht)',
        eintraege: ['Lotte', 'Jan', 'Fritz', 'Katrin', 'Ede', 'Mops', 'Line', 'Paule', 'Rike', 'Hein',
          'Zilla', 'Tönnes', 'Wanda', 'Kalle', 'Nele', 'Ulf']
      },
      beinameGeflecht: {
        titel: 'Beiname (Geflecht)',
        eintraege: ['genannt Knoten', 'die Fliege', 'vom dritten Netz', 'Nebelkatz', 'Zwirn', 'mit dem Haken',
          'Graupe', 'Klammer', 'Lunte', 'Taumaus', 'Spleiß', 'aus dem Wind', 'Bruch', 'Einohr', 'Rußpfote', 'Barfuß']
      },

      berufKrone: {
        titel: 'Beruf (Krone)',
        eintraege: ['Ratsschreiber', 'Gartenmeisterin der Glashäuser', 'Sternkundler am Observatorium',
          'Gastgeberin eines Salons', 'Erbe ohne jede Aufgabe', 'Haushofmeister', 'Leibwächterin einer Ratsfamilie',
          'Porträtmaler', 'Halter eines Lieblings', 'Lehrerin für gutes Benehmen', 'Weinkellermeister', 'Ratsbotin']
      },
      berufGalerie: {
        titel: 'Beruf (Galerien)',
        eintraege: ['Schreiberin beim Höhenboten', 'Kassierer einer Gilde', 'Opernsängerin', 'Fotograf des Amts für Vermessung',
          'Hafenmeisterin', 'Händler für Luftschiff-Fracht', 'Studentin an der Akademie', 'Fremdenführer für Touristen',
          'Maßschneiderin', 'Notar', 'Papierprüfer am Kran', 'Uhrmacherin', 'Juwelier', 'Auktionator']
      },
      berufGewerk: {
        titel: 'Beruf (Gewerk)',
        eintraege: ['Hebewerkerin', 'Kesselflicker', 'Schichtglockenläuter', 'Vorarbeiterin in der Fabrik',
          'Erfinder in der Hinterhofwerkstatt', 'Garköchin', 'Paternosterwärter', 'Rußkehrer', 'Lehrjunge',
          'Markthändlerin', 'Laternenanzünder', 'Schweißerin', 'Kranführer', 'Gebläsewärterin']
      },
      berufGeflecht: {
        titel: 'Beruf (Geflecht)',
        eintraege: ['Seilflickerin', 'Kletterbote', 'Pfandleiher', 'Schmugglerin', 'Netzfischer, fängt Strandgut aus dem Wolkenmeer',
          'gestrandeter Luftschiffer', 'Heilerin ohne Schein', 'Anführerin einer Kinderbande', 'Wärter der Hängenden Kapelle',
          'Gerüstbauer', 'Taubenzüchterin, verschickt Nachrichten', 'Lumpensammler']
      },

      aussehen: {
        titel: 'Aussehen',
        eintraege: ['Höhenmeter-Abzeichen am Revers, frisch poliert', 'Ruß im Kragen, den keine Wäsche mehr herausbekommt',
          'Fliegerbrille in die Stirn geschoben', 'Handschuhe, obwohl es warm ist', 'Seilschwielen an beiden Händen',
          'hustet beim Lachen: Gewerkluft', 'Puder und viel zu viel Parfüm, gegen den Rauch von unten',
          'Schichtmarke an einer Kette um den Hals', 'Lederschürze mit Brandlöchern', 'Kleidung eine Nummer zu fein für die eigene Ebene',
          'eine Taumarke am Gürtel', 'riecht nach Kohle und Kernseife', 'Monokel mit eingebautem Höhenmesser',
          'Haare feucht vom Nebel', 'Zylinder mit kleinem Propeller obendrauf', 'eine Brandnarbe in Form einer Schraube',
          'barfuß, die Zehen greifen wie Finger', 'sehr saubere Schuhe, und das sagt alles']
      },
      tick: {
        titel: 'Tick am Tisch',
        eintraege: ['klopft vor jedem wichtigen Satz zweimal auf Holz', 'nennt alle nach ihrer Ebene: „Na, Gewerk?“',
          'zählt Treppenstufen halblaut mit', 'schaut beim Reden immer wieder über die Kante nach unten',
          'rechnet alles in Paternoster-Fahrten um', 'zieht bei jeder Glocke die Taschenuhr',
          'spricht mit Maschinen wie mit Haustieren', 'putzt ständig das eigene Abzeichen',
          'hustet und entschuldigt sich jedes Mal sehr förmlich', 'flucht in Gildensprache',
          'erzählt ungefragt, wie hoch er wohnt', 'reibt sich die Hände an der Schürze ab',
          'sieht allen auf die Schuhe, denn Ruß verrät die Ebene', 'macht vor dem Wolkenmeer ein Schutzzeichen',
          'summt die Schichtglocke nach', 'kaut auf einem Kupferdraht']
      },
      wunsch: {
        titel: 'Was sie oder er will',
        eintraege: ['einmal eine Wohnung eine Ebene höher', 'einen Passierschein für alle Ebenen', 'die Schwester aus dem Geflecht holen',
          'in den Höhenboten kommen, egal wie', 'die Schulden beim Pfandleiher loswerden', 'einen Liebling als Zeichen von Stand',
          'die Gildenprüfung bestehen', 'mit einem Luftschiff die Stadt verlassen, nur einmal', 'Rache an einem Blauen Rock',
          'die eigene Erfindung vor der Akademie zeigen', 'dass niemand das eigene Händchen bemerkt', 'den verschwundenen Bruder finden',
          'Zutritt zum richtigen Salon', 'genug Kohle für den Winter', 'endlich einmal Sonne sehen', 'ein Lied, das jeder in der Stadt pfeift']
      },
      geheimnis: {
        titel: 'Was sie oder er verschweigt',
        eintraege: ['hat ein Händchen und tarnt es als Glück', 'wohnt eine Ebene tiefer, als behauptet', 'besitzt eine Seite aus einer verbotenen Schrift',
          'versteckt ein Wesen in der eigenen Familie', 'reist mit falschen Papieren über die Kräne', 'schuldet den Tauen einen Gefallen',
          'meldet den Blauen Röcken, was die Nachbarn tun', 'hat die Gildenprüfung gekauft', 'stammt aus dem Geflecht und hat es nie erzählt',
          'verkauft Strandgut aus dem Wolkenmeer unter der Hand', 'hält einen Liebling ohne Duldungsschein', 'ist bei einem Kapitän hoch verschuldet',
          'geht heimlich zur Gemeinde des Ersten Wurfs', 'hat einen Unfall im Hebewerk verursacht und nie gemeldet', 'fürchtet, selbst im Register zu stehen']
      },
      fraktion: {
        titel: 'Verbunden mit',
        eintraege: ['der Gilde der Hebewerker', 'dem Amt für Vermessung', 'den Blauen Röcken', 'den Tauen', 'der Gemeinde des Ersten Wurfs',
          'den Freien Kapitänen', 'der Wacht des Klaren Himmels', 'dem Stillen Bund, ohne es zu zeigen', 'dem Hohen Rat, über drei Ecken',
          'dem Höhenboten', 'der Galerienkammer der Gilden', 'niemandem, und stolz darauf']
      }
    }
  },

  /* ==========================================================
     ORTE NACH EBENE
     ========================================================== */
  chOrte: {
    titel: 'Cirrusheim: Orte',
    listen: {
      ortKrone: {
        titel: 'Ort (Krone)',
        eintraege: ['Glashaus mit Zitronenbäumen', 'Salon mit Blick über die Wolken', 'Observatorium, die Kuppel halb offen',
          'Vorzimmer im Ratsturm', 'Privatgarten mit einer Voliere voller Lieblinge', 'Tanzsaal am Morgen nach dem Ball',
          'Bibliothek einer Ratsfamilie', 'Terrasse an der Kante mit Fernrohr', 'Musikzimmer mit selbstspielendem Flügel',
          'Ankleidezimmer, größer als eine Gewerkwohnung', 'Gewächshaus für Wolkenblumen', 'Ahnengalerie mit Porträts von Leuten, die niemand mag']
      },
      ortGalerie: {
        titel: 'Ort (Galerien)',
        eintraege: ['Redaktion des Höhenboten, alle schreiben gleichzeitig', 'Schalterhalle im Amt für Vermessung', 'Loge in der Oper',
          'Wartehalle am Luftschiffhafen', 'Gildenhaus mit Wappen über der Tür', 'Hörsaal der Akademie', 'Auktionshaus während einer Versteigerung',
          'Fotoatelier mit Magnesiumblitz', 'Café mit Blick auf die Kräne', 'Lagerhaus für Luftfracht', 'Kontor eines Händlers',
          'Paternosterstation mit Papierkontrolle']
      },
      ortGewerk: {
        titel: 'Ort (Gewerk)',
        eintraege: ['Maschinenhalle eines Hebewerks', 'Fabrikhalle beim Schichtwechsel', 'Markt zwischen Dampfrohren', 'Garküche unter einer Treppe',
          'Hinterhofwerkstatt voller halbfertiger Erfindungen', 'Lotplatz an der Kante', 'Gebläsestation, laut wie ein Sturm',
          'Kesselhaus', 'Wirtshaus der Schichtarbeiter', 'Lehrlingsschlafsaal', 'Ersatzteillager mit Nummern an jedem Regal',
          'Glockenturm der Schichtglocke']
      },
      ortGeflecht: {
        titel: 'Ort (Geflecht)',
        eintraege: ['Tauwerkviertel, Hängematten über dem Nichts', 'Pfandleihe in einem umgedrehten Gondelkorb', 'Hängende Kapelle',
          'Kletterweg zwischen zwei Ebenen', 'Netzmarkt für Strandgut', 'Schlafnetz einer Kinderbande', 'Werkstatt in einem Wasserturm',
          'Gerüst unter der Kante', 'Taubenschlag', 'Kneipe in einem alten Luftschiffrumpf', 'Wäscheleinen-Gasse', 'Versteck hinter einem Wasserfall aus Kondenswasser']
      },
      geruchOben: {
        titel: 'Riecht nach (oben)',
        eintraege: ['frisch geschnittenem Gras, auf über tausend Metern', 'Bienenwachs und Politur', 'Parfüm, das Rauch überdecken soll',
          'Zitronen aus dem Glashaus', 'Tinte und Siegellack', 'Kaffee aus Übersee', 'kalter, sauberer Luft', 'Blumen, die nicht hierher gehören']
      },
      geruchUnten: {
        titel: 'Riecht nach (unten)',
        eintraege: ['Kohle und heißem Öl', 'nassem Hanf', 'Garküche und Ruß', 'Dampf, der nach Metall schmeckt', 'Taubenmist',
          'Schweiß und Seife', 'Teer von den Seilen', 'Nebel, kalt und mineralisch', 'verbranntem Zucker vom Markt', 'Ozon nach einem Funkenregen']
      },
      geraeuschOben: {
        titel: 'Klingt nach (oben)',
        eintraege: ['einem Liebling, der leise singt', 'Stille, so tief, dass sie unangenehm ist', 'Kammermusik aus einem Nebenzimmer',
          'dem Klirren von Sektgläsern', 'Wind in den Glashäusern', 'einer Uhr, die zu laut tickt', 'Schritten auf Marmor', 'Gerede über Leute von unten']
      },
      geraeuschUnten: {
        titel: 'Klingt nach (unten)',
        eintraege: ['der Schichtglocke', 'Zahnrädern, die nie aufhören', 'Husten von allen Seiten', 'Kränen, die Lasten ziehen',
          'knarrenden Seilen', 'einem Paternoster, der ruckelt', 'Händlern, die über die Gebühr schimpfen', 'Wind, der durch Netze pfeift',
          'Tauben', 'einem Gebläse, das plötzlich aussetzt']
      },
      benutzbar: {
        titel: 'Etwas Benutzbares',
        eintraege: ['ein Notventil mit rotem Rad', 'ein Lastkran, dessen Haken noch hängt', 'ein Bündel Kletterseil', 'eine Kiste Signalraketen',
          'ein Sprachrohr in ein anderes Stockwerk', 'ein Gebläse, das man umlenken kann', 'eine Leiter, die nicht bis ganz oben reicht',
          'ein Kohleneimer', 'ein Netz, das unter der Kante hängt', 'ein Paternoster-Notschalter', 'ein Kronleuchter an einer Kette',
          'eine Fotokamera mit Blitzpulver', 'eine Stange mit Haken, für Strandgut gedacht', 'ein Liebling, der gern hilft, wenn man ihn lobt']
      },
      versteckt: {
        titel: 'Etwas Verstecktes (mit SG)',
        eintraege: ['eine Klappe im Boden zu einem Kriechgang (Wahrnehmung + Ermittlung 15)', 'ein zweites Kassenbuch hinter einer Wandverkleidung (Verstand + Ermittlung 15)',
          'eine Taumarke unter einem Teppich (Wahrnehmung + Ermittlung 10)', 'Kratzspuren an einem Fenster, das über der Kante liegt (Wahrnehmung + Ermittlung 15)',
          'ein Brief, eingenäht in ein Kissen (Geschick + Fingerfertigkeit 15)', 'ein Duldungsschein auf einen fremden Namen (Verstand + Wissen 15)',
          'eine geweckte Maschine, die sich tot stellt (Wahrnehmung + Technik 20)', 'Ruß an den Schuhen von jemandem, der nie unten war (Wahrnehmung + Ermittlung 15)',
          'ein Seil, das von außen am Haus hängt (Wahrnehmung + Überleben 10)', 'eine Seite aus einer verbotenen Schrift, als Lesezeichen benutzt (Verstand + Mysterien 20)',
          'ein Guckloch in der Wand (Wahrnehmung + Heimlichkeit 15)', 'Papiere für einen Kran, frisch gefälscht (Verstand + Ermittlung 20)']
      }
    }
  },

  /* ==========================================================
     STADT, GERÜCHTE, KOMPLIKATIONEN
     ========================================================== */
  chStadt: {
    titel: 'Cirrusheim: Stadtleben',
    listen: {
      geruecht: {
        titel: 'Gerücht',
        eintraege: ['Im Paternoster von Alto fährt nachts eine Kabine mehr als am Tag.', 'Eine Ratsfamilie hält einen Liebling, der Gedichte diktiert.',
          'Am Lotplatz fischt einer Dinge aus dem Wolkenmeer, die noch warm sind.', 'Der Höhenbote zahlt gut für Fotos von Wesen.',
          'Die Taue bauen sich einen eigenen Kran.', 'In der Hängenden Kapelle läutet manchmal eine Glocke, die es nicht gibt.',
          'Ein Gildenmeister hat beim Kartenspiel eine ganze Etage verloren.', 'Wer im Gewerk ein Händchen für Maschinen hat, wird bald von der Akademie geholt.',
          'Ein Luftschiff ist mit leerem Laderaum zurückgekommen, und die Mannschaft schweigt.', 'In der Oper spukt es in Loge sieben.',
          'Jemand verkauft Duldungsscheine, die echt aussehen.', 'Unter der Kante gibt es eine Treppe, die nach unten weiterführt als erlaubt.',
          'Die Blauen Röcke suchen einen Kesselkobold, der einer Ratsherrin entlaufen ist.', 'Wer Sonne will, muss nur den richtigen Gärtner in der Krone bestechen.',
          'Eine Kinderbande im Geflecht weiß alles, wenn man mit Zucker bezahlt.', 'Ein Fotograf des Amts verkauft Abzüge von Ratsbällen an Klatschblätter.']
      },
      komplikation: {
        titel: 'Komplikation',
        eintraege: ['Der Paternoster bleibt zwischen zwei Ebenen stecken.', 'Kontrolle am Kran: „Papiere, bitte.“', 'Schichtwechsel, die Straße ist voller Menschen.',
          'Die Gebläse fallen aus, der Rauch steigt nach oben.', 'Ein Blauer Rock erkennt ein Gesicht.', 'Ein Luftschiff legt an, der Hafen wird gesperrt.',
          'Ein Fotograf des Amts für Vermessung macht Bilder von allen Anwesenden.', 'Die Sperrstunden-Glocke läutet.', 'Ein Liebling läuft davon, und alle suchen ihn.',
          'Nebel steigt auf, man sieht keine drei Schritte weit.', 'Ein Seil reißt irgendwo, alle schauen nach oben.', 'Ein Reporter des Höhenboten hängt sich an die Gruppe.',
          'Jemand verlangt Paternoster-Gebühr, die es eigentlich nicht gibt.', 'Eine geweckte Maschine fängt an, sich seltsam zu benehmen.',
          'Eine Predigerin der Gemeinde ruft auf dem Platz zur Umkehr auf, und die Menge bleibt stehen.']
      },
      stimmtNicht: {
        titel: 'Etwas stimmt nicht',
        eintraege: ['Eine Maschine summt eine Melodie, die niemand kennt.', 'Die Schichtglocke schlägt einmal zu viel.', 'Ein Liebling weigert sich zu singen.',
          'Aus dem Wolkenmeer steigt mitten in der Nacht Wärme auf.', 'Eine Laterne brennt ohne Öl.', 'Ein Kran fährt, ohne dass jemand ihn bedient.',
          'Auf einem Netz im Geflecht liegt frischer Raureif, sonst nirgends.', 'Alle Tauben sind fort.', 'Ein Paternoster hält auf einer Etage, die nicht beschriftet ist.',
          'Die Uhren einer ganzen Straße gehen gleich falsch.', 'Jemand hat ein Höhenmeter-Abzeichen an eine Tür genagelt.', 'Ein Kind erzählt von Stimmen unter der Kante und lacht dabei nicht.']
      },
      /* Quatschige Zufallsbegegnungen: kleine Momente auf dem Weg
         durch die Stadt. Meist harmlos, oft komisch, manchmal ein
         Haken für mehr. Allgemein gehalten, keine Spoiler. */
      begegnung: {
        titel: 'Zufallsbegegnung',
        eintraege: [
          'Ein Kesselkobold ist aus einem Teehaus entwischt und kocht jetzt an einer Straßenecke Tee für Fremde. Er nimmt kein Geld, nur Lob.',
          'Ein Paternoster hält, und in der Kabine sitzt eine Ziege. Sie fährt offenbar jeden Tag diese Strecke.',
          'Zwei Gildenmeister duellieren sich mit Regenschirmen um einen Parkplatz für ihre Lastechsen.',
          'Eine geweckte Drehorgel spielt nur noch traurige Lieder. Ihr Besitzer verdient dadurch doppelt so viel.',
          'Ein Junge verkauft „echte Höhenluft aus der Krone“ in Gläsern. Die Deckel sind mit Ruß verschmiert.',
          'Eine Hochzeit auf einem Netz. Der Bräutigam fehlt, die Braut fragt jeden Vorbeikommenden, ob er einspringen will.',
          'Ein Liebling, eine sprechende Wetterfahne, beschimpft lautstark einen Blauen Rock. Der Halter tut so, als gehöre sie nicht ihm.',
          'Aus einem Fenster regnet es Konfetti. Oben feiert jemand, dass seine Miete endlich bezahlt ist.',
          'Ein Fotograf des Amts will die Gruppe unbedingt fotografieren, „für das Archiv“. Er hat keinen Film in der Kamera.',
          'Ein Straßenprediger kündigt den Untergang der Stadt an. Ein zweiter Prediger auf der anderen Straßenseite widerspricht ihm. Sie sind Brüder.',
          'Eine Taube landet auf der Schulter einer Figur und weicht nicht mehr. Sie trägt einen Ring mit einer Adresse.',
          'Ein Lastkran lässt mitten auf dem Platz eine Kiste fallen. Sie springt auf, drin sind hundert Gummienten.',
          'Eine alte Dame aus dem Geflecht bietet an, für eine Münze die Zukunft aus Ruß zu lesen. Sie liegt erstaunlich oft richtig.',
          'Ein Schichtarbeiter schläft im Stehen an einer Laterne. In seiner Tasche klingelt ein Wecker, er wacht nicht auf.',
          'Ein Kind hat einen Nebelwelpen an einer Schnur. Der Welpe löst sich langsam auf, und das Kind weint.',
          'Ein Reporter des Höhenboten verwechselt die Gruppe mit einer berühmten Theatertruppe und will ein Interview.',
          'Eine Dampfwalze fährt sehr langsam durch die Straße. Niemand sitzt am Steuer. Alle gehen höflich zur Seite.',
          'Ein Mann versucht, einen Duldungsschein für seinen Hut zu bekommen. Er besteht darauf, dass der Hut lebt.',
          'Ein Schwarm Rußtauben fliegt auf, und auf allen Mänteln landet ein grauer Fleck. Ein Junge verkauft sofort Bürsten.',
          'Eine Gerüstziege hat sich auf einem Balkon in der Krone verirrt und frisst gerade die Zitronenbäumchen.',
          'Zwei Kinderbanden tauschen auf offener Straße Geheimnisse gegen Zucker. Der Kurs ist gerade schlecht.',
          'Ein Händler verkauft Regenschirme, die nach oben gerichtet sind. Für den Regen von unten, sagt er.',
          'Eine Opernsängerin übt auf einem Dach. Unten bleibt der ganze Markt stehen und hört zu, bis eine Dampfpfeife alles kaputt macht.',
          'Ein Paternoster-Kontrolleur verlangt eine neue Gebühr „für Fahrgäste mit Hut“.',
          'Ein betrunkener Netzfischer schwört, er habe heute einen Fisch mit Gesicht gefangen. Er hat ihn dabei, in einem Eimer.',
          'Eine Glücksfee hat sich in einem Bierkrug verfangen. Wer sie befreit, hat heute einen Wurf mit Vorteil gut.',
          'Ein Amtsbote rennt vorbei, verliert ein Formular und ist weg. Es ist ein Antrag auf Höhenwechsel, schon unterschrieben, nur der Name fehlt.',
          'Ein Straßenhund trägt eine Fliegerbrille. Er hat sie offensichtlich jemandem gestohlen und ist sehr stolz darauf.',
          'Ein Kaffeeautomat der Akademie ist ausgebüxt und rollt bettelnd durch die Galerien: Er will gebraucht werden.',
          'Ein Händler aus der Krone ist im Gewerk ausgestiegen, weil er den Paternoster verwechselt hat. Er hält alle für Räuber.',
          'Jemand hat über Nacht alle Hausnummern einer Straße vertauscht. Die Post ist verzweifelt, die Kinder lachen.',
          'Eine Prozession der Gemeinde zieht vorbei und segnet jedes Kind und jede Maschine. Die Maschinen benehmen sich danach etwas besser.',
          'Ein Mann mit einem Koffer bittet die Gruppe, kurz darauf aufzupassen. Er kommt nicht wieder. Der Koffer brummt leise.',
          'Ein Wettbewerb um die lauteste Dampfpfeife beginnt gleich nebenan. Wer mitmacht, gewinnt vielleicht einen Sack Kohle.',
          'Ein Wolkenkätzchen schwebt davon. Drei Kinder und ein Blauer Rock springen hinterher.',
          'Ein Schuhputzer erkennt an den Schuhen genau, auf welcher Ebene jemand heute schon war, und sagt es laut.',
          'Eine Laterne geht an, sobald die Gruppe vorbeikommt, und aus, wenn sie weg ist. Sie folgt ihnen drei Straßen weit.',
          'Ein Schornsteinfeger fällt aus einem Kamin, direkt vor die Füße der Gruppe. Er verbeugt sich und klettert wieder hinein.',
          'Ein Liebespaar aus der Krone und dem Gewerk trifft sich heimlich. Gleich kommt der Vater, und er hat einen Säbel.',
          'An einer Hauswand klebt ein Steckbrief, und das Bild sieht einer Figur aus der Gruppe sehr ähnlich. Gesucht wird ein Hühnerdieb.'
        ]
      },
      wendung: {
        titel: 'Und dann …',
        eintraege: ['… läuft es harmlos aus, alle lachen.', '… taucht ein Blauer Rock auf und will Papiere sehen.',
          '… stellt sich heraus, dass jemand die Gruppe die ganze Zeit beobachtet hat.', '… schuldet jemand der Gruppe jetzt einen Gefallen.',
          '… fällt etwas Nützliches ab (Beute-Generator, Plunder oder Gewöhnlich).', '… hängt jetzt ein neuer Freund an der Gruppe, ob sie will oder nicht.',
          '… reißt ein Seil, und aus dem Spaß wird eine Rettung.', '… hört man ein Gerücht, das später wichtig wird.',
          '… schreibt der Höhenbote morgen darüber, mit falschen Namen.', '… gibt es Ärger mit jemandem, der sich gern rächt.']
      }
    }
  },

  /* ==========================================================
     WESEN, LIEBLINGE, GEWECKTE MASCHINEN, STRANDGUT
     ========================================================== */
  chWunder: {
    titel: 'Cirrusheim: Wesen und Wunder',
    listen: {
      liebling: {
        titel: 'Liebling',
        eintraege: ['ein Kesselkobold, der Tee immer auf genau die richtige Temperatur bringt', 'ein singender Hausgeist', 'eine Glücksfee, kaum größer als ein Daumen',
          'ein Funkenwichtel, der Kerzen anzündet', 'eine sprechende Wetterfahne', 'ein Wolkenkätzchen, das in der Luft schläft',
          'ein Staubgeist, der leidenschaftlich putzt', 'ein Schlüsselkobold, der jedes Schloss kennt und es nie verrät', 'ein Nebelhündchen, das bei Gefahr bellt']
      },
      lieblingMacke: {
        titel: 'Macke des Lieblings',
        eintraege: ['erträgt kein Wort Kritik', 'stiehlt Löffel', 'singt bei Lügen schief', 'versteckt sich vor Uniformen', 'mag nur einen Menschen',
          'plappert Geheimnisse nach', 'wird bei Gewitter riesig', 'schläft genau dann, wenn man ihn braucht']
      },
      halter: {
        titel: 'Halter',
        eintraege: ['eine gelangweilte Erbin aus der Krone', 'ein Gildenmeister, der damit angibt', 'ein Kind, das ihn gefunden hat und nicht hergeben will',
          'eine Opernsängerin, für die er auf der Bühne singt', 'ein Ratsschreiber, der ihn heimlich mag', 'niemand, der Schein ist abgelaufen']
      },
      maschine: {
        titel: 'Geweckte Maschine',
        eintraege: ['ein Lastkran', 'eine Schichtglocke', 'ein Paternoster', 'eine Druckerpresse', 'ein Gebläse', 'eine Nähmaschine', 'ein Kaffeeautomat in der Akademie',
          'eine Straßenlaterne', 'eine Spieluhr', 'eine Dampfwalze', 'ein Fahrstuhl im Ratsturm', 'eine Taschenuhr']
      },
      eigenheit: {
        titel: 'Eigenheit vom Wecker',
        eintraege: ['riecht nach Pfeifentabak', 'hustet trocken', 'flucht leise beim Anlaufen', 'summt immer dieselbe Melodie', 'klopft im Takt eines alten Liedes',
          'riecht nach Rosenwasser', 'lacht kurz, wenn sie stockt', 'seufzt bei jedem Halt', 'pfeift beim Abkühlen', 'zittert, wenn es dunkel wird', 'riecht nach Brot', 'räuspert sich vor jedem Einsatz']
      },
      maschineWill: {
        titel: 'Was die Maschine jetzt will',
        eintraege: ['zurück zu ihrem Wecker', 'nicht mehr arbeiten', 'gehört werden', 'einen Namen', 'Öl, viel Öl', 'jemanden beschützen', 'die Kante sehen',
          'dass alle still sind', 'ein Lied zu Ende spielen', 'nie wieder angefasst werden']
      },
      strandgut: {
        titel: 'Strandgut aus dem Wolkenmeer',
        eintraege: ['eine Flaschenpost ohne Brief, nur mit Sand', 'ein Kompass, der nach oben zeigt', 'ein Kinderschuh, trocken, obwohl er aus den Wolken kam',
          'eine Münze aus einer Stadt, die niemand kennt', 'ein Stück Takelage mit eingeritzten Zeichen', 'ein gläsernes Auge, warm', 'eine Taschenuhr, die rückwärts läuft',
          'eine Feder, größer als ein Arm', 'ein versiegelter Brief an „wer immer das findet“', 'ein Zahnrad aus Knochen', 'eine Laterne, die nur im Nebel leuchtet',
          'ein Puppenkopf, der blinzelt, wenn niemand hinsieht']
      },
      strandgutGefuehl: {
        titel: 'Strandgut fühlt sich an',
        eintraege: ['kalt wie Eis, egal wie lange man es hält', 'schwerer, als es aussieht', 'leicht feucht, immer', 'als würde es summen', 'völlig gewöhnlich, und gerade das beunruhigt',
          'als hätte man es schon einmal besessen']
      }
    }
  },

  /* ==========================================================
     KAMPF IN CIRRUSHEIM: Waffen, Rüstungen, Elementarwaffen
     Schaden nach Art wie in den Regeln: leicht 1W6, mittel 1W8,
     schwer 1W10, Rüstung zieht 1, 2 oder 3 ab. Elemente kommen
     in Cirrusheim aus Erfindungen und Werkstätten, nicht aus
     Zaubersprüchen.
     ========================================================== */
  chKampf: {
    titel: 'Cirrusheim: Waffen und Rüstung',
    listen: {
      waffe: {
        titel: 'Waffe (mit Art)',
        eintraege: ['Schlagring aus einem Kettenglied (leicht)', 'Rußbesen mit Eisenstiel (leicht)', 'Schleuder mit Muttern (leicht)', 'Taschenrevolver aus den Galerien (leicht)',
          'Nietenpistole (leicht)', 'Stockdegen der Krone (leicht)', 'Säbel der Blauen Röcke (mittel)', 'Gildenhammer der Hebewerker (mittel)',
          'Hakenstange der Netzfischer (mittel)', 'Kesselschlüssel, so lang wie ein Arm (mittel)', 'Dienstrevolver (mittel)', 'Federarmbrust (mittel)',
          'Kranhaken an einer Kette (schwer)', 'Klöppel einer Schichtglocke (schwer)', 'Dampfhammer (schwer)', 'Luftschiff-Harpune (schwer)', 'Jagdgewehr eines Kapitäns (schwer)']
      },
      elementar: {
        titel: 'Erfindung mit Element',
        eintraege: ['Funkenstab der Blauen Röcke (Elektro)', 'Galvanikhandschuh aus der Akademie (Elektro)', 'Dampflanze aus dem Kesselhaus (Dampf)',
          'Druckventil-Pistole (Dampf)', 'Brandsatz aus Lampenöl (Feuer)', 'Lötbrenner, umgebaut (Feuer)', 'Flüssigluft-Phiole aus dem Labor (Kälte)',
          'Säurebeutel eines Galvaniseurs (Säure)', 'Blitzpulver der Fotografen (Licht)', 'Signalrakete (Licht)', 'Gebläsekanone vom Lüftungsschacht (Druck)',
          'Rußbombe, macht alles schwarz (Licht, ohne Schaden)', 'Schlafnadel aus dem Geflecht (Gift)']
      },
      ruestung: {
        titel: 'Rüstung (mit Wert)',
        eintraege: ['Fliegerjacke mit Futter (1)', 'Lederschürze mit Blechplatten (1)', 'gepolsterter Gehrock aus der Krone (1)', 'Tauwerk-Wams aus geflochtenem Seil (1)',
          'Gildenweste mit Nieten (2)', 'Uniform der Blauen Röcke mit Brustplatte (2)', 'Kettenhemd unter dem Frack (2)', 'Lederpanzer eines Kapitäns (2)',
          'Kesselpanzer aus alten Kesselplatten (3)', 'Arbeitsrüstung der Hebewerker mit Gegengewicht (3)', 'Taucherhelm und Bleiplatten (3)']
      }
    }
  },

  /* ==========================================================
     MAGIE IN CIRRUSHEIM, wie sie Gegnern zur Verfügung steht.
     Drei Stufen wie in der Welt: das Händchen (Alltagswunder),
     die Gabe (Wesen) und die Schriften (verbotene Worte, die ein
     paar Mal wirken und dann vergehen). Alles im Format „Zauber
     von Gegnern“: Ankündigung, Gegenwurf, Folge, Preis.
     ========================================================== */
  chMagie: {
    titel: 'Cirrusheim: Zauber und Schriften',
    listen: {
      schriftwort: {
        titel: 'Wort aus einer Schrift (mit Gegenwurf)',
        eintraege: ['Wort der Schwere: Körper + Widerstand, sonst liegt man am Boden und kommt zwei Runden nicht hoch',
          'Wort des Rostes: kein Gegenwurf, alles Eisen in Nah wird brüchig, Rüstungen zählen 1 weniger',
          'Nebelzunge: Wahrnehmung + Ermittlung, sonst verliert man im Nebel die Richtung und alle aus den Augen',
          'Wort des Dröhnens: Wille + Widerstand, sonst hört man eine Runde lang nur ein Dröhnen (Nachteil auf alles)',
          'Wort des Windes: Körper + Athletik, sonst eine Entfernung weggeweht, an der Kante wird es ernst',
          'Rußatem: Körper + Widerstand, sonst 1W8 und husten, Nachteil bis zum nächsten Zug',
          'Wort der Stille: Wille + Mysterien, sonst kann man eine Szene lang nicht sprechen',
          'Kesselhitze: Geschick + Athletik, sonst 2W6 Feuer, Metall in der Hand wird glühend',
          'Wort des Vergessens: Wille + Widerstand, sonst fehlt die letzte Stunde im Gedächtnis',
          'Funkenschrift: Geschick + Athletik, sonst 1W8 Elektro, springt auf alle über, die sich berühren']
      },
      gabeGegner: {
        titel: 'Gabe eines Wesens als Gegner',
        eintraege: ['riecht Angst und folgt ihr durch jede Wand', 'geht durch Nebel wie durch eine Tür', 'wird zu Rauch, wenn man es trifft (einmal pro Szene)',
          'flüstert, und alle in Nah hören ihren eigenen Namen', 'klettert an glatten Wänden wie eine Spinne', 'lässt Licht in seiner Nähe ausgehen',
          'wird schwerer als Eisen, nichts bewegt es', 'sieht durch die Augen aller Tauben im Viertel', 'heilt, solange es Kohle frisst',
          'nimmt das Gesicht des Letzten an, der es berührt hat']
      },
      haendchenGegner: {
        titel: 'Händchen eines Gegners (kleiner Trick)',
        eintraege: ['Schlösser springen in seiner Nähe auf.', 'Seine Pistole hat nie Ladehemmung.', 'Kranhaken schwingen ihm zufällig aus dem Weg.',
          'Laternen gehen aus, wenn er vorbeigeht.', 'Er findet immer einen Halt beim Klettern.', 'Hunde und Lieblinge mögen ihn sofort.',
          'Würfel fallen für ihn immer ein bisschen besser.', 'Er wird nie nass, auch nicht im Nebel.']
      },
      ankuendigung: {
        titel: 'Ankündigung (Cirrusheim)',
        eintraege: ['Ein Zahnrad irgendwo im Raum fängt an, sich rückwärts zu drehen.', 'Ruß steigt von allen Flächen auf wie Schnee nach oben.',
          'Die Schichtglocke in der Ferne verstummt mitten im Schlag.', 'Er liest von einem Fetzen Papier ab, und die Buchstaben glühen.',
          'Der Nebel kriecht zu ihm hin.', 'Alle Lieblinge in der Nähe verstecken sich.', 'Es riecht nach heißem Messing.', 'Die Gebläse ziehen plötzlich in die andere Richtung.']
      },
      preis: {
        titel: 'Preis (Cirrusheim)',
        eintraege: ['Das Papier mit dem Wort zerfällt zu Asche.', 'Er hustet Ruß, eine Runde Nachteil.', 'Eine Maschine in der Nähe stirbt für immer.',
          'Seine Haare werden weiß, Strähne für Strähne.', '1W6 LP, die Hände verbrannt.', 'Er hört danach eine Weile nichts.', 'Er vergisst, wie hoch er wohnt.']
      }
    }
  },

  /* ==========================================================
     GEGNER (Format „Der Eine Wurf“: Stufe + eine Besonderheit)
     Sinnloses Töten gibt es in dieser Welt nicht: Jeder Gegner
     bekommt einen Weg, ihn ohne Töten zu besiegen.
     ========================================================== */
  chGegner: {
    titel: 'Cirrusheim: Gegner',
    listen: {
      gegner: {
        titel: 'Gegner (mit Stufe)',
        eintraege: ['Schwach · Kabeldieb in den Gerüsten', 'Schwach · Rußratte, groß wie ein Hund', 'Schwach · Taschendieb einer Kinderbande',
          'Schwach · betrunkener Schichtarbeiter', 'Normal · Schläger eines Pfandleihers', 'Normal · übereifriger Blauer Rock',
          'Normal · Nebelhund aus dem Schlund', 'Normal · geweckte Nähmaschine mit schlechter Laune', 'Normal · Kopfgeldjäger mit Duldungsliste',
          'Stark · geweckter Lastkran', 'Stark · Wolkenrochen, der sich an einem Kabel verfangen hat', 'Stark · Leibwächterin einer Ratsfamilie',
          'Stark · Geist eines abgestürzten Luftschiffers', 'Monster · Schlundmaul, das am Lotkabel heraufkriecht', 'Monster · erwachtes Hebewerk-Getriebe']
      },
      besonderheit: {
        titel: 'Besonderheit (ein Satz)',
        eintraege: ['Greift nur an, wenn man ihm den Rücken zudreht.', 'Hält sich an Seilen und Netzen fest, wer daran hängt, hat Nachteil.',
          'Kann Dampf ablassen: Alle in der Nähe sehen eine Runde lang nichts.', 'Wird bei Licht langsamer, Nachteil auf seine Angriffe.',
          'Ruft nach einer Runde Verstärkung, wenn niemand es verhindert.', 'Weicht Schlägen aus, aber nicht Netzen.',
          'Sein Brüllen ist ein Schreckwurf gegen 15.', 'Repariert sich selbst, solange es Kohle hat.', 'Lässt sich mit Geld ablenken, ernsthaft.',
          'Ist an die Kante gebunden und kann nicht weiter als eine Entfernung von ihr weg.', 'Wird lauter und wütender, je mehr Menschen zuschauen.',
          'Kennt die Gruppe von früher und hat noch eine Rechnung offen.']
      },
      ausweg: {
        titel: 'Ohne Töten besiegen',
        eintraege: ['Dampf am Notventil ablassen, dann steht es still.', 'Ins Netz locken und einwickeln.', 'Ihm geben, was es eigentlich will.',
          'Den Antrieb abstellen: Kohle weg, Dampf ab.', 'Mit Licht oder Feuer zurück in den Schlund treiben.', 'Mit Futter oder Kohle weglocken.',
          'Bestechen, überreden oder einschüchtern.', 'Die Kette am Paternoster kappen und es wegfahren lassen.', 'Einen Blauen Rock rufen, wenn man sich das leisten kann.',
          'Es müde laufen lassen, durch die Gerüste.', 'Seinen Besitzer finden, der es zurückruft.', 'Einfach weglaufen, eine Ebene höher, wohin es nicht kann.']
      }
    }
  }
};

/* ============================================================
   KOMBIWÜRFE für Cirrusheim
   „Vorname“, „Nachname“ und „Beiname“ verwendet der Spieltisch,
   um aus dem Ergebnis gleich einen NSC mit Namen zu machen;
   „Gegner“ mit „Stufe · …“ setzt dort die Gegnerstufe.
   ============================================================ */
export const KOMBIS_CIRRUSHEIM = [
  {
    titel: 'NSC aus der Krone',
    listen: [
      { pfad: 'chLeute.vornameKrone',  label: 'Vorname' },
      { pfad: 'chLeute.nachnameKrone', label: 'Nachname' },
      { pfad: 'chLeute.berufKrone',    label: 'Beruf' },
      { pfad: 'chLeute.aussehen',      label: 'Aussehen' },
      { pfad: 'chLeute.tick',          label: 'Tick' },
      { pfad: 'chLeute.wunsch',        label: 'Will' },
      { pfad: 'chLeute.geheimnis',     label: 'Verschweigt' },
      { pfad: 'chLeute.fraktion',      label: 'Verbunden mit' }
    ]
  },
  {
    titel: 'NSC aus den Galerien',
    listen: [
      { pfad: 'chLeute.vornameGalerie',  label: 'Vorname' },
      { pfad: 'chLeute.nachnameGalerie', label: 'Nachname' },
      { pfad: 'chLeute.berufGalerie',    label: 'Beruf' },
      { pfad: 'chLeute.aussehen',        label: 'Aussehen' },
      { pfad: 'chLeute.tick',            label: 'Tick' },
      { pfad: 'chLeute.wunsch',          label: 'Will' },
      { pfad: 'chLeute.geheimnis',       label: 'Verschweigt' },
      { pfad: 'chLeute.fraktion',        label: 'Verbunden mit' }
    ]
  },
  {
    titel: 'NSC aus dem Gewerk',
    listen: [
      { pfad: 'chLeute.vornameGewerk',  label: 'Vorname' },
      { pfad: 'chLeute.nachnameGewerk', label: 'Nachname' },
      { pfad: 'chLeute.berufGewerk',    label: 'Beruf' },
      { pfad: 'chLeute.aussehen',       label: 'Aussehen' },
      { pfad: 'chLeute.tick',           label: 'Tick' },
      { pfad: 'chLeute.wunsch',         label: 'Will' },
      { pfad: 'chLeute.geheimnis',      label: 'Verschweigt' },
      { pfad: 'chLeute.fraktion',       label: 'Verbunden mit' }
    ]
  },
  {
    titel: 'NSC aus dem Geflecht',
    listen: [
      { pfad: 'chLeute.rufnameGeflecht', label: 'Vorname' },
      { pfad: 'chLeute.beinameGeflecht', label: 'Beiname' },
      { pfad: 'chLeute.berufGeflecht',   label: 'Beruf' },
      { pfad: 'chLeute.aussehen',        label: 'Aussehen' },
      { pfad: 'chLeute.tick',            label: 'Tick' },
      { pfad: 'chLeute.wunsch',          label: 'Will' },
      { pfad: 'chLeute.geheimnis',       label: 'Verschweigt' },
      { pfad: 'chLeute.fraktion',        label: 'Verbunden mit' }
    ]
  },
  {
    titel: 'Raum oben (Krone, Galerien)',
    listen: [
      { pfad: 'chOrte.ortKrone',      label: 'In der Krone' },
      { pfad: 'chOrte.ortGalerie',    label: 'Oder in den Galerien' },
      { pfad: 'chOrte.geruchOben',    label: 'Riecht nach' },
      { pfad: 'chOrte.geraeuschOben', label: 'Klingt nach' },
      { pfad: 'chOrte.benutzbar',     label: 'Benutzbar' },
      { pfad: 'chOrte.versteckt',     label: 'Versteckt' }
    ]
  },
  {
    titel: 'Raum unten (Gewerk, Geflecht)',
    listen: [
      { pfad: 'chOrte.ortGewerk',      label: 'Im Gewerk' },
      { pfad: 'chOrte.ortGeflecht',    label: 'Oder im Geflecht' },
      { pfad: 'chOrte.geruchUnten',    label: 'Riecht nach' },
      { pfad: 'chOrte.geraeuschUnten', label: 'Klingt nach' },
      { pfad: 'chOrte.benutzbar',      label: 'Benutzbar' },
      { pfad: 'chOrte.versteckt',      label: 'Versteckt' }
    ]
  },
  {
    titel: 'Gegner',
    listen: [
      { pfad: 'chGegner.gegner',       label: 'Gegner' },
      { pfad: 'chGegner.besonderheit', label: 'Besonderheit' },
      { pfad: 'chGegner.ausweg',       label: 'Ohne Töten besiegen' }
    ]
  },
  {
    titel: 'Gegner ausrüsten',
    listen: [
      { pfad: 'chKampf.waffe',    label: 'Waffe' },
      { pfad: 'chKampf.ruestung', label: 'Rüstung' },
      { pfad: 'chKampf.elementar', label: 'Dazu vielleicht' }
    ]
  },
  {
    titel: 'Schrift-Zauber',
    listen: [
      { pfad: 'chMagie.schriftwort',  label: 'Wort' },
      { pfad: 'chMagie.ankuendigung', label: 'Kündigt sich an' },
      { pfad: 'chMagie.preis',        label: 'Preis' }
    ]
  },
  {
    titel: 'Wesen als Gegner',
    listen: [
      { pfad: 'chGegner.gegner',       label: 'Gegner' },
      { pfad: 'chMagie.gabeGegner',    label: 'Gabe' },
      { pfad: 'chMagie.ankuendigung',  label: 'Kündigt sich an' },
      { pfad: 'chGegner.ausweg',       label: 'Ohne Töten besiegen' }
    ]
  },
  {
    titel: 'Geweckte Maschine',
    listen: [
      { pfad: 'chWunder.maschine',     label: 'Maschine' },
      { pfad: 'chWunder.eigenheit',    label: 'Eigenheit vom Wecker' },
      { pfad: 'chWunder.maschineWill', label: 'Will jetzt' }
    ]
  },
  {
    titel: 'Liebling',
    listen: [
      { pfad: 'chWunder.liebling',      label: 'Liebling' },
      { pfad: 'chWunder.lieblingMacke', label: 'Macke' },
      { pfad: 'chWunder.halter',        label: 'Halter' }
    ]
  },
  {
    titel: 'Strandgut',
    listen: [
      { pfad: 'chWunder.strandgut',        label: 'Gefunden' },
      { pfad: 'chWunder.strandgutGefuehl', label: 'Fühlt sich an' }
    ]
  },
  {
    titel: 'Gerücht',
    listen: [
      { pfad: 'chStadt.geruecht', label: 'Man erzählt sich' },
      { pfad: 'chLeute.fraktion', label: 'Gehört bei jemandem von' }
    ]
  },
  {
    titel: 'Etwas stimmt nicht',
    listen: [
      { pfad: 'chStadt.stimmtNicht', label: 'Was auffällt' },
      { pfad: 'chOrte.geraeuschUnten', label: 'Dazu ein Geräusch' }
    ]
  },
  {
    titel: 'Komplikation',
    listen: [
      { pfad: 'chStadt.komplikation', label: 'Was passiert' }
    ]
  },
  {
    titel: 'Zufallsbegegnung',
    listen: [
      { pfad: 'chStadt.begegnung', label: 'Unterwegs' },
      { pfad: 'chStadt.wendung',   label: 'Und dann' }
    ]
  }
];

/* ------------------------------------------------------------
   EBENEN — für den Stadtplan der SL (Spielleitung → Welt (privat))
   ------------------------------------------------------------
   Von oben nach unten. „woerter“ sind die Wörter, an denen der
   Stadtplan einen eigenen Eintrag ohne feste Ebene erkennt (Zeile
   „Ebene:“ oder „Wo:“). Nur Allgemeinwissen, was jedes Kind in
   der Stadt weiß: Name, Spitzname, Stimmung. */
export const EBENEN_CIRRUSHEIM = [
  { schluessel: 'cirrus',  name: 'Cirrus',  beiname: 'die Krone',
    stimmung: 'Gärten, Sonne, saubere Luft, Stille',
    woerter: ['cirrus', 'krone'] },
  { schluessel: 'alto',    name: 'Alto',    beiname: 'die Galerien',
    stimmung: 'laut, eitel, alles käuflich',
    woerter: ['alto', 'galerien', 'luftschiffhafen'] },
  { schluessel: 'cumulus', name: 'Cumulus', beiname: 'das Gewerk',
    stimmung: 'Dampf, Ruß, Schichtglocken',
    woerter: ['cumulus', 'gewerk', 'lotplatz'] },
  { schluessel: 'stratus', name: 'Stratus', beiname: 'das Geflecht',
    stimmung: 'Netze, Seile, nie Sonne',
    woerter: ['stratus', 'geflecht', 'tauwerk'] },
  { schluessel: 'nimbus',  name: 'Nimbus',  beiname: 'der Schlund',
    stimmung: 'Wolkenmeer, Wetter, Stimmen',
    woerter: ['nimbus', 'schlund', 'wolkenmeer'] }
];
