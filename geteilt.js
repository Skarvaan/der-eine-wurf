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

import { Geteilt, Wissen, Charaktere, Gruppen } from './speicher.js';
import { $, $$, sicher, sitzung, merkeAbo, zeitpunkt, status, nutzerTippt, hatOffeneAenderungen } from './app.js';
import { textMitVerweisen, verlinkbar, verweisQuelleSetzen, rueckverweiseHtml, feldTextHtml } from './daten/verweise.js';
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
  ['Gesellschaft und Stände',     'hut'],
  ['Alltag, Technik und Handel',  'zahnrad'],
  ['Sonstiges',                   'feder']
];
/* Feste Bereiche plus die eigenen der SL (Gruppendokument,
   weltBereiche). „Sonstiges“ bleibt immer am Ende, damit dort
   landet, was keinen Bereich (mehr) hat, z. B. nach dem Löschen
   eines eigenen Bereichs. */
function alleBereiche() {
  const fest = WELT_BEREICHE.filter(([n]) => n !== 'Sonstiges');
  const eigene = (sitzung.gruppe?.weltBereiche || [])
    .filter(n => !WELT_BEREICHE.some(([f]) => f === n))
    .map(n => [n, 'stern']);
  return [...fest, ...eigene, ['Sonstiges', 'feder']];
}
const bereichNamen = () => alleBereiche().map(b => b[0]);
const bereichVon = (e) => bereichNamen().includes(e.bereich) ? e.bereich : 'Sonstiges';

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
  // Neues Wissen zählt für Spieler mit (die SL schreibt es selbst)
  const zahl = alle.filter(istNeu).length + (sitzung.istSL ? 0 : wissen.filter(istNeu).length);
  if (zahl) knopf.dataset.neu = String(zahl); else delete knopf.dataset.neu;
}
let aboBeenden = null;

/* Wissen nach Herkunft (Sammlung "wissen", siehe speicher.js).
   Die SL bekommt alles und dazu die Charaktere (für die Auswahl,
   wer etwas weiß), Spieler nur die Einträge, die an sie gingen. */
let wissen = [];
let figuren = [];
let wissenAbos = [];
let wissenBearbeiten = null;    // ID des Eintrags, der gerade geändert wird
let wissenOffen = false;        // Formular aufgeklappt?
let bereicheOffen = false;      // „Bereiche verwalten“ aufgeklappt?
/* Entwurf des Wissen-Formulars: Was getippt ist, überlebt so das
   Neuzeichnen, wenn währenddessen woanders etwas passiert. */
let wissenEntwurf = { herkunft: '', titel: '', text: '', empfaenger: [] };
const leererEntwurf = () => ({ herkunft: '', titel: '', text: '', empfaenger: [] });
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
  wissenAbos.forEach(f => { try { f(); } catch (e) {} });
  wissenAbos = [];
  alle = []; wissen = []; figuren = [];
  wissenBearbeiten = null; wissenEntwurf = leererEntwurf();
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

  if (sitzung.vorschau) {
    // Spielersicht der SL: Die SL darf alles lesen, gezeigt wird
    // aber nur, was die gewählte Person bekommen hat (in
    // „Allgemein“ nichts). So sieht die SL genau deren Weltbuch.
    const uid = sitzung.vorschau.uid;
    wissenAbos = [Wissen.abonnieren(gid, (liste) => {
      wissen = uid ? liste.filter(w => (w.empfaenger || []).includes(uid)) : [];
      zeichnenSicher();
    })];
  } else if (sitzung.istSL) {
    wissenAbos = [
      Wissen.abonnieren(gid, (liste) => { wissen = liste; zeichnenSicher(); }),
      Charaktere.abonnieren(gid, (liste) => { figuren = liste; zeichnenSicher(); })
    ];
  } else {
    wissenAbos = [Wissen.fuerMich(gid, (liste) => {
      wissen = liste; neuZaehlerSetzen(); zeichnenSicher();
    })];
  }
  wissenAbos.forEach(merkeAbo);
}

// Eigene Bereiche stehen im Gruppendokument
document.addEventListener('gruppe-geaendert', () => { if (gid) zeichnenSicher(); });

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
  const neue = alle.filter(istNeu).length + (sitzung.istSL ? 0 : wissen.filter(istNeu).length);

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
      ${aktiverTyp === 'welt' && sitzung.istSL ? bereicheVerwaltenHtml() : ''}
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
    ${aktiverTyp === 'welt' ? wissenHtml(s) : ''}
  `;

  behaelter.querySelector('.schreib-karte')?.addEventListener('toggle', (ev) => {
    schreibenOffen = ev.target.open;
  });

  if (darfAnlegen) bindeFormular();
  bindeEintraege(behaelter);

  bindeBereiche(behaelter);
  bindeWissen(behaelter);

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
  return alleBereiche().map(([bereich, icon]) => {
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

/* ------------------------------------------------------------
   Eigene Bereiche (nur SL)
   ------------------------------------------------------------ */

function bereicheVerwaltenHtml() {
  const eigene = sitzung.gruppe?.weltBereiche || [];
  return `
    <details class="bereiche-verwalten" ${bereicheOffen ? 'open' : ''}>
      <summary>Bereiche verwalten</summary>
      <p class="leise" style="font-size:13px;margin:4px 0 8px">Eigene Bereiche stehen für alle im Weltbuch, sobald ein Eintrag darin liegt. Wird einer gelöscht, wandern seine Einträge nach „Sonstiges“.</p>
      <div class="zeile-eingabe">
        <input type="text" id="neuer-bereich" placeholder="z. B. Religion und Glaube" aria-label="Neuer Bereich">
        <button type="button" class="knopf-klein" id="btn-bereich-neu">Anlegen</button>
      </div>
      ${eigene.length ? `<ul class="liste" style="margin-top:8px">${eigene.map(b => `
        <li><span style="flex:1;min-width:0">${sicher(b)}</span>
          <button type="button" class="loeschen" data-bereich-weg="${sicher(b)}" title="Bereich löschen" aria-label="Bereich löschen">×</button></li>`).join('')}</ul>` : ''}
    </details>`;
}

function bindeBereiche(behaelter) {
  behaelter.querySelector('.bereiche-verwalten')?.addEventListener('toggle', (ev) => { bereicheOffen = ev.target.open; });
  const anlegen = async () => {
    const name = $('neuer-bereich').value.trim();
    if (!name) return;
    if (bereichNamen().some(b => b.toLowerCase() === name.toLowerCase())) { status('Diesen Bereich gibt es schon'); return; }
    await Gruppen.weltBereicheSetzen(gid, [...(sitzung.gruppe?.weltBereiche || []), name]);
    status(`Bereich „${name}“ angelegt, beim nächsten Eintrag auswählbar`);
  };
  $('btn-bereich-neu')?.addEventListener('click', anlegen);
  $('neuer-bereich')?.addEventListener('keydown', e => { if (e.key === 'Enter') anlegen(); });
  // Achtung: data-bereich-weg landet als dataset.bereichWeg
  behaelter.querySelectorAll('[data-bereich-weg]').forEach(k => k.addEventListener('click', async () => {
    const name = k.dataset.bereichWeg;
    const zahl = alle.filter(e => e.typ === 'welt' && e.bereich === name).length;
    if (!confirm(`Bereich „${name}“ löschen?${zahl ? ` Die ${zahl} Einträge darin stehen danach unter „Sonstiges“.` : ''}`)) return;
    await Gruppen.weltBereicheSetzen(gid, (sitzung.gruppe?.weltBereiche || []).filter(b => b !== name));
  }));
}

/* ------------------------------------------------------------
   Wissen nach Herkunft
   ------------------------------------------------------------ */

/** Wer kann Wissen bekommen? Alle Spielenden der Runde (nicht die
    SL), beschriftet mit Figur und Person, damit man am Tisch die
    Figur wiedererkennt. */
function empfaengerListe() {
  const mitglieder = sitzung.gruppe?.mitglieder || {};
  return Object.entries(mitglieder)
    .filter(([uid, m]) => m.rolle !== 'sl' && uid !== sitzung.gruppe?.slUid)
    .map(([uid, m]) => {
      const figur = figuren.find(f => f.besitzer === uid);
      return { uid, figur: figur?.name || '', person: m.name || 'Unbekannt' };
    })
    .sort((a, b) => (a.figur || a.person).localeCompare(b.figur || b.person, 'de'));
}

function empfaengerName(uid) {
  const e = empfaengerListe().find(x => x.uid === uid);
  if (!e) return 'jemand, der nicht mehr in der Runde ist';
  return e.figur ? `${e.figur} (${e.person})` : e.person;
}

function wissenEintragHtml(w) {
  const neu = !sitzung.istSL && istNeu(w);
  return `
    <div class="eintrag wissen-eintrag ${neu ? 'ist-neu' : ''}" data-wissen="${sicher(w.id)}">
      <div class="eintrag-kopf">
        <h4>${sicher(w.titel || 'Ohne Titel')}</h4>
        ${neu ? '<span class="marke neu">neu</span>' : ''}
        <span class="marke wissen">${sitzung.istSL ? `für ${(w.empfaenger || []).length}` : 'nur für dich'}</span>
      </div>
      <p>${textMitVerweisen(w.text || '')}</p>
      ${sitzung.istSL ? `
      <div class="wissen-empfaenger"><span>Weiß Bescheid:</span>
        ${(w.empfaenger || []).map(uid => `<span class="marke">${sicher(empfaengerName(uid))}</span>`).join('') || '<span class="leise">niemand</span>'}</div>
      <div class="eintrag-fuss">
        <button type="button" class="knopf-klein" data-wissen-aendern="${sicher(w.id)}">Ändern</button>
        <button type="button" class="knopf-klein knopf-gefahr" data-wissen-weg="${sicher(w.id)}">Löschen</button>
      </div>` : ''}
    </div>`;
}

function wissenNachHerkunft(liste) {
  const gruppen = new Map();
  liste.forEach(w => {
    const h = (w.herkunft || '').trim() || 'Ohne Herkunft';
    if (!gruppen.has(h)) gruppen.set(h, []);
    gruppen.get(h).push(w);
  });
  return [...gruppen.entries()].sort((a, b) => a[0].localeCompare(b[0], 'de')).map(([h, l]) => `
    <h3 class="chronik-tag">Herkunft: ${sicher(h)}</h3>
    ${l.map(wissenEintragHtml).join('')}`).join('');
}

function wissenHtml(s) {
  const liste = wissen
    .filter(w => !s || `${w.herkunft} ${w.titel} ${w.text}`.toLowerCase().includes(s))
    .sort((a, b) => (a.angelegt?.seconds || 0) - (b.angelegt?.seconds || 0));

  if (!sitzung.istSL) {
    if (!liste.length) return '';
    return `
      <div class="karte wissen-karte" id="wissen-karte">
        <div class="karte-kopf"><h2>Wissen nach Herkunft</h2>
          <span class="hinweis">Nur du siehst das, und die Spielleitung. Deine Figur weiß es aus ihrer Herkunft. Ob sie es den anderen erzählt, entscheidest du am Tisch.</span></div>
        ${wissenNachHerkunft(liste)}
      </div>`;
  }

  const kandidaten = empfaengerListe();
  const herkuenfte = [...new Set(wissen.map(w => (w.herkunft || '').trim()).filter(Boolean))];
  const e = wissenEntwurf;
  return `
    <div class="karte wissen-karte" id="wissen-karte">
      <div class="karte-kopf"><h2>Wissen nach Herkunft</h2>
        <span class="hinweis">Wissen, das nur einzelne Figuren haben, zum Beispiel aus Adel, Gilde oder Heimatdorf. Es sehen nur die ausgewählten Spielenden (im Weltbuch unter „Wissen nach Herkunft“) und du. Geschützt über die Firebase-Regeln, nicht nur über die Anzeige.</span></div>

      <details class="schreib-karte wissen-formular" ${wissenOffen || wissenBearbeiten ? 'open' : ''}>
        <summary><span class="schreib-plus" aria-hidden="true">+</span> ${wissenBearbeiten ? 'Wissen ändern' : 'Wissen vergeben'}</summary>
        <label class="feld"><span>Herkunft (woher die Figur das weiß)</span>
          <input type="text" id="wissen-herkunft" list="wissen-herkuenfte" value="${sicher(e.herkunft)}" placeholder="z. B. Adel, Gilde der Kesselbauer, Dorf am Moor">
          <datalist id="wissen-herkuenfte">${herkuenfte.map(h => `<option value="${sicher(h)}">`).join('')}</datalist></label>
        <label class="feld"><span>Überschrift</span>
          <input type="text" id="wissen-titel" value="${sicher(e.titel)}" placeholder="z. B. Der wahre Erbe von Haus Falkenrath"></label>
        <div class="feld"><span>Was die Figur weiß</span>
          ${verlinkbar(`<textarea id="wissen-text" rows="4" aria-label="Was die Figur weiß">${sicher(e.text)}</textarea>`)}</div>
        <div class="feld"><span>Wer weiß es?</span>
          ${kandidaten.length ? `<div class="wissen-wahl">${kandidaten.map(k => `
            <label class="haken"><input type="checkbox" class="wissen-empf" value="${sicher(k.uid)}" ${e.empfaenger.includes(k.uid) ? 'checked' : ''}>
              <span>${k.figur ? `<b>${sicher(k.figur)}</b> · ${sicher(k.person)}` : sicher(k.person)}</span></label>`).join('')}</div>`
          : '<p class="leise">Noch keine Spielenden in der Runde.</p>'}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="knopf knopf-haupt" id="btn-wissen-speichern">${wissenBearbeiten ? 'Änderung speichern' : 'Wissen vergeben'}</button>
          ${wissenBearbeiten ? '<button type="button" class="knopf" id="btn-wissen-abbrechen">Abbrechen</button>' : ''}
        </div>
      </details>

      ${liste.length ? wissenNachHerkunft(liste) : '<p class="leise" style="margin-top:10px">Noch kein Wissen vergeben.</p>'}
    </div>`;
}

function bindeWissen(behaelter) {
  behaelter.querySelector('.wissen-formular')?.addEventListener('toggle', (ev) => { wissenOffen = ev.target.open; });

  // Entwurf mitschreiben (siehe wissenEntwurf)
  const merken = () => {
    wissenEntwurf = {
      herkunft: $('wissen-herkunft')?.value || '',
      titel: $('wissen-titel')?.value || '',
      text: $('wissen-text')?.value || '',
      empfaenger: [...behaelter.querySelectorAll('.wissen-empf:checked')].map(c => c.value)
    };
  };
  behaelter.querySelector('.wissen-formular')?.addEventListener('input', merken);
  behaelter.querySelector('.wissen-formular')?.addEventListener('change', merken);

  $('btn-wissen-speichern')?.addEventListener('click', async () => {
    merken();
    const { herkunft, titel, text, empfaenger } = wissenEntwurf;
    if (!titel.trim() && !text.trim()) { alert('Bitte eine Überschrift oder einen Text eintragen.'); return; }
    if (!empfaenger.length) { alert('Bitte mindestens eine Figur auswählen, die das weiß.'); return; }
    const daten = { herkunft: herkunft.trim(), titel: titel.trim(), text: text.trim(), empfaenger };
    const knopf = $('btn-wissen-speichern');
    knopf.disabled = true;
    try {
      if (wissenBearbeiten) await Wissen.aendern(gid, wissenBearbeiten, daten);
      else await Wissen.anlegen(gid, daten);
      status(`Wissen vergeben an ${empfaenger.length === 1 ? empfaengerName(empfaenger[0]) : empfaenger.length + ' Figuren'}`);
      wissenBearbeiten = null;
      wissenOffen = false;
      wissenEntwurf = leererEntwurf();
      zeichnen();
    } catch (fehler) {
      console.error(fehler);
      alert('Das Wissen konnte nicht gespeichert werden. Sind die neuen firestore.rules schon eingespielt?');
      knopf.disabled = false;
    }
  });

  $('btn-wissen-abbrechen')?.addEventListener('click', () => {
    wissenBearbeiten = null; wissenEntwurf = leererEntwurf(); zeichnen();
  });

  // Achtung: data-wissen-aendern landet als dataset.wissenAendern
  behaelter.querySelectorAll('[data-wissen-aendern]').forEach(k => k.addEventListener('click', () => {
    const w = wissen.find(x => x.id === k.dataset.wissenAendern);
    if (!w) return;
    wissenBearbeiten = w.id;
    wissenEntwurf = { herkunft: w.herkunft || '', titel: w.titel || '', text: w.text || '', empfaenger: [...(w.empfaenger || [])] };
    zeichnen();
    $('wissen-karte')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  behaelter.querySelectorAll('[data-wissen-weg]').forEach(k => k.addEventListener('click', async () => {
    const w = wissen.find(x => x.id === k.dataset.wissenWeg);
    if (!w || !confirm(`„${w.titel || 'Ohne Titel'}“ löschen? Die Figuren sehen es danach nicht mehr.`)) return;
    await Wissen.loeschen(gid, w.id);
  }));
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
          ${bereichNamen().map(b => `<option>${sicher(b)}</option>`).join('')}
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
    <div class="eintrag ${e.typ === 'welt' ? 'buch-blatt buch-welt' : ''} ${istNeu(e) ? 'ist-neu' : ''}" data-id="${e.id}">
      <div class="eintrag-kopf">
        <h4>${sicher(e.titel || 'Ohne Titel')}</h4>
        ${istNeu(e) ? '<span class="marke neu">neu</span>' : ''}
        ${e.typ === 'welt' ? '' : `<span class="marke ${e.typ}">${TYP_BEZEICHNUNG[e.typ] || e.typ}</span>`}
      </div>
      ${e.typ === 'welt' ? '<div class="buch-trenner" aria-hidden="true"></div>' : ''}
      ${e.typ === 'welt' && aktiverTyp !== 'welt' ? `<p class="leise eintrag-bereich">Weltbuch · ${sicher(bereichVon(e))}</p>` : ''}
      ${e.bild ? `<img src="${sicher(e.bild)}" alt="" style="max-width:100%;border-radius:8px;margin-bottom:8px">` : ''}
      ${e.typ === 'welt' ? feldTextHtml(e.text) : `<p>${textMitVerweisen(e.text || '')}</p>`}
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

    // In der Spielersicht schreibt die SL nicht im Namen anderer
    if (sitzung.vorschau) { status('In der Spielersicht wird nichts eingetragen.'); return; }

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
      <select class="bearb-bereich">${bereichNamen().map(b =>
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
