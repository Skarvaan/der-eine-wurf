/* ============================================================
   TABELLEN-SETS — welche Welt die Zufallstabellen bedienen
   ============================================================

   Die SL wählt pro Runde ein Set (Spielleitung → Tabellen). Es
   bestimmt, was „Schnell erfinden“ am Spieltisch und die
   Kombiwürfe im Tabellen-Reiter ausspucken: In einer Cirrusheim-
   Runde heißen NSC dann „Ottilie von Sonnfeld“ statt irgendwie,
   und Räume riechen nach Kohle oder Zitronen aus dem Glashaus.

   Gespeichert im Gruppendokument als tabellenSet (Schlüssel aus
   SETS). Fehlt es, gilt das Grundset. Das Grundset bleibt auch bei
   einem anderen Set erreichbar, als zweite Gruppe darunter: Die
   allgemeinen Tabellen (Unheimliches, Bauteile …) passen fast
   überall.

   NEUES SET: eine Datei daten/tabellen-xyz.js im Format von
   daten/tabellen.js (Gruppenschlüssel mit eigenem Präfix!) und
   hier einen Eintrag in SETS.
   ============================================================ */

import { TABELLEN, KOMBIS } from './tabellen.js';
import { TABELLEN_CIRRUSHEIM, KOMBIS_CIRRUSHEIM, EBENEN_CIRRUSHEIM } from './tabellen-cirrusheim.js';
import { BEUTE_CIRRUSHEIM } from './beute-cirrusheim.js';

export const SETS = {
  grund: {
    name: 'Grundset',
    beschreibung: 'Allgemeine Tabellen für jede Welt: Menschen, Räume, Unheimliches, Technik, Wesen.',
    tabellen: TABELLEN,
    kombis: KOMBIS
  },
  cirrusheim: {
    name: 'Cirrusheim',
    beschreibung: 'Die Wolkenstadt: fünf Ebenen von der Krone bis zum Geflecht, Gilden, Lieblinge, geweckte Maschinen, Strandgut aus dem Wolkenmeer.',
    tabellen: TABELLEN_CIRRUSHEIM,
    kombis: KOMBIS_CIRRUSHEIM,
    // Beute-Generator der SL (beute.js). Sets ohne beute zeigen dort nur einen Hinweis.
    beute: BEUTE_CIRRUSHEIM,
    // Stadtplan der SL in Welt (privat): Ebenen von oben nach unten
    ebenen: EBENEN_CIRRUSHEIM
  }
};

/** Schlüssel des Sets dieser Runde */
export function setSchluessel(gruppe) {
  return SETS[gruppe?.tabellenSet] ? gruppe.tabellenSet : 'grund';
}

/** Beute-Daten des Sets dieser Runde, oder null */
export function beuteFuer(gruppe) {
  return SETS[setSchluessel(gruppe)].beute || null;
}

/** Ebenen (Stadtplan) des Sets dieser Runde, oder null */
export function ebenenFuer(gruppe) {
  return SETS[setSchluessel(gruppe)].ebenen || null;
}

/** Alle Tabellen beider Sets zum Nachschlagen per Pfad. Die
    Schlüssel überschneiden sich nicht (Präfix je Set). */
const ALLE_TABELLEN = Object.assign({}, ...Object.values(SETS).map(s => s.tabellen));

export function eintraegeVon(pfad) {
  const [g, l] = String(pfad).split('.');
  return ALLE_TABELLEN[g]?.listen[l]?.eintraege || [];
}

/**
 * Was gezeigt wird: erst das gewählte Set, dann (falls ein
 * anderes als das Grundset gewählt ist) das Grundset.
 * [{ schluessel, name, beschreibung, tabellen, kombis, haupt }]
 */
export function setsFuer(gruppe) {
  const aktiv = setSchluessel(gruppe);
  const liste = [{ schluessel: aktiv, ...SETS[aktiv], haupt: true }];
  if (aktiv !== 'grund') liste.push({ schluessel: 'grund', ...SETS.grund, haupt: false });
  return liste;
}
