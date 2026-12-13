/* ============================================================
   VERWEISE — Knöpfe im Text, die zu Regeln und Einträgen springen
   ============================================================

   Schreibweise im Text:   [[Regel: Gegner]]   [[Welt: Die Gilde]]
                           [[Ort: Gasthaus Zum Kessel]]
                           [[Person: Jorge]]   [[Indiz: Erde]]
                           [[Journal: Die Nacht in der Werkstatt]]

   Warum so und nicht mit IDs: Der Text bleibt lesbar, auch wo er
   als reiner Text auftaucht (PDF, Kopie in eine Nachricht), und
   man kann ihn notfalls von Hand tippen. Gesucht wird über den
   Titel, ohne Rücksicht auf Groß- und Kleinschreibung. Benennt
   jemand einen Eintrag um, zeigt der Knopf ins Leere; dann fällt
   der Sprung auf eine Suche nach dem Titel zurück.

   Diese Datei hat bewusst KEINE Abhängigkeit zu app.js oder
   Firebase: Der Regel-Renderer (auch auf der öffentlichen Seite)
   benutzt textMitVerweisen. Was ein Klick bewirkt, entscheidet
   der Spielbereich: Hier wird nur das Ereignis „verweis-oeffnen“
   ausgelöst, app.js springt dann dorthin.

   Woher die Rückverweise („Erwähnt in …“) und die Auswahl im
   Fenster ihre Ziele kennen: Die Module melden ihre Daten mit
   verweisQuelleSetzen an (geteilt.js die Einträge aus „Gemeinsam“,
   app.js die Regeln und Hausregeln).
   ============================================================ */

/* Art im Text (klein geschrieben) → interne Art. Mehrere Wörter
   pro Art, weil man am Tisch nicht nachschlagen will, ob es
   „Welt“ oder „Weltbuch“ heißt. */
const ART_AUS_WORT = {
  regel: 'regel', hausregel: 'regel',
  welt: 'welt', weltbuch: 'welt',
  ort: 'ort', person: 'nsc', nsc: 'nsc',
  indiz: 'indiz', hinweis: 'indiz', journal: 'journal'
};

/* Wie die Art im Text geschrieben wird und wie sie heißt */
export const VERWEIS_ARTEN = {
  regel:   { wort: 'Regel',   name: 'Regel' },
  welt:    { wort: 'Welt',    name: 'Weltbuch' },
  ort:     { wort: 'Ort',     name: 'Ort' },
  nsc:     { wort: 'Person',  name: 'Person' },
  indiz:   { wort: 'Indiz',   name: 'Indiz' },
  journal: { wort: 'Journal', name: 'Journal' }
};

const REIHENFOLGE = ['welt', 'ort', 'nsc', 'indiz', 'journal', 'regel'];

const MUSTER = /\[\[\s*([^\]:]+?)\s*:\s*([^\]]+?)\s*\]\]/g;

function maskiert(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Alle Verweise in einem Text als [{ art, ziel }] */
export function verweiseIn(text) {
  const liste = [];
  for (const m of String(text || '').matchAll(MUSTER)) {
    const art = ART_AUS_WORT[m[1].trim().toLowerCase()];
    if (art) liste.push({ art, ziel: m[2].trim() });
  }
  return liste;
}

function knopfHtml(art, zielMaskiert) {
  return `<button type="button" class="verweis verweis-${art}" data-verweis-art="${art}" data-verweis-ziel="${zielMaskiert}"
    title="${VERWEIS_ARTEN[art].name}: ${zielMaskiert}"><span class="verweis-art">${VERWEIS_ARTEN[art].name}</span>${zielMaskiert}</button>`;
}

/**
 * Macht aus einem schon maskierten HTML-Text die Verweis-Knöpfe.
 * Läuft NACH dem Maskieren: Die eckigen Klammern und der
 * Doppelpunkt überstehen das unverändert, und der Titel im Knopf
 * ist dadurch bereits sicher.
 */
export function verweiseErsetzen(maskierterText) {
  return String(maskierterText).replace(MUSTER, (ganz, wort, ziel) => {
    const art = ART_AUS_WORT[wort.trim().toLowerCase()];
    return art ? knopfHtml(art, ziel.trim()) : ganz;
  });
}

/** Benutzertext → sicheres HTML mit Verweis-Knöpfen */
export function textMitVerweisen(roh) {
  return verweiseErsetzen(maskiert(roh));
}

/* Überschriften der farbigen Kästen in feldTextHtml(). Schlüssel
   sind die Stile, die stilVon() liefert (FELD_STIL in sl.js). */
/* Welche Felder eines Welteintrags wie aussehen. Die Pakete schreiben
   ihre Texte als Zeilen „Feld: Inhalt“. „geheim“ = nur SL-Wissen (rot),
   „kampf“ = brauchst du im Kampf (Messing), „gut“ = friedliche Lösung
   (grün), „vorlesen“ = darf so an den Tisch. Benutzt von sl.js (Welt
   privat) und suche.js. */
export const FELD_STIL = {
  'Besonderheit': 'kampf', 'Proben': 'kampf', 'Kann': 'kampf',
  'Ohne Töten': 'gut', 'Gut für': 'nutzen',
  'Verschweigt': 'geheim', 'Geheimnis': 'geheim', 'Geheim': 'geheim', 'Wahrheit': 'geheim',
  'SL': 'geheim', 'Im Fall Lenz': 'geheim', 'Später': 'geheim', 'Wenn niemand eingreift': 'geheim',
  'Spielertext': 'vorlesen', 'Am Tisch': 'tipp',
  'Wo': '', 'Haken': 'kampf', 'Gefahr': 'kampf', 'Versteckt': 'geheim', 'Lösung': 'geheim', 'Hilfe': 'tipp',
  'Vorschlag': 'geheim', 'Geben an': 'geben'
};

export const KASTEN_TITEL = {
  vorlesen: 'Zum Vorlesen',
  kampf:    'Im Kampf',
  gut:      'Ohne Töten',
  geheim:   'Nur für die Spielleitung',
  tipp:     'Am Tisch',
  nutzen:   'Gut für',
  // Wer eine Information bekommen soll (Lore-Einträge nach einem Abend)
  geben:    'Weitergeben an'
};

/**
 * Text mit Zeilen „Feld: Inhalt“ im Stil eines Regelbuchs.
 * Benutzt von Welt (privat) in sl.js und vom Weltbuch in geteilt.js.
 *
 * - Normale Felder: „**Feld.** Inhalt“ als Absatz, wie in einem
 *   Werteblock. Liest sich schneller als eine zweispaltige Tabelle
 *   und lässt lange Texte nicht in eine schmale Spalte quetschen.
 * - Felder mit Stil (stilVon(name) → 'geheim' | 'kampf' | 'gut' |
 *   'vorlesen' | 'tipp'): aufeinanderfolgende gleiche landen in einem
 *   farbigen Kasten mit Überschrift, so springt „Nur für die SL“
 *   sofort ins Auge.
 * - Viele kurze Felder ohne Stil (Preislisten, Löhne): als Liste mit
 *   Punktlinie zwischen Name und Wert, wie eine Speisekarte.
 * - Freie Absätze bleiben an ihrer Stelle.
 * Mit weniger als zwei Feldzeilen bleibt es ein normaler Absatz.
 */
export function feldTextHtml(roh, stilVon = () => '') {
  const zeilen = String(roh || '').split('\n').filter(z => z.trim()).map(zeile => {
    const t = zeile.match(/^([A-ZÄÖÜ0-9„][^:]{0,60}):\s+(.+)$/);
    return t ? { name: t[1].trim(), wert: t[2].trim(), stil: stilVon(t[1].trim()) || '' } : { absatz: zeile.trim() };
  });
  const felder = zeilen.filter(z => z.name);
  if (felder.length < 2) return `<div class="buch"><p class="buch-absatz">${textMitVerweisen(roh || '')}</p></div>`;

  // Preisliste? Mindestens drei Felder, alle kurz und ohne Stil
  const liste = felder.length >= 3 && felder.every(f => !f.stil && f.wert.length <= 60);

  // In Blöcke gleicher Sorte zerlegen: absatz | liste | feld | kasten:stil
  const bloecke = [];
  zeilen.forEach(z => {
    const sorte = z.absatz ? 'absatz' : liste ? 'liste' : z.stil ? 'kasten:' + z.stil : 'feld';
    const letzter = bloecke[bloecke.length - 1];
    if (letzter && letzter.sorte === sorte && sorte !== 'absatz') letzter.zeilen.push(z);
    else bloecke.push({ sorte, zeilen: [z] });
  });

  // Im Kasten „Ohne Töten“ muss nicht noch einmal „Ohne Töten.“ stehen
  const feld = (z, titel = '') => `<p class="buch-feld">${z.name === titel || z.name === 'SL' ? '' : `<b class="buch-name">${maskiert(z.name)}.</b> `}${textMitVerweisen(z.wert)}</p>`;
  return `<div class="buch">${bloecke.map(b => {
    if (b.sorte === 'absatz') return `<p class="buch-absatz">${textMitVerweisen(b.zeilen[0].absatz)}</p>`;
    if (b.sorte === 'liste') return `<ul class="buch-liste">${b.zeilen.map(z =>
      `<li><span class="buch-liste-name">${maskiert(z.name)}</span><span class="buch-liste-punkte" aria-hidden="true"></span><span class="buch-liste-wert">${textMitVerweisen(z.wert)}</span></li>`).join('')}</ul>`;
    if (b.sorte === 'feld') return b.zeilen.map(feld).join('');
    const stil = b.sorte.slice(7);
    return `<aside class="buch-kasten kasten-${stil}"><h5>${KASTEN_TITEL[stil] || ''}</h5>${b.zeilen.map(z => feld(z, KASTEN_TITEL[stil])).join('')}</aside>`;
  }).join('')}</div>`;
}

/* ------------------------------------------------------------
   Quellen: wer kann verlinkt werden, wer verlinkt wohin
   ------------------------------------------------------------ */

/* name → [{ art, titel, text }]. „regeln“ hat keinen Text, der
   verlinkt (feste Regeln enthalten keine Verweise), aber Titel als
   Ziele; „hausregeln“ hat beides. */
const quellen = {};

export function verweisQuelleSetzen(name, liste) {
  quellen[name] = liste || [];
  document.dispatchEvent(new CustomEvent('verweise-geaendert', { detail: { name } }));
}

export function verweisZiele() {
  return Object.values(quellen).flat().filter(z => z.titel);
}

const gleich = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Wer verweist auf diese Regel oder diesen Eintrag? */
export function rueckverweise(art, titel) {
  return verweisZiele().filter(q =>
    q.text && !(q.art === art && gleich(q.titel, titel))
    && verweiseIn(q.text).some(v => v.art === art && gleich(v.ziel, titel)));
}

export function rueckverweiseHtml(art, titel) {
  const liste = rueckverweise(art, titel);
  if (!liste.length) return '';
  return `<div class="rueckverweise"><span class="rueckverweise-titel">Erwähnt in</span>
    ${liste.map(q => knopfHtml(q.art, maskiert(q.titel))).join('')}</div>`;
}

/* ------------------------------------------------------------
   Klick auf einen Verweis: ein Ereignis, sonst nichts. Einmal am
   Dokument angemeldet, damit es für jeden neu gezeichneten Knopf
   gilt, ohne dass jedes Modul selbst binden muss.
   ------------------------------------------------------------ */
document.addEventListener('click', (ev) => {
  const knopf = ev.target.closest?.('.verweis[data-verweis-art]');
  if (!knopf) return;
  ev.preventDefault();
  ev.stopPropagation();
  document.dispatchEvent(new CustomEvent('verweis-oeffnen', {
    detail: { art: knopf.dataset.verweisArt, ziel: knopf.dataset.verweisZiel }
  }));
});

/* ------------------------------------------------------------
   „Verweis einfügen“: ein Knopf unter einem Textfeld öffnet eine
   durchsuchbare Liste aller Ziele. Ein Tipp fügt [[Art: Titel]]
   an der Schreibmarke ein, damit niemand die Schreibweise lernen
   muss.
   ------------------------------------------------------------ */

/** Hüllt ein Textfeld ein und hängt den Knopf darunter. */
export function verlinkbar(feldHtml) {
  return `<div class="verlinkbar">${feldHtml}
    <button type="button" class="knopf-klein verlinken-knopf"><span aria-hidden="true">↗</span> Verweis einfügen</button></div>`;
}

let fenster = null;
let zielFeld = null;
let merkStart = 0, merkEnde = 0;

function fensterBauen() {
  fenster = document.createElement('dialog');
  fenster.className = 'verweis-dialog';
  fenster.innerHTML = `
    <div class="anmelde-karte">
      <h2>Verweis einfügen</h2>
      <p class="leise" style="margin-bottom:10px">Antippen fügt einen Knopf in den Text ein, der dorthin springt.</p>
      <label class="feld"><span>Suchen</span>
        <input type="search" class="verweis-suche" placeholder="z. B. Gegner, Gilde, Kessel"></label>
      <div class="verweis-filter">
        <button type="button" class="untertab aktiv" data-verweis-filter="">Alle</button>
        ${Object.entries(VERWEIS_ARTEN).map(([k, a]) =>
          `<button type="button" class="untertab" data-verweis-filter="${k}">${a.name}</button>`).join('')}
      </div>
      <div class="verweis-liste"></div>
      <p class="wechsel"><a href="#" class="verweis-zu">Schließen</a></p>
    </div>`;
  document.body.appendChild(fenster);

  let filter = '';
  const liste = fenster.querySelector('.verweis-liste');
  const suche = fenster.querySelector('.verweis-suche');

  const zeichnen = () => {
    const s = suche.value.trim().toLowerCase();
    // Doppelte Titel (gleiche Art) nur einmal zeigen
    const gesehen = new Set();
    const ziele = verweisZiele()
      .filter(z => VERWEIS_ARTEN[z.art])
      .filter(z => !filter || z.art === filter)
      .filter(z => !s || z.titel.toLowerCase().includes(s))
      .filter(z => { const k = z.art + '|' + z.titel.toLowerCase(); if (gesehen.has(k)) return false; gesehen.add(k); return true; })
      // Eigene Einträge vor den Regeln: Davon gibt es weniger, und
      // man sucht sie öfter. Innerhalb einer Art bleibt die Reihenfolge.
      .sort((a, b) => REIHENFOLGE.indexOf(a.art) - REIHENFOLGE.indexOf(b.art))
      .slice(0, 80);
    liste.innerHTML = ziele.length
      ? ziele.map(z => `<button type="button" class="verweis-wahl" data-art="${z.art}" data-titel="${maskiert(z.titel)}">
          <span class="verweis-art">${VERWEIS_ARTEN[z.art].name}</span>${maskiert(z.titel)}</button>`).join('')
      : '<p class="leise">Nichts gefunden.</p>';
  };

  suche.addEventListener('input', zeichnen);
  fenster.querySelectorAll('[data-verweis-filter]').forEach(k => k.addEventListener('click', () => {
    filter = k.dataset.verweisFilter;
    fenster.querySelectorAll('[data-verweis-filter]').forEach(x => x.classList.toggle('aktiv', x === k));
    zeichnen();
  }));
  liste.addEventListener('click', (ev) => {
    const wahl = ev.target.closest('.verweis-wahl');
    if (!wahl || !zielFeld) return;
    const einfuegen = `[[${VERWEIS_ARTEN[wahl.dataset.art].wort}: ${wahl.dataset.titel}]]`;
    const v = zielFeld.value;
    // Ein Leerzeichen davor, wenn direkt an ein Wort angefügt würde
    const davor = merkStart > 0 && !/\s/.test(v[merkStart - 1]) ? ' ' : '';
    zielFeld.value = v.slice(0, merkStart) + davor + einfuegen + v.slice(merkEnde);
    // „input“ auslösen, damit die Module die Änderung mitbekommen
    // (Änderungspuffer, „ungespeichert“-Markierung usw.)
    zielFeld.dispatchEvent(new Event('input', { bubbles: true }));
    fenster.close();
    const pos = merkStart + davor.length + einfuegen.length;
    zielFeld.focus();
    try { zielFeld.setSelectionRange(pos, pos); } catch (e) {}
  });
  fenster.querySelector('.verweis-zu').addEventListener('click', (ev) => { ev.preventDefault(); fenster.close(); });
  fenster._zeichnen = zeichnen;
}

document.addEventListener('click', (ev) => {
  const knopf = ev.target.closest?.('.verlinken-knopf');
  if (!knopf) return;
  zielFeld = knopf.closest('.verlinkbar')?.querySelector('textarea, input[type="text"]');
  if (!zielFeld) return;
  // Schreibmarke merken, bevor das Fenster den Fokus nimmt
  merkStart = zielFeld.selectionStart ?? zielFeld.value.length;
  merkEnde = zielFeld.selectionEnd ?? merkStart;
  if (!fenster) fensterBauen();
  fenster.querySelector('.verweis-suche').value = '';
  fenster._zeichnen();
  fenster.showModal();
});
