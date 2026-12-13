/* ============================================================
   SUCHE UND LOGBUCH — das Werkzeug der SL für den laufenden Abend
   ============================================================

   Warum es das gibt: Am Tisch hat die SL keine Zeit, durch Zonen,
   Reiter und hundert Karten zu scrollen. Ein Knopf in der Kopfleiste
   („Suche · Log“) öffnet von überall eine Seitenleiste mit zwei
   Reitern:

   SUCHE: ein Feld, Treffer aus allem, was die SL hat. Welt (privat),
   NSC am Spieltisch, Punkte der Fälle, alles aus „Gemeinsam“ und die
   Regeln. Ein Treffer zeigt erst eine KURZKARTE (ein Satz plus die
   drei wichtigsten Zeilen wie Wirkt, Will, Verschweigt), den ganzen
   Text erst auf Tipp. Lesen kostet am Tisch am meisten Zeit.

   LOGBUCH: Stichworte während des Spiels, jede Zeile mit Uhrzeit. Ein
   Tipp auf „+ Log“ bei einem Treffer setzt dessen Namen ins Feld, so
   muss niemand Namen tippen. Nach dem Abend „Alles kopieren“ und die
   Stichworte weitergeben (z. B. an eine KI oder ins eigene Notizbuch),
   daraus entstehen Chronik und Lore. Live alles sauber einzutragen
   schafft keine SL; ein paar Wörter pro Szene reichen.

   Daten: Das Logbuch liegt in der Sammlung „sl“ als typ: 'logbuch'
   { titel, datum, zeilen: [{ zeit, text }] }. Die Sammlung lesen und
   schreiben laut firestore.rules nur die SL, also keine neue Regel.
   Ein Dokument pro Abend; „Neuer Abend“ legt das nächste an.

   Das Modul liest nur über speicher.js (SLNotizen, Geteilt) und
   zeichnet sein eigenes Element außerhalb der Zonen, damit ein
   Neuzeichnen einer Zone die offene Suche nicht schließt. Es läuft
   nur für die echte SL (nicht in der Spielersicht).
   ============================================================ */

import { SLNotizen, Geteilt } from './speicher.js';
import { $, sicher, status } from './app.js';
import { REGELN } from './daten/regeln.js';
import { karteHtml } from './daten/regeln-render.js';
import { feldTextHtml, FELD_STIL } from './daten/verweise.js';

let gid = null;
let notizen = [];     // Sammlung sl: welt, nsc, fall, logbuch …
let geteilt = [];     // Sammlung geteilt: was alle sehen
let offen = false;
let reiter = 'suche'; // 'suche' | 'log'
let suchtext = '';
let aufgeklappt = null;   // Schlüssel des Treffers mit ganzem Text
let logEntwurf = '';
let abos = [];

const ART_NAME = { person: 'Person', ort: 'Ort', fraktion: 'Gruppe', kreatur: 'Kreatur', geheimnis: 'Geheimnis', notiz: 'Notiz' };
const GETEILT_NAME = { journal: 'Journal', indiz: 'Indiz', ort: 'Ort (alle)', nsc: 'Person (alle)', welt: 'Weltbuch' };
// Zeilen, die in der Kurzkarte stehen, in dieser Vorliebe
const KURZ_FELDER = ['Wirkt', 'Will', 'Verschweigt', 'Spielertext', 'Wer ist da', 'Rolle', 'Besonderheit', 'Wo'];

/* ------------------------------------------------------------
   Start und Ende
   ------------------------------------------------------------ */

export function starteSuche(gruppenId) {
  beendeSuche();
  gid = gruppenId;
  document.addEventListener('log-vormerken', logVormerken);
  const knopf = $('btn-suche');
  if (knopf) { knopf.hidden = false; knopf.onclick = umschalten; }
  abos.push(SLNotizen.abonnieren(gid, liste => { notizen = liste; zeichnenSicher(); }));
  abos.push(Geteilt.abonnieren(gid, liste => { geteilt = liste; zeichnenSicher(); }));

}

export function beendeSuche() {
  document.removeEventListener('log-vormerken', logVormerken);
  abos.forEach(a => { try { a(); } catch { /* schon beendet */ } });
  abos = [];
  gid = null; notizen = []; geteilt = [];
  offen = false;
  const knopf = $('btn-suche');
  if (knopf) { knopf.hidden = true; knopf.onclick = null; }
  $('suche-leiste')?.remove();
}

/* Andere Module (nachschlagen.js) schicken einen Namen fürs Logbuch:
   Leiste öffnen, Logbuch-Reiter, Name vorne ins Feld. */
function logVormerken(ev) {
  const name = String(ev.detail || '').trim();
  if (!name) return;
  logEntwurf = `${logEntwurf.trim() ? logEntwurf.trim() + ' ' : ''}${name}: `;
  reiter = 'log'; offen = true; zeichnen();
  const feld = $('log-feld');
  if (feld) { feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length); }
}

function umschalten() {
  offen = !offen;
  zeichnen();
  if (offen) setTimeout(() => $(reiter === 'suche' ? 'suche-feld' : 'log-feld')?.focus(), 50);
}

/* Während getippt wird, nicht neu zeichnen (neue Daten kommen ständig
   herein, das Feld würde den Fokus verlieren). Nur die Trefferliste
   wird ausgetauscht, siehe trefferZeichnen. */
function zeichnenSicher() {
  if (!offen) return;
  const fokus = document.activeElement;
  if (fokus && (fokus.id === 'suche-feld' || fokus.id === 'log-feld')) {
    if (reiter === 'suche') trefferZeichnen(); else logZeilenZeichnen();
    return;
  }
  zeichnen();
}

/* ------------------------------------------------------------
   Suchen
   ------------------------------------------------------------ */

/** Kleinbuchstaben, Umlaute vereinfacht: „Höhe“ findet „hohe“ und „hoehe“ */
function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
    .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

/** Alles Durchsuchbare als flache Liste */
function sammeln() {
  const liste = [];
  for (const n of notizen) {
    if (n.typ === 'welt') {
      liste.push({ schluessel: 'w' + n.id, art: ART_NAME[n.art] || 'Notiz', klasse: 'art-' + (n.art || 'notiz'),
        titel: n.titel || 'Ohne Titel', kurz: n.kurz || '', text: n.text || '', extra: (n.tags || []).join(' '), quelle: n });
    } else if (n.typ === 'nsc') {
      liste.push({ schluessel: 'n' + n.id, art: n.aus ? 'Am Tisch (aus dem Spiel)' : 'Am Tisch', klasse: 'art-tisch',
        titel: n.name || 'NSC', kurz: n.notiz || '', text: '', quelle: n });
    } else if (n.typ === 'fall') {
      (n.abschnitte || []).forEach(a => (a.punkte || []).forEach(p => liste.push({
        schluessel: `f${n.id}:${p.id}`, art: `Fall · ${a.titel}`, klasse: 'art-fall',
        titel: p.text || '', kurz: p.info || '', text: '', erledigt: !!p.erledigt, quelle: p })));
    } else if (n.typ === 'logbuch') {
      (n.zeilen || []).forEach((z, i) => liste.push({ schluessel: `l${n.id}:${i}`, art: `Logbuch · ${n.titel || ''}`, klasse: 'art-log',
        titel: `${z.zeit || ''} ${z.text || ''}`.trim(), kurz: '', text: '', quelle: z }));
    }
  }
  for (const g of geteilt) {
    liste.push({ schluessel: 'g' + g.id, art: GETEILT_NAME[g.typ] || 'Gemeinsam', klasse: 'art-geteilt',
      titel: g.titel || 'Ohne Titel', kurz: '', text: g.text || '', quelle: g });
  }
  for (const r of REGELN) {
    liste.push({ schluessel: 'r' + r.titel, art: `Regel · ${r.gruppe || ''}`, klasse: 'art-regel',
      titel: r.titel, kurz: r.kurz || '', text: '', extra: r.schlagworte || '', regel: r });
  }
  return liste;
}

/** Treffer mit Rang: Titel beginnt mit dem Wort > Titel enthält > Text */
function suchen(text) {
  const woerter = norm(text).split(/\s+/).filter(Boolean);
  if (!woerter.length) return [];
  const treffer = [];
  for (const e of sammeln()) {
    const t = norm(e.titel), rest = norm(`${e.kurz} ${e.text} ${e.extra || ''}`);
    if (!woerter.every(w => t.includes(w) || rest.includes(w))) continue;
    let rang = 0;
    for (const w of woerter) {
      if (t.startsWith(w) || t.includes(' ' + w)) rang += 3;
      else if (t.includes(w)) rang += 2;
      else rang += 0.5;
    }
    // Welt und Tisch zuerst: Danach sucht man am Tisch am häufigsten
    if (/art-(person|tisch)/.test(e.klasse)) rang += 1.5;
    else if (/art-(ort|kreatur|fraktion)/.test(e.klasse)) rang += 1;
    if (e.erledigt) rang -= 0.5;
    treffer.push({ ...e, rang });
  }
  return treffer.sort((a, b) => b.rang - a.rang || a.titel.localeCompare(b.titel, 'de')).slice(0, 40);
}

/** Die drei wichtigsten Zeilen „Feld: Inhalt“ eines Textes */
function kurzZeilen(text) {
  const zeilen = String(text || '').split('\n').map(z => z.match(/^([^:\n]{2,24}):\s*(.+)$/)).filter(Boolean);
  const gewaehlt = [];
  for (const f of KURZ_FELDER) {
    const z = zeilen.find(m => m[1].trim() === f);
    if (z && !gewaehlt.includes(z)) gewaehlt.push(z);
    if (gewaehlt.length === 3) break;
  }
  return gewaehlt.map(m => ({ feld: m[1].trim(), inhalt: m[2].trim(), stil: FELD_STIL[m[1].trim()] || '' }));
}

/* ------------------------------------------------------------
   Logbuch
   ------------------------------------------------------------ */

function logbuecher() {
  return notizen.filter(n => n.typ === 'logbuch').sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')));
}

const heute = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const jetzt = () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

async function neuesLogbuch() {
  return SLNotizen.anlegen(gid, { typ: 'logbuch', titel: `Abend ${heute()}`, datum: new Date().toISOString(), zeilen: [] });
}

async function logZeileDazu(text) {
  text = text.trim();
  if (!text) return;
  let buch = logbuecher()[0];
  // Ohne Logbuch, oder das letzte ist von einem anderen Tag: neues anlegen.
  // Nach Mitternacht am selben Abend bleibt es beim alten (bis 6 Uhr früh).
  const stunden = buch ? (Date.now() - new Date(buch.datum).getTime()) / 36e5 : Infinity;
  if (!buch || (buch.titel !== `Abend ${heute()}` && stunden > 14)) {
    const id = await neuesLogbuch();
    buch = { id, zeilen: [] };
  }
  await SLNotizen.aendern(gid, buch.id, { zeilen: [...(buch.zeilen || []), { zeit: jetzt(), text }] });
}

function logAlsText(buch) {
  return `${buch.titel || 'Logbuch'}\n` + (buch.zeilen || []).map(z => `${z.zeit} ${z.text}`).join('\n');
}

/* ------------------------------------------------------------
   Oberfläche
   ------------------------------------------------------------ */

function zeichnen() {
  let leiste = $('suche-leiste');
  if (!offen) { leiste?.remove(); $('btn-suche')?.classList.remove('aktiv'); return; }
  $('btn-suche')?.classList.add('aktiv');
  if (!leiste) {
    leiste = document.createElement('aside');
    leiste.id = 'suche-leiste';
    leiste.className = 'suche-leiste';
    leiste.setAttribute('aria-label', 'Suche und Logbuch');
    document.body.appendChild(leiste);
  }
  leiste.innerHTML = `
    <div class="suche-kopf">
      <div class="segment suche-reiter" role="tablist">
        <button type="button" data-suche-reiter="suche" class="${reiter === 'suche' ? 'aktiv' : ''}">Suche</button>
        <button type="button" data-suche-reiter="log" class="${reiter === 'log' ? 'aktiv' : ''}">Logbuch</button>
      </div>
      <button type="button" class="knopf-klein suche-zu" id="suche-zu" aria-label="Schließen">✕</button>
    </div>
    ${reiter === 'suche' ? `
      <input type="search" id="suche-feld" class="suche-feld" placeholder="Name, Ort, Stichwort …" value="${sicher(suchtext)}" autocomplete="off" enterkeyhint="search">
      <div id="suche-treffer" class="suche-treffer"></div>
    ` : `
      <form id="log-form" class="log-form">
        <textarea id="log-feld" class="log-feld" rows="2" placeholder="Stichwort, z. B. Hart über die Kante (Edgar)" enterkeyhint="send">${sicher(logEntwurf)}</textarea>
        <button type="submit" class="knopf knopf-haupt">Notieren</button>
      </form>
      <p class="leise log-hilfe">Eingabetaste notiert. Namen kommen per „+ Log“ aus der Suche. Mikrofon der Tastatur zum Diktieren.</p>
      <div id="log-zeilen"></div>
    `}`;

  leiste.querySelectorAll('[data-suche-reiter]').forEach(k => k.addEventListener('click', () => {
    reiter = k.dataset.sucheReiter; zeichnen();
    setTimeout(() => $(reiter === 'suche' ? 'suche-feld' : 'log-feld')?.focus(), 30);
  }));
  $('suche-zu').addEventListener('click', umschalten);

  if (reiter === 'suche') {
    $('suche-feld').addEventListener('input', e => { suchtext = e.target.value; aufgeklappt = null; trefferZeichnen(); });
    trefferZeichnen();
  } else {
    const feld = $('log-feld');
    feld.addEventListener('input', () => { logEntwurf = feld.value; });
    // Eingabetaste notiert, Umschalt+Eingabe macht eine neue Zeile
    feld.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('log-form').requestSubmit(); }
    });
    $('log-form').addEventListener('submit', async e => {
      e.preventDefault();
      const text = feld.value;
      feld.value = ''; logEntwurf = '';
      await logZeileDazu(text);
      feld.focus();
    });
    logZeilenZeichnen();
  }
}

function trefferZeichnen() {
  const ziel = $('suche-treffer');
  if (!ziel) return;
  if (!suchtext.trim()) {
    ziel.innerHTML = `<p class="leise suche-hinweis">Sucht in Welt (privat), NSC am Spieltisch, Fall, Logbuch, „Gemeinsam“ und den Regeln.</p>`;
    return;
  }
  const treffer = suchen(suchtext);
  ziel.innerHTML = treffer.length
    ? `<ul class="suche-liste">${treffer.map(trefferHtml).join('')}</ul>`
    : `<p class="leise suche-hinweis">Nichts gefunden.</p>`;
  ziel.querySelectorAll('[data-treffer]').forEach(k => k.addEventListener('click', () => {
    aufgeklappt = aufgeklappt === k.dataset.treffer ? null : k.dataset.treffer;
    trefferZeichnen();
  }));
  // Achtung: data-ins-log landet als dataset.insLog
  ziel.querySelectorAll('[data-ins-log]').forEach(k => k.addEventListener('click', () => {
    logEntwurf = `${logEntwurf.trim() ? logEntwurf.trim() + ' ' : ''}${k.dataset.insLog}: `;
    reiter = 'log'; zeichnen();
    const feld = $('log-feld');
    if (feld) { feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length); }
  }));
}

function trefferHtml(e) {
  const offenHier = aufgeklappt === e.schluessel;
  const zeilen = e.regel ? [] : kurzZeilen(e.text);
  const ganz = offenHier
    ? (e.regel ? `<div class="suche-ganz">${karteHtml(e.regel, { ohneTitel: true })}</div>`
       : e.text ? `<div class="suche-ganz">${feldTextHtml(e.text, n => FELD_STIL[n] || '')}</div>` : '')
    : '';
  // Namen fürs Logbuch: bei Fall-Punkten und Logzeilen nicht sinnvoll
  const logName = /art-(fall|log|regel)/.test(e.klasse) ? '' : e.titel;
  return `
    <li class="suche-eintrag ${e.klasse}${e.erledigt ? ' erledigt' : ''}${offenHier ? ' offen' : ''}">
      <button type="button" class="suche-kopfzeile" data-treffer="${sicher(e.schluessel)}" aria-expanded="${offenHier}">
        <span class="suche-art">${sicher(e.art)}${e.erledigt ? ' · erledigt' : ''}</span>
        <span class="suche-titel">${sicher(e.titel)}</span>
        ${e.kurz ? `<span class="suche-kurz">${sicher(e.kurz)}</span>` : ''}
      </button>
      ${zeilen.length && !offenHier ? `<dl class="suche-felder">${zeilen.map(z =>
        `<div class="feld-${z.stil || 'normal'}"><dt>${sicher(z.feld)}</dt><dd>${sicher(z.inhalt)}</dd></div>`).join('')}</dl>` : ''}
      ${ganz}
      <div class="suche-fuss">
        ${(e.text || e.regel) ? `<button type="button" class="knopf-klein" data-treffer="${sicher(e.schluessel)}">${offenHier ? 'Weniger' : 'Ganz lesen'}</button>` : ''}
        ${logName ? `<button type="button" class="knopf-klein" data-ins-log="${sicher(logName)}">+ Log</button>` : ''}
      </div>
    </li>`;
}

function logZeilenZeichnen() {
  const ziel = $('log-zeilen');
  if (!ziel) return;
  const buecher = logbuecher();
  const buch = buecher[0];
  ziel.innerHTML = `
    ${buch ? `
      <div class="log-kopf">
        <h3>${sicher(buch.titel || 'Logbuch')}</h3>
        <button type="button" class="knopf-klein" id="log-kopieren">Alles kopieren</button>
      </div>
      <ol class="log-liste">
        ${(buch.zeilen || []).map((z, i) => `
          <li><span class="log-zeit">${sicher(z.zeit)}</span><span class="log-text">${sicher(z.text)}</span>
          <button type="button" class="loeschen" data-log-weg="${i}" aria-label="Zeile löschen">×</button></li>`).reverse().join('')
          || '<li class="leise">Noch nichts notiert.</li>'}
      </ol>` : '<p class="leise">Noch kein Logbuch. Die erste Notiz legt es an.</p>'}
    <div class="log-unten">
      <button type="button" class="knopf-klein" id="log-neu">Neuer Abend</button>
      ${buecher.length > 1 ? `<details class="log-alt"><summary>Frühere Abende (${buecher.length - 1})</summary>
        ${buecher.slice(1).map(b => `<div class="log-alt-buch"><b>${sicher(b.titel)}</b> <button type="button" class="knopf-klein" data-log-kopieren="${b.id}">Kopieren</button>
          <pre>${sicher(logAlsText(b))}</pre></div>`).join('')}</details>` : ''}
    </div>`;

  $('log-kopieren')?.addEventListener('click', () => kopieren(logAlsText(buch)));
  ziel.querySelectorAll('[data-log-kopieren]').forEach(k => k.addEventListener('click', () =>
    kopieren(logAlsText(buecher.find(b => b.id === k.dataset.logKopieren)))));
  ziel.querySelectorAll('[data-log-weg]').forEach(k => k.addEventListener('click', async () => {
    const zeilen = [...(buch.zeilen || [])];
    zeilen.splice(+k.dataset.logWeg, 1);
    await SLNotizen.aendern(gid, buch.id, { zeilen });
  }));
  $('log-neu').addEventListener('click', async () => {
    if (buch && !(buch.zeilen || []).length) { status('Das aktuelle Logbuch ist noch leer'); return; }
    await neuesLogbuch();
    status('Neues Logbuch angelegt');
  });
}

async function kopieren(text) {
  try {
    await navigator.clipboard.writeText(text);
    status('Logbuch kopiert');
  } catch {
    // Ohne Erlaubnis für die Zwischenablage: Text zum Markieren zeigen
    prompt('Zum Kopieren markieren:', text);
  }
}
