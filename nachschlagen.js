/* ============================================================
   NACHSCHLAGEN — Startansicht der SL am Tisch
   ============================================================

   Warum es das gibt: Welt (privat) zeigt alles als lange Liste
   großer Karten. Zum Vorbereiten gut, am Tisch zu langsam: Man
   scrollt, liest und findet nichts wieder. Hier geht es in drei
   Stufen immer tiefer, wie in einer Kontakte-App:

     1. KACHELN    Personen, Orte, Gruppen, Kreaturen, Geheimnisse,
                   Fall, Am Tisch — mit Anzahl
     2. LISTE      eine Zeile pro Eintrag (Name + Halbsatz),
                   gruppiert nach Ebene der Stadt (wenn das Set
                   Ebenen hat), sonst nach Anfangsbuchstaben;
                   ein Filterfeld oben
     3. STECKBRIEF der Eintrag in Teile geschnitten: „Auf einen
                   Blick“ ist offen, jede Zeile „Feld: Inhalt“ ist
                   ein eigener Teil zum Aufklappen. Rot = nur SL.

   Oben steht immer der Pfad (Start › Personen › Pim), jeder Teil
   davon führt zurück. Der Zustand (wo man gerade ist) lebt nur im
   Modul; neue Daten aus Firestore zeichnen an derselben Stelle neu.

   Gelesen wird über speicher.js (SLNotizen), geschrieben nur beim
   Abhaken eines Fall-Punkts. Bearbeiten bleibt in Welt (privat)
   (sl.js), dorthin führt „Bearbeiten“. Läuft nur für die echte SL.
   ============================================================ */

import { SLNotizen } from './speicher.js';
import { $, sicher, sitzung } from './app.js';
import { ebenenFuer } from './daten/sets.js';
import { ebenenVon, UEBERALL } from './stadtplan.js';
import { FELD_STIL, KASTEN_TITEL, textMitVerweisen } from './daten/verweise.js';
import { inDieSzene, weltEintragOeffnen } from './sl.js';

let gid = null;
let notizen = [];
let abo = null;
// Wo man gerade ist: kategorie = null (Kacheln) | Schlüssel aus KATEGORIEN;
// eintrag = id eines Welteintrags/NSC oder 'fallId:punktId'
let ort = { kategorie: null, eintrag: null };
let filter = '';
let erledigteZeigen = false;

/* Die Kacheln. art = Wert von e.art in Welt (privat). */
const KATEGORIEN = [
  { schluessel: 'person',    name: 'Personen',    symbol: 'person',  arten: ['person'] },
  { schluessel: 'ort',       name: 'Orte',        symbol: 'karte',   arten: ['ort'] },
  { schluessel: 'fraktion',  name: 'Gruppen',     symbol: 'gruppe',  arten: ['fraktion'] },
  { schluessel: 'kreatur',   name: 'Kreaturen',   symbol: 'auge',    arten: ['kreatur'] },
  { schluessel: 'geheimnis', name: 'Geheimnisse und Notizen', symbol: 'schluessel', arten: ['geheimnis', 'notiz'] },
  { schluessel: 'fall',      name: 'Fall',        symbol: 'haken' },
  { schluessel: 'tisch',     name: 'Am Tisch',    symbol: 'tisch' }
];

/* Kleine Strichsymbole, damit die Kacheln ohne Lesen erkennbar sind.
   Pfade im 24er-Raster, Strich in currentColor. */
const SYMBOL = {
  person:     '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  karte:      '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  gruppe:     '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
  auge:       '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  schluessel: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  haken:      '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
  tisch:      '<path d="M3 9h18M5 9v11M19 9v11M7 5h10l2 4H5z"/>'
};
const symbolHtml = (name) =>
  `<svg class="ns-symbol" viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[name] || ''}</svg>`;

// Felder, die schon „Auf einen Blick“ bilden und nicht noch einmal
// als eigener Teil erscheinen
const BLICK_FELDER = ['Wirkt', 'Spielertext', 'Rolle'];
// Steht schon in der Unterzeile
const AUSGEBLENDET = ['Ebene'];
const STUFE_NAME = { person: 'Person', schwach: 'Schwach', normal: 'Normal', stark: 'Stark', monster: 'Monster' };

/* ------------------------------------------------------------
   Start und Ende
   ------------------------------------------------------------ */

export function starteNachschlagen(gruppenId) {
  beendeNachschlagen();
  gid = gruppenId;
  abo = SLNotizen.abonnieren(gid, liste => { notizen = liste; zeichnen(); });
  zeichnen();
}

export function beendeNachschlagen() {
  if (abo) { try { abo(); } catch { /* schon beendet */ } }
  abo = null; gid = null; notizen = [];
  ort = { kategorie: null, eintrag: null };
  filter = '';
  const b = $('buch-bereich');
  if (b) b.innerHTML = '';
}

/* ------------------------------------------------------------
   Daten aufbereiten
   ------------------------------------------------------------ */

const welt = () => notizen.filter(n => n.typ === 'welt');
const nscListe = () => notizen.filter(n => n.typ === 'nsc').sort((a, b) => (a.nr || 0) - (b.nr || 0));
const faelle = () => notizen.filter(n => n.typ === 'fall');

/** Alle Einträge einer Kategorie als einheitliche Zeilen */
function eintraegeVon(kat) {
  if (kat.schluessel === 'fall') {
    const zeilen = [];
    for (const f of faelle()) for (const a of (f.abschnitte || [])) for (const p of (a.punkte || [])) {
      zeilen.push({ id: `${f.id}:${p.id}`, titel: p.text || '', halb: p.info || '', gruppe: a.titel || 'Ohne Abschnitt',
        fall: f, abschnitt: a, punkt: p, erledigt: !!p.erledigt });
    }
    return zeilen;
  }
  if (kat.schluessel === 'tisch') {
    return nscListe().map(n => ({ id: n.id, titel: n.name || 'NSC', halb: [STUFE_NAME[n.stufe], n.notiz].filter(Boolean).join(' · '),
      gruppe: n.aus ? 'Aus dem Spiel' : 'Im Spiel', nsc: n, erledigt: !!n.aus }));
  }
  return welt().filter(e => kat.arten.includes(e.art || 'notiz')).map(e => ({
    id: e.id, titel: e.titel || 'Ohne Titel', halb: e.kurz || ersteZeile(e.text), eintrag: e }));
}

function ersteZeile(text) {
  const z = String(text || '').split('\n').map(s => s.trim()).find(Boolean) || '';
  return z.length > 110 ? z.slice(0, 107) + '…' : z;
}

/** Gruppen für die Liste: Ebene der Stadt, sonst Anfangsbuchstabe */
function gruppieren(kat, zeilen) {
  if (kat.schluessel === 'fall' || kat.schluessel === 'tisch') {
    const reihe = [];
    const map = new Map();
    for (const z of zeilen) {
      if (!map.has(z.gruppe)) { map.set(z.gruppe, []); reihe.push(z.gruppe); }
      map.get(z.gruppe).push(z);
    }
    return reihe.map(n => [n, map.get(n)]);
  }
  const ebenen = ebenenFuer(sitzung.gruppe);
  const sortiert = [...zeilen].sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
  if (ebenen) {
    const alle = [...ebenen, UEBERALL];
    const gruppen = alle.map(eb => [eb.name + (eb.beiname ? ` · ${eb.beiname}` : ''), []]);
    const ohne = [];
    for (const z of sortiert) {
      const s = ebenenVon(z.eintrag, ebenen)[0];
      const i = alle.findIndex(eb => eb.schluessel === s);
      (i >= 0 ? gruppen[i][1] : ohne).push(z);
    }
    if (ohne.length) gruppen.push(['Ohne Ebene', ohne]);
    return gruppen.filter(g => g[1].length);
  }
  const map = new Map();
  for (const z of sortiert) {
    const b = (z.titel[0] || '#').toUpperCase();
    if (!map.has(b)) map.set(b, []);
    map.get(b).push(z);
  }
  return [...map.entries()];
}

/** Text eines Welteintrags in Teile: Zeilen „Feld: Inhalt“ werden
    eigene Teile (gleiche Felder zusammen), freier Text ein Teil „Text“. */
function teileVon(text) {
  const teile = [];
  const nach = new Map();
  for (const roh of String(text || '').split('\n')) {
    const zeile = roh.trim();
    if (!zeile) continue;
    const m = zeile.match(/^([^:\n]{2,28}):\s*(.*)$/);
    const feld = m && !/^https?$/i.test(m[1]) ? m[1].trim() : 'Text';
    const inhalt = m && feld !== 'Text' ? m[2] : zeile;
    if (!nach.has(feld)) { const t = { feld, zeilen: [] }; nach.set(feld, t); teile.push(t); }
    nach.get(feld).zeilen.push(inhalt);
  }
  return teile;
}

/* ------------------------------------------------------------
   Zeichnen
   ------------------------------------------------------------ */

function zeichnen() {
  const b = $('buch-bereich');
  if (!b || !gid) return;
  // Während jemand im Filterfeld tippt, nur die Liste tauschen
  if (document.activeElement?.id === 'ns-filter' && ort.kategorie && !ort.eintrag) { listeFuellen(); return; }
  const kat = KATEGORIEN.find(k => k.schluessel === ort.kategorie);
  if (!kat) b.innerHTML = kachelnHtml();
  else if (!ort.eintrag) b.innerHTML = listeHtml(kat);
  else b.innerHTML = steckbriefHtml(kat);
  verdrahten(b);
  if (kat && !ort.eintrag) listeFuellen();
}

function pfadHtml(kat, titel) {
  return `<nav class="ns-pfad" aria-label="Pfad">
    <button type="button" data-ns-start>Start</button>
    ${kat ? `<span aria-hidden="true">›</span>${titel
      ? `<button type="button" data-ns-kat="${kat.schluessel}">${sicher(kat.name)}</button><span aria-hidden="true">›</span><span class="ns-pfad-hier">${sicher(titel)}</span>`
      : `<span class="ns-pfad-hier">${sicher(kat.name)}</span>`}` : ''}
  </nav>`;
}

function kachelnHtml() {
  return `
    <button type="button" class="ns-suchfeld" data-ns-suche>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      Suchen: Name, Ort, Stichwort …
    </button>
    <div class="ns-kacheln">
      ${KATEGORIEN.map(k => {
        const z = eintraegeVon(k);
        const zahl = k.schluessel === 'fall' ? `${z.filter(x => !x.erledigt).length} offen`
          : k.schluessel === 'tisch' ? `${z.filter(x => !x.erledigt).length} im Spiel`
          : `${z.length} ${z.length === 1 ? 'Eintrag' : 'Einträge'}`;
        return `<button type="button" class="ns-kachel kat-${k.schluessel}" data-ns-kat="${k.schluessel}">
          ${symbolHtml(k.symbol)}<b>${sicher(k.name)}</b><small>${zahl}</small></button>`;
      }).join('')}
    </div>`;
}

function listeHtml(kat) {
  return `
    ${pfadHtml(kat)}
    <div class="ns-listenkopf">
      <input type="search" id="ns-filter" class="ns-filter" placeholder="In ${sicher(kat.name)} filtern" value="${sicher(filter)}" autocomplete="off">
      ${kat.schluessel === 'fall' || kat.schluessel === 'tisch' ? `<label class="ns-schalter"><input type="checkbox" id="ns-erledigt" ${erledigteZeigen ? 'checked' : ''}>
        ${kat.schluessel === 'fall' ? 'Erledigte zeigen' : 'Ausgeschiedene zeigen'}</label>` : ''}
    </div>
    <div id="ns-liste"></div>`;
}

function listeFuellen() {
  const ziel = $('ns-liste');
  const kat = KATEGORIEN.find(k => k.schluessel === ort.kategorie);
  if (!ziel || !kat) return;
  const f = filter.trim().toLowerCase();
  let zeilen = eintraegeVon(kat);
  if (!erledigteZeigen) zeilen = zeilen.filter(z => !z.erledigt);
  let gruppen;
  if (f) {
    // Beim Filtern keine Ebenen-Gruppen: erst Treffer im Namen, dann im Text
    const imNamen = zeilen.filter(z => z.titel.toLowerCase().includes(f));
    const imText = zeilen.filter(z => !imNamen.includes(z) && `${z.halb} ${z.eintrag?.text || ''}`.toLowerCase().includes(f));
    gruppen = [['Im Namen', imNamen], ['Im Text erwähnt', imText]].filter(g => g[1].length);
  } else {
    gruppen = gruppieren(kat, zeilen);
  }
  ziel.innerHTML = gruppen.length ? gruppen.map(([name, liste]) => `
    <section class="ns-gruppe">
      ${name ? `<h3 class="ns-gruppe-titel">${sicher(name)} <span>${liste.length}</span></h3>` : ''}
      <ul class="ns-zeilen">
        ${liste.map(z => `<li><button type="button" class="ns-zeile${z.erledigt ? ' erledigt' : ''}${z.eintrag?.stufe ? ' stufe-' + sicher(z.eintrag.stufe) : ''}" data-ns-eintrag="${sicher(z.id)}">
          <span class="ns-zeile-text"><b>${sicher(z.titel)}</b>${z.halb ? `<small>${sicher(z.halb)}</small>` : ''}</span>
          <span class="ns-pfeil" aria-hidden="true">›</span></button></li>`).join('')}
      </ul>
    </section>`).join('')
    : `<p class="leise ns-leer">${f ? 'Nichts gefunden.' : 'Hier steht noch nichts.'}</p>`;
  ziel.querySelectorAll('[data-ns-eintrag]').forEach(k => k.addEventListener('click', () => {
    ort.eintrag = k.dataset.nsEintrag; zeichnen(); window.scrollTo({ top: 0 });
  }));
}

function steckbriefHtml(kat) {
  const z = eintraegeVon(kat).find(x => x.id === ort.eintrag);
  if (!z) { ort.eintrag = null; return listeHtml(kat); }
  if (z.punkt) return fallPunktHtml(kat, z);
  if (z.nsc) return nscHtml(kat, z);

  const e = z.eintrag;
  const teile = teileVon(e.text);
  // „Rolle“ nur, wenn es keinen Kurztext gibt: meist sagt sie dasselbe
  const blickFelder = e.kurz ? BLICK_FELDER.filter(f => f !== 'Rolle') : BLICK_FELDER;
  const blick = [e.kurz, ...teile.filter(t => blickFelder.includes(t.feld)).flatMap(t => t.zeilen)].filter(Boolean);
  const rest = teile.filter(t => !blickFelder.includes(t.feld) && !AUSGEBLENDET.includes(t.feld));
  // Gibt es weder Kurztext noch Blick-Felder, wird der freie Text der Blick
  if (!blick.length) {
    const frei = rest.findIndex(t => t.feld === 'Text');
    if (frei >= 0) blick.push(...rest.splice(frei, 1)[0].zeilen);
  }
  const ebenen = ebenenFuer(sitzung.gruppe);
  const ebene = ebenen ? ebenenVon(e, ebenen).map(s => [...ebenen, UEBERALL].find(x => x.schluessel === s)?.name).filter(Boolean) : [];
  const unterzeile = [artName(e.art), STUFE_NAME[e.stufe], ...ebene]
    .filter(Boolean).join(' · ');
  const marken = [
    ...teile.some(t => FELD_STIL[t.feld] === 'geheim') ? ['<span class="ns-marke geheim">hat Geheimes</span>'] : [],
    ...(e.tags || []).map(t => `<span class="ns-marke">${sicher(t)}</span>`),
    ...(e.verteiltAn || []).length ? [`<span class="ns-marke gegeben">an ${(e.verteiltAn || []).length} gegeben</span>`] : []
  ];

  return `
    ${pfadHtml(kat, e.titel)}
    <article class="ns-steckbrief art-${sicher(e.art || 'notiz')}">
      <header class="ns-kopf">
        ${symbolHtml(kat.symbol)}
        <div><h2>${sicher(e.titel || 'Ohne Titel')}</h2>${unterzeile ? `<p class="ns-unterzeile">${sicher(unterzeile)}</p>` : ''}</div>
      </header>
      ${marken.length ? `<div class="ns-marken">${marken.join('')}</div>` : ''}
      ${blick.length ? `<section class="ns-blick"><h3>Auf einen Blick</h3>${blick.map(b => `<p>${textMitVerweisen(b)}</p>`).join('')}</section>` : ''}
      ${rest.map(t => teilHtml(t)).join('')}
      <div class="ns-knoepfe">
        ${e.art === 'person' || e.art === 'kreatur' ? `<button type="button" class="knopf knopf-haupt" data-ns-szene="${sicher(e.id)}">In die Szene</button>` : ''}
        <button type="button" class="knopf" data-ns-log="${sicher(e.titel || '')}">+ Log</button>
        <button type="button" class="knopf" data-ns-bearbeiten="${sicher(e.id)}">Bearbeiten</button>
      </div>
    </article>`;
}

function artName(art) {
  return { person: 'Person', ort: 'Ort', fraktion: 'Gruppe', kreatur: 'Kreatur', geheimnis: 'Geheimnis', notiz: 'Notiz' }[art] || 'Notiz';
}

/** Ein aufklappbarer Teil des Steckbriefs. Geheimes ist zu, damit es
    nicht versehentlich vorgelesen wird; Vorlesetext und Kampf offen. */
function teilHtml(t) {
  const stil = FELD_STIL[t.feld] || '';
  const titel = t.feld === 'Text' ? 'Mehr' : (KASTEN_TITEL[stil] && t.feld === 'Spielertext' ? KASTEN_TITEL[stil] : t.feld);
  const offen = stil === 'vorlesen' || stil === 'kampf';
  return `<details class="ns-teil${stil ? ' feld-' + stil : ''}"${offen ? ' open' : ''}>
    <summary><span>${sicher(titel)}</span>${stil === 'geheim' ? '<small>nur SL</small>' : ''}</summary>
    <div class="ns-teil-text">${t.zeilen.map(z => `<p>${textMitVerweisen(z)}</p>`).join('')}</div>
  </details>`;
}

function fallPunktHtml(kat, z) {
  const siehe = (z.punkt.siehe || []).map(titel => {
    const e = welt().find(w => (w.titel || '').trim().toLowerCase() === String(titel).trim().toLowerCase());
    return e ? `<button type="button" class="knopf-klein" data-ns-springe="${sicher(e.id)}" data-ns-art="${sicher(e.art || 'notiz')}">${sicher(titel)} ›</button>`
             : `<span class="leise">${sicher(titel)}</span>`;
  });
  return `
    ${pfadHtml(kat, z.titel.length > 40 ? z.titel.slice(0, 38) + '…' : z.titel)}
    <article class="ns-steckbrief art-fall">
      <p class="ns-unterzeile">${sicher(z.fall.titel || 'Fall')} · ${sicher(z.abschnitt.titel || '')}</p>
      <label class="ns-haken">
        <input type="checkbox" data-ns-haken="${sicher(z.id)}" ${z.erledigt ? 'checked' : ''}>
        <span>${sicher(z.titel)}</span>
      </label>
      ${z.halb ? `<section class="ns-blick"><h3>Dazu</h3>${z.halb.split('\n').filter(Boolean).map(s => `<p>${textMitVerweisen(s)}</p>`).join('')}</section>` : ''}
      ${siehe.length ? `<div class="ns-siehe"><h3>Siehe</h3>${siehe.join('')}</div>` : ''}
      <div class="ns-knoepfe">
        <button type="button" class="knopf" data-ns-log="${sicher(z.titel.slice(0, 60))}">+ Log</button>
      </div>
    </article>`;
}

function nscHtml(kat, z) {
  const n = z.nsc;
  // Steht der NSC auch in Welt (privat)? Dann dorthin verlinken
  const e = welt().find(w => (w.titel || '').trim().toLowerCase() === (n.name || '').trim().toLowerCase());
  return `
    ${pfadHtml(kat, n.name || 'NSC')}
    <article class="ns-steckbrief art-tisch">
      <header class="ns-kopf">${symbolHtml('tisch')}
        <div><h2>${sicher(n.name || 'NSC')}</h2><p class="ns-unterzeile">${sicher([STUFE_NAME[n.stufe], n.lp != null ? `LP ${n.lp}${n.lpMax != null ? ' / ' + n.lpMax : ''}` : '', n.aus ? 'aus dem Spiel' : ''].filter(Boolean).join(' · '))}</p></div>
      </header>
      ${n.notiz ? `<section class="ns-blick"><h3>Notiz</h3><p>${sicher(n.notiz)}</p></section>` : ''}
      <div class="ns-knoepfe">
        ${e ? `<button type="button" class="knopf" data-ns-springe="${sicher(e.id)}" data-ns-art="${sicher(e.art || 'notiz')}">Steckbrief ›</button>` : ''}
        <button type="button" class="knopf" data-ns-log="${sicher(n.name || '')}">+ Log</button>
        <button type="button" class="knopf" data-ns-zone="zone-tisch">Zum Spieltisch</button>
      </div>
    </article>`;
}

/* ------------------------------------------------------------
   Knöpfe
   ------------------------------------------------------------ */

function verdrahten(b) {
  // Achtung: data-ns-kat landet als dataset.nsKat usw.
  b.querySelectorAll('[data-ns-start]').forEach(k => k.addEventListener('click', () => {
    ort = { kategorie: null, eintrag: null }; filter = ''; zeichnen();
  }));
  b.querySelectorAll('[data-ns-kat]').forEach(k => k.addEventListener('click', () => {
    if (ort.kategorie !== k.dataset.nsKat) filter = '';
    ort = { kategorie: k.dataset.nsKat, eintrag: null }; zeichnen(); window.scrollTo({ top: 0 });
  }));
  b.querySelector('[data-ns-suche]')?.addEventListener('click', () => $('btn-suche')?.click());
  $('ns-filter')?.addEventListener('input', e => { filter = e.target.value; listeFuellen(); });
  $('ns-erledigt')?.addEventListener('change', e => { erledigteZeigen = e.target.checked; listeFuellen(); });

  b.querySelectorAll('[data-ns-springe]').forEach(k => k.addEventListener('click', () => {
    const art = k.dataset.nsArt;
    const kat = KATEGORIEN.find(x => x.arten?.includes(art)) || KATEGORIEN[4];
    ort = { kategorie: kat.schluessel, eintrag: k.dataset.nsSpringe }; zeichnen(); window.scrollTo({ top: 0 });
  }));
  b.querySelectorAll('[data-ns-szene]').forEach(k => k.addEventListener('click', () => inDieSzene(k.dataset.nsSzene)));
  b.querySelectorAll('[data-ns-bearbeiten]').forEach(k => k.addEventListener('click', () => weltEintragOeffnen(k.dataset.nsBearbeiten)));
  b.querySelectorAll('[data-ns-zone]').forEach(k => k.addEventListener('click', () =>
    document.dispatchEvent(new CustomEvent('zone-zeigen', { detail: k.dataset.nsZone }))));
  // Das Logbuch lebt in suche.js; es hört auf dieses Ereignis
  b.querySelectorAll('[data-ns-log]').forEach(k => k.addEventListener('click', () =>
    document.dispatchEvent(new CustomEvent('log-vormerken', { detail: k.dataset.nsLog }))));

  b.querySelectorAll('[data-ns-haken]').forEach(k => k.addEventListener('change', async () => {
    const [fallId, punktId] = k.dataset.nsHaken.split(':');
    const f = faelle().find(x => x.id === fallId);
    if (!f) return;
    const abschnitte = (f.abschnitte || []).map(a => ({ ...a, punkte: (a.punkte || []).map(p =>
      p.id === punktId ? { ...p, erledigt: k.checked } : p) }));
    await SLNotizen.aendern(gid, fallId, { abschnitte });
  }));
}
