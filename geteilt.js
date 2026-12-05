/* ============================================================
   ZONE „GEMEINSAM“
   ============================================================

   Der Bereich, den alle sehen. Vier Arten von Einträgen:

     journal   Tagebuch der Gruppe — hier dürfen ALLE schreiben
     indiz     gefundene Hinweise — nur der Spielleiter legt an
     ort       Orte und Karten — nur der Spielleiter
     nsc       bekannte Personen — nur der Spielleiter
     welt      das Weltbuch: alles über die Welt, gegliedert nach
               Bereichen (bereich). Nur die SL schreibt. Anders als
               die übrigen Reiter nicht nach Datum, sondern wie ein
               Buch nach Bereichen sortiert, zum Nachschlagen.

   Texte dürfen Verweise enthalten ([[Regel: Gegner]], siehe
   daten/verweise.js). Unter jedem Eintrag steht, wer auf ihn
   verweist („Erwähnt in“).

   Diese Beschränkung ist nicht nur Oberfläche: Die
   Sicherheitsregeln in firestore.rules lassen Spieler
   ausschließlich Journaleinträge schreiben.

   Der Spielleiter legt Einträge hier drüben an oder schiebt
   sie aus seinem eigenen Bereich herüber (siehe sl.js).
   ============================================================ */

import { Geteilt } from './speicher.js';
import { $, $$, sicher, sitzung, merkeAbo, zeitpunkt, status, nutzerTippt, hatOffeneAenderungen } from './app.js';
import { textMitVerweisen, verlinkbar, verweisQuelleSetzen, rueckverweiseHtml } from './daten/verweise.js';
import { symbol } from './daten/regeln-render.js';

const TYP_BEZEICHNUNG = {
  journal: 'Journal',
  welt:    'Weltbuch',
  indiz:   'Indiz',
  ort:     'Ort',
  nsc:     'Person'
};

const TYP_HINWEIS = {
  alles:   'Alles, was in der Runde festgehalten wurde, neueste zuerst. Gewürfelt wird am Tisch, hier sammelt sich, was dabei passiert ist.',
  journal: 'Was ist passiert? Jeder darf schreiben — auch aus Sicht des eigenen Charakters.',
  welt:    'Alles über eure Welt zum Nachschlagen: Orte, Wesen, Magie, Geschichte. Schreibt die Spielleitung. Knöpfe im Text springen direkt zur passenden Regel oder zum Eintrag.',
  indiz:   'Was ihr gefunden habt. Legt der Spielleiter an, sobald es entdeckt wurde.',
  ort:     'Orte, Karten, Beschreibungen. Für Karten einen Bildlink einfügen.',
  nsc:     'Menschen, denen ihr begegnet seid — und was ihr über sie wisst.'
};

/* Bereiche des Weltbuchs, in dieser Reihenfolge. Grob genug, dass
   jede Runde (Steampunk, Fantasy, Horror …) etwas damit anfangen
   kann; was nirgends passt, landet in „Sonstiges“. */
export const WELT_BEREICHE = [
  ['Überblick',                   'welt'],
  ['Länder und Orte',             'karte'],
  ['Wesen und Völker',            'funke'],
  ['Magie und Übernatürliches',   'kerze'],
  ['Geschichte und Legenden',     'buch'],
  ['Gruppen und Mächte',          'gruppe'],
  ['Alltag, Technik und Handel',  'zahnrad'],
  ['Sonstiges',                   'feder']
];
const BEREICH_NAMEN = WELT_BEREICHE.map(b => b[0]);
const bereichVon = (e) => BEREICH_NAMEN.includes(e.bereich) ? e.bereich : 'Sonstiges';

/* Aufgeklappte Bereiche überleben das Neuzeichnen */
const offeneBereiche = new Set(['Überblick']);

const gleich = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

let gid = null;
let alle = [];
let aktiverTyp = 'alles';
let suche = '';

/* „Neu“-Markierung: Was seit dem letzten „Alles gelesen“ von
   jemand anderem eingetragen wurde. Gemerkt pro Runde auf diesem
   Gerät (localStorage), denn wer was gelesen hat, ist keine
   Information, die in die Datenbank gehört. */
const gesehenSchluessel = () => `dew:gesehen:${gid}`;
function gesehenBis() {
  try { return parseInt(localStorage.getItem(gesehenSchluessel()) || '0', 10); } catch (e) { return 0; }
}
function istNeu(e) {
  return e.autorUid !== sitzung.nutzer?.uid && (e.angelegt?.seconds || 0) * 1000 > gesehenBis();
}

/** Zahl der neuen Einträge am Zonenknopf „Gemeinsam“ */
function neuZaehlerSetzen() {
  const knopf = $('zone-knopf-geteilt');
  if (!knopf) return;
  const zahl = alle.filter(istNeu).length;
  if (zahl) knopf.dataset.neu = String(zahl); else delete knopf.dataset.neu;
}
let aboBeenden = null;
let zeichnenAusstehend = false;

/* Siehe charakter.js: nicht neu zeichnen, solange getippt wird —
   sonst verliert man mitten im Journaleintrag den Text. */
function zeichnenSicher() {
  if (nutzerTippt() || hatOffeneAenderungen()) { zeichnenAusstehend = true; return; }
  zeichnenAusstehend = false;
  zeichnen();
}

document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (zeichnenAusstehend && !nutzerTippt()) zeichnenSicher();
  }, 120);
});

document.addEventListener('gespeichert', () => zeichnenSicher());

// Rückverweise aus Hausregeln: neu zeichnen, wenn sich die ändern.
// Die eigenen Einträge zeichnen sich über das Abo ohnehin neu.
document.addEventListener('verweise-geaendert', (ev) => {
  if (gid && ev.detail?.name !== 'geteilt') zeichnenSicher();
});

export function beendeGeteilt() {
  if (aboBeenden) { aboBeenden(); aboBeenden = null; }
  alle = [];
}

export function starteGeteilt(gruppenId) {
  gid = gruppenId;

  // Untertabs
  $$('#geteilt-tabs .untertab').forEach(tab => {
    tab.addEventListener('click', () => {
      aktiverTyp = tab.dataset.typ;
      $$('#geteilt-tabs .untertab').forEach(t => t.classList.toggle('aktiv', t === tab));
      zeichnen();
    });
  });

  aboBeenden = Geteilt.abonnieren(gid, (eintraege) => {
    // Neueste zuerst
    alle = eintraege.sort((a, b) => (b.angelegt?.seconds || 0) - (a.angelegt?.seconds || 0));
    // Für Verweise: Ziele für das Auswahlfenster und Texte für die
    // Rückverweise („Erwähnt in“) an Regeln und anderen Einträgen.
    verweisQuelleSetzen('geteilt', alle.map(e => ({ art: e.typ, titel: e.titel, text: e.text })));
    neuZaehlerSetzen();
    zeichnenSicher();
  });
  merkeAbo(aboBeenden);
}

/* ============================================================
   ZEICHNEN
   ============================================================ */

function zeichnen() {
  const behaelter = $('geteilt-bereich');
  if (!behaelter) return;

  const s = suche.trim().toLowerCase();
  const eintraege = alle
    .filter(e => aktiverTyp === 'alles' || e.typ === aktiverTyp)
    .filter(e => !s || `${e.titel} ${e.text} ${e.autorName}`.toLowerCase().includes(s));
  const neue = alle.filter(istNeu).length;

  // Wer darf hier etwas anlegen? Spieler nur ins Journal; in
  // „Alles“ landet ihr Eintrag deshalb automatisch dort.
  const darfAnlegen = sitzung.istSL || aktiverTyp === 'journal' || aktiverTyp === 'alles';

  behaelter.innerHTML = `
    ${darfAnlegen ? formular(!alle.length) : ''}
    <div class="karte karte-geteilt">
      <div class="karte-kopf">
        <h2>${aktiverTyp === 'alles' ? 'Chronik' : TYP_BEZEICHNUNG[aktiverTyp]}</h2>
        <span class="hinweis">${TYP_HINWEIS[aktiverTyp]}</span>
      </div>
      <div class="chronik-werkzeuge">
        <label class="feld"><span>Durchsuchen</span>
          <input type="search" id="geteilt-suche" value="${sicher(suche)}" placeholder="z. B. Jorge, Schlüssel, Kirchturm"></label>
        ${neue ? `<button type="button" class="knopf-klein" id="btn-gelesen">${neue} neu · alles gelesen</button>` : ''}
      </div>
      ${eintraege.length
        ? (aktiverTyp === 'welt' ? weltbuchHtml(eintraege, !!s) : tageGruppiert(eintraege))
        : `<p class="leise">${s ? 'Nichts gefunden.'
            : aktiverTyp === 'welt'
              ? (sitzung.istSL ? 'Das Weltbuch ist noch leer. Oben „Für alle festhalten“ aufklappen und den ersten Eintrag schreiben, zum Beispiel einen Überblick über eure Welt.'
                               : 'Die Spielleitung hat noch nichts ins Weltbuch geschrieben.')
              : 'Noch nichts hier. Was am Tisch passiert, lässt sich oben festhalten.'}</p>`}
    </div>
  `;

  behaelter.querySelector('.schreib-karte')?.addEventListener('toggle', (ev) => {
    schreibenOffen = ev.target.open;
  });

  if (darfAnlegen) bindeFormular();
  bindeEintraege(behaelter);

  behaelter.querySelectorAll('.weltbuch-bereich').forEach(d => d.addEventListener('toggle', () => {
    if (d.open) offeneBereiche.add(d.dataset.bereich); else offeneBereiche.delete(d.dataset.bereich);
  }));

  // Bei jeder Eingabe neu zeichnen und den Fokus samt Schreibmarke
  // zurück ins Suchfeld setzen, sonst tippt man ins Leere.
  $('geteilt-suche')?.addEventListener('input', (ev) => {
    suche = ev.target.value;
    const pos = ev.target.selectionStart;
    zeichnen();
    const feld = $('geteilt-suche');
    if (feld) { feld.focus(); feld.setSelectionRange(pos, pos); }
  });
  $('btn-gelesen')?.addEventListener('click', () => {
    try { localStorage.setItem(gesehenSchluessel(), String(Date.now())); } catch (e) {}
    neuZaehlerSetzen();
    zeichnen();
  });
}

/** Das Weltbuch: Bereiche zum Aufklappen, darin die Einträge in
    der Reihenfolge, in der sie geschrieben wurden (wie Kapitel
    eines Buchs). Beim Suchen ist alles aufgeklappt. */
function weltbuchHtml(eintraege, suchend) {
  return WELT_BEREICHE.map(([bereich, icon]) => {
    const liste = eintraege.filter(e => bereichVon(e) === bereich)
      .sort((a, b) => (a.angelegt?.seconds || 0) - (b.angelegt?.seconds || 0));
    if (!liste.length) return '';
    return `
      <details class="klapp-kapitel weltbuch-bereich" data-bereich="${sicher(bereich)}" ${suchend || offeneBereiche.has(bereich) ? 'open' : ''}>
        <summary>
          <span class="kapitel-icon">${symbol(icon)}</span>
          <span class="klapp-kapitel-text"><b>${sicher(bereich)}</b>
            <small>${sicher(liste.map(e => e.titel || 'Ohne Titel').join(' · '))}</small></span>
          <span class="klapp-zahl">${liste.length}</span>
        </summary>
        <div class="klapp-inhalt">${liste.map(eintrag).join('')}</div>
      </details>`;
  }).join('');
}

/** Springt zu einem Eintrag (Ziel eines Verweises). Gibt false
    zurück, wenn es keinen mit diesem Titel gibt; dann steht der
    Titel im Suchfeld, so findet man Umbenanntes meist trotzdem. */
export function geteiltZeigen(art, ziel) {
  if (!TYP_BEZEICHNUNG[art]) return false;
  aktiverTyp = art;
  suche = '';
  $$('#geteilt-tabs .untertab').forEach(t => t.classList.toggle('aktiv', t.dataset.typ === art));
  const e = alle.find(x => x.typ === art && gleich(x.titel, ziel));
  if (!e) {
    suche = ziel;
    zeichnen();
    return false;
  }
  if (art === 'welt') offeneBereiche.add(bereichVon(e));
  zeichnen();
  const el = document.querySelector(`#geteilt-bereich .eintrag[data-id="${e.id}"]`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('aufleuchten'); void el.offsetWidth; el.classList.add('aufleuchten');
  }
  return true;
}

/** Einträge nach Tag zusammenfassen: Am Spieltisch denkt man in
    Abenden („letztes Mal“), nicht in einer endlosen Liste. */
function tageGruppiert(eintraege) {
  const tage = [];
  eintraege.forEach(e => {
    const datum = e.angelegt?.toDate ? e.angelegt.toDate() : null;
    const tag = datum
      ? datum.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
      : 'Gerade eben';
    const letzter = tage[tage.length - 1];
    if (letzter && letzter.tag === tag) letzter.liste.push(e);
    else tage.push({ tag, liste: [e] });
  });
  return tage.map(t => `
    <h3 class="chronik-tag">${sicher(t.tag)}</h3>
    ${t.liste.map(eintrag).join('')}`).join('');
}

/* Das Formular steht oben, aber zugeklappt: Meist wird gelesen,
   nicht geschrieben. Ob es offen ist, überlebt das Neuzeichnen
   (neuer Eintrag eines anderen), sonst klappt es einem unter den
   Fingern zu. Ohne einen einzigen Eintrag ist es gleich offen. */
let schreibenOffen = false;

function formular(leer = false) {
  // In „Alles“ wählt die SL die Art; Spieler schreiben immer ins Journal.
  const artWahl = aktiverTyp === 'alles' && sitzung.istSL;
  const titel = sitzung.istSL ? 'Für alle festhalten' : 'Ins Journal schreiben';
  return `
    <details class="karte schreib-karte" ${schreibenOffen || leer ? 'open' : ''}>
      <summary><span class="schreib-plus" aria-hidden="true">+</span> ${titel}</summary>
      <div class="karte-kopf">
        <span class="hinweis">${sitzung.istSL
          ? 'Was die Gruppe erfahren oder erlebt hat. Alle in der Runde sehen es sofort.'
          : 'Was ist passiert, was hat deine Figur erfahren? Alle in der Runde lesen mit. Private Gedanken gehören ins Notizbuch auf deinem Bogen.'}</span>
      </div>
      ${artWahl ? `
      <label class="feld"><span>Art</span>
        <select id="neu-art">
          ${Object.entries(TYP_BEZEICHNUNG).map(([k, b]) => `<option value="${k}">${b}</option>`).join('')}
        </select></label>` : ''}
      ${sitzung.istSL && (artWahl || aktiverTyp === 'welt') ? `
      <label class="feld" id="neu-bereich-feld" ${aktiverTyp === 'welt' ? '' : 'hidden'}><span>Bereich im Weltbuch</span>
        <select id="neu-bereich">
          ${BEREICH_NAMEN.map(b => `<option>${sicher(b)}</option>`).join('')}
        </select></label>` : ''}
      <label class="feld">
        <span>Überschrift</span>
        <input type="text" id="neu-titel" placeholder="${aktiverTyp === 'journal' ? 'z. B. Die Nacht in der Werkstatt' : 'Kurzer Name'}">
      </label>
      <div class="feld">
        <span>Text</span>
        ${verlinkbar('<textarea id="neu-text" rows="4" aria-label="Text"></textarea>')}
      </div>
      ${aktiverTyp === 'ort' || aktiverTyp === 'welt' || artWahl ? `
      <label class="feld">
        <span>Bildlink (optional), für Karten und Skizzen</span>
        <input type="url" id="neu-bild" placeholder="https://…">
      </label>` : ''}
      <button type="button" class="knopf knopf-haupt" id="btn-neu">Eintragen</button>
    </details>`;
}

function eintrag(e) {
  const darfAendern = sitzung.istSL || (e.typ === 'journal' && e.autorUid === sitzung.nutzer.uid);

  return `
    <div class="eintrag ${istNeu(e) ? 'ist-neu' : ''}" data-id="${e.id}">
      <div class="eintrag-kopf">
        <h4>${sicher(e.titel || 'Ohne Titel')}</h4>
        ${istNeu(e) ? '<span class="marke neu">neu</span>' : ''}
        <span class="marke ${e.typ}">${TYP_BEZEICHNUNG[e.typ] || e.typ}</span>
      </div>
      ${e.typ === 'welt' && aktiverTyp !== 'welt' ? `<p class="leise eintrag-bereich">Weltbuch · ${sicher(bereichVon(e))}</p>` : ''}
      ${e.bild ? `<img src="${sicher(e.bild)}" alt="" style="max-width:100%;border-radius:8px;margin-bottom:8px">` : ''}
      <p>${textMitVerweisen(e.text || '')}</p>
      ${rueckverweiseHtml(e.typ, e.titel)}
      <div class="eintrag-fuss">
        <span class="leise" style="font-size:13px">${sicher(e.autorName || '')} · ${zeitpunkt(e.angelegt)}</span>
        ${darfAendern ? `
          <button type="button" class="knopf-klein" data-aendern="${e.id}">Ändern</button>
          <button type="button" class="knopf-klein knopf-gefahr" data-weg="${e.id}">Löschen</button>` : ''}
      </div>
    </div>`;
}

/* ============================================================
   EREIGNISSE
   ============================================================ */

function bindeFormular() {
  // Den Bereich nur zeigen, wenn als Art „Weltbuch“ gewählt ist
  $('neu-art')?.addEventListener('change', (ev) => {
    const feld = $('neu-bereich-feld');
    if (feld) feld.hidden = ev.target.value !== 'welt';
  });
  $('btn-neu').addEventListener('click', async () => {
    const titel = $('neu-titel').value.trim();
    const text  = $('neu-text').value.trim();
    const bild  = $('neu-bild')?.value.trim() || '';
    const typ = aktiverTyp !== 'alles' ? aktiverTyp
      : (sitzung.istSL ? ($('neu-art')?.value || 'journal') : 'journal');

    if (!titel && !text) return;

    const daten = { typ, titel, text, bild };
    if (typ === 'welt') daten.bereich = $('neu-bereich')?.value || 'Sonstiges';

    $('btn-neu').disabled = true;
    try {
      await Geteilt.anlegen(gid, daten);
      $('neu-titel').value = '';
      $('neu-text').value = '';
      if ($('neu-bild')) $('neu-bild').value = '';
      status('eingetragen');
    } catch (fehler) {
      console.error(fehler);
      alert('Der Eintrag konnte nicht gespeichert werden. Darfst du hier schreiben?');
    } finally {
      $('btn-neu').disabled = false;
    }
  });
}

function bindeEintraege(behaelter) {

  behaelter.querySelectorAll('[data-weg]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      if (!confirm('Diesen Eintrag löschen?')) return;
      await Geteilt.loeschen(gid, knopf.dataset.weg);
    });
  });

  behaelter.querySelectorAll('[data-aendern]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const e = alle.find(x => x.id === knopf.dataset.aendern);
      if (!e) return;
      bearbeitenOeffnen(e);
    });
  });
}

/**
 * Ersetzt den Eintrag durch ein Bearbeitungsformular.
 * Bewusst ohne eigenes Fenster — auf dem iPad sind
 * überlagernde Fenster fummelig.
 */
function bearbeitenOeffnen(e) {
  const kasten = document.querySelector(`.eintrag[data-id="${e.id}"]`);
  if (!kasten) return;

  kasten.innerHTML = `
    <label class="feld"><span>Überschrift</span>
      <input type="text" class="bearb-titel" value="${sicher(e.titel || '')}"></label>
    ${e.typ === 'welt' ? `<label class="feld"><span>Bereich im Weltbuch</span>
      <select class="bearb-bereich">${BEREICH_NAMEN.map(b =>
        `<option ${bereichVon(e) === b ? 'selected' : ''}>${sicher(b)}</option>`).join('')}</select></label>` : ''}
    <div class="feld"><span>Text</span>
      ${verlinkbar(`<textarea class="bearb-text" rows="6" aria-label="Text">${sicher(e.text || '')}</textarea>`)}</div>
    ${e.typ === 'ort' || e.typ === 'welt' ? `<label class="feld"><span>Bildlink</span>
      <input type="url" class="bearb-bild" value="${sicher(e.bild || '')}"></label>` : ''}
    <div style="display:flex;gap:8px">
      <button type="button" class="knopf knopf-haupt bearb-speichern">Speichern</button>
      <button type="button" class="knopf bearb-abbrechen">Abbrechen</button>
    </div>`;

  kasten.querySelector('.bearb-speichern').addEventListener('click', async () => {
    const daten = {
      titel: kasten.querySelector('.bearb-titel').value.trim(),
      text:  kasten.querySelector('.bearb-text').value.trim()
    };
    const bildFeld = kasten.querySelector('.bearb-bild');
    if (bildFeld) daten.bild = bildFeld.value.trim();
    const bereichFeld = kasten.querySelector('.bearb-bereich');
    if (bereichFeld) daten.bereich = bereichFeld.value;

    await Geteilt.aendern(gid, e.id, daten);
    status('geändert');
  });

  kasten.querySelector('.bearb-abbrechen').addEventListener('click', zeichnen);
}
