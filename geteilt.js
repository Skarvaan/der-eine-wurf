/* ============================================================
   ZONE „GEMEINSAM“
   ============================================================

   Der Bereich, den alle sehen. Vier Arten von Einträgen:

     journal   Tagebuch der Gruppe — hier dürfen ALLE schreiben
     indiz     gefundene Hinweise — nur der Spielleiter legt an
     ort       Orte und Karten — nur der Spielleiter
     nsc       bekannte Personen — nur der Spielleiter

   Diese Beschränkung ist nicht nur Oberfläche: Die
   Sicherheitsregeln in firestore.rules lassen Spieler
   ausschließlich Journaleinträge schreiben.

   Der Spielleiter legt Einträge hier drüben an oder schiebt
   sie aus seinem eigenen Bereich herüber (siehe sl.js).
   ============================================================ */

import { Geteilt } from './speicher.js';
import { $, $$, sicher, sitzung, merkeAbo, zeitpunkt, status, nutzerTippt, hatOffeneAenderungen } from './app.js';

const TYP_BEZEICHNUNG = {
  journal: 'Journal',
  indiz:   'Indiz',
  ort:     'Ort',
  nsc:     'Person'
};

const TYP_HINWEIS = {
  alles:   'Alles, was in der Runde festgehalten wurde, neueste zuerst. Gewürfelt wird am Tisch, hier sammelt sich, was dabei passiert ist.',
  journal: 'Was ist passiert? Jeder darf schreiben — auch aus Sicht des eigenen Charakters.',
  indiz:   'Was ihr gefunden habt. Legt der Spielleiter an, sobald es entdeckt wurde.',
  ort:     'Orte, Karten, Beschreibungen. Für Karten einen Bildlink einfügen.',
  nsc:     'Menschen, denen ihr begegnet seid — und was ihr über sie wisst.'
};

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
        ? tageGruppiert(eintraege)
        : `<p class="leise">${s ? 'Nichts gefunden.' : 'Noch nichts hier. Was am Tisch passiert, lässt sich oben festhalten.'}</p>`}
    </div>
  `;

  behaelter.querySelector('.schreib-karte')?.addEventListener('toggle', (ev) => {
    schreibenOffen = ev.target.open;
  });

  if (darfAnlegen) bindeFormular();
  bindeEintraege(behaelter);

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
      <label class="feld">
        <span>Überschrift</span>
        <input type="text" id="neu-titel" placeholder="${aktiverTyp === 'journal' ? 'z. B. Die Nacht in der Werkstatt' : 'Kurzer Name'}">
      </label>
      <label class="feld">
        <span>Text</span>
        <textarea id="neu-text" rows="4"></textarea>
      </label>
      ${aktiverTyp === 'ort' || artWahl ? `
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
        <span class="marke ${e.typ}">${TYP_BEZEICHNUNG[e.typ]}</span>
      </div>
      ${e.bild ? `<img src="${sicher(e.bild)}" alt="" style="max-width:100%;border-radius:8px;margin-bottom:8px">` : ''}
      <p>${sicher(e.text || '')}</p>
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
  $('btn-neu').addEventListener('click', async () => {
    const titel = $('neu-titel').value.trim();
    const text  = $('neu-text').value.trim();
    const bild  = $('neu-bild')?.value.trim() || '';
    const typ = aktiverTyp !== 'alles' ? aktiverTyp
      : (sitzung.istSL ? ($('neu-art')?.value || 'journal') : 'journal');

    if (!titel && !text) return;

    $('btn-neu').disabled = true;
    try {
      await Geteilt.anlegen(gid, { typ, titel, text, bild });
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
    <label class="feld"><span>Text</span>
      <textarea class="bearb-text" rows="5">${sicher(e.text || '')}</textarea></label>
    ${e.typ === 'ort' ? `<label class="feld"><span>Bildlink</span>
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

    await Geteilt.aendern(gid, e.id, daten);
    status('geändert');
  });

  kasten.querySelector('.bearb-abbrechen').addEventListener('click', zeichnen);
}
