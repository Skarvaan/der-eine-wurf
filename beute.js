/* ============================================================
   BEUTE-GENERATOR — nur für die Spielleitung
   ============================================================

   Die Runden looten gern. Die SL wählt, WIE gelootet wird
   (Taschendiebstahl, Kiste, Besiegte …) und wie wertvoll der Ort
   ist (Plunder bis Sehr selten). Darüber steht die passende Probe
   mit SG, Vorteil/Nachteil und was bei welchem Ergebnis passiert:
   Die Spielenden würfeln am Tisch mit echten Würfeln, die SL tippt
   das Ergebnis an und bekommt die Funde. Sie entscheidet immer
   selbst, ob sie das so übernimmt.

   Die Daten kommen aus dem gewählten Tabellen-Set (feld „beute“
   in daten/sets.js, bisher nur Cirrusheim). Ohne Set mit Beute
   zeigt die Karte nur einen Hinweis.

   Benutzt von spieltisch.js (während des Spiels) und sl.js
   (Reiter Tabellen). Keine Firestore-Daten: Der Zustand lebt nur
   in diesem Modul, damit ein Neuzeichnen der Zone durch neue Daten
   die gewürfelte Beute nicht wegwirft. „Festhalten“ füllt nur das
   Formular auf dem Spieltisch vor, eingetragen wird erst dort.

   Jede Karte steckt in .beute-platz und zeichnet sich selbst neu,
   ohne IDs: Spieltisch und Tabellen können gleichzeitig im DOM
   stehen.
   ============================================================ */

import { sicher, sitzung, status } from './app.js';
import { beuteFuer } from './daten/sets.js';

// Gemeinsamer Zustand für beide Stellen, an denen die Karte steht
// menge: was am Tisch für die Menge gewürfelt wurde (leer = die App würfelt)
const zustand = { art: null, stufe: 'gewoehnlich', ergebnis: 'erfolg', menge: '', funde: null };

const ERGEBNISSE = [
  { schluessel: 'bonus',      kurz: '5+ drüber' },
  { schluessel: 'erfolg',     kurz: 'erreicht' },
  { schluessel: 'preis',      kurz: '1 bis 4 drunter' },
  { schluessel: 'misserfolg', kurz: '5+ drunter' }
];

/* ------------------------------------------------------------
   Würfeln und Ziehen (ohne Oberfläche)
   ------------------------------------------------------------ */

function zufallIndex(n) { return Math.floor(Math.random() * n); }

/** „1“, „1W3“, „2W6“ → gewürfelte Zahl */
function wuerfleAusdruck(text) {
  const t = String(text).match(/^(\d+)\s*W\s*(\d+)$/i);
  if (!t) return parseInt(text, 10) || 1;
  let summe = 0;
  for (let i = 0; i < parseInt(t[1], 10); i++) summe += 1 + zufallIndex(parseInt(t[2], 10));
  return summe;
}

function gewichtetZiehen(gewichte) {
  const eintraege = Object.entries(gewichte);
  let rest = Math.random() * eintraege.reduce((s, [, g]) => s + g, 0);
  for (const [k, g] of eintraege) { rest -= g; if (rest < 0) return k; }
  return eintraege[0][0];
}

/** Ein Fund aus Kategorie und Stufe. Ist die Stufe leer, wird
    abwechselnd darunter und darüber gesucht. */
function fundAus(daten, kat, stufenNr) {
  const reihe = daten.STUFEN.map(s => s.schluessel);
  for (let abstand = 0; abstand < reihe.length; abstand++) {
    for (const nr of [stufenNr - abstand, stufenNr + abstand]) {
      const liste = daten.FUNDE[kat]?.[reihe[nr]];
      if (liste?.length) return { text: liste[zufallIndex(liste.length)], stufe: nr };
    }
  }
  return null;
}

/**
 * Würfelt Beute. Ohne vorgabe würfelt die App auch die Menge.
 * Der erste Fund hat die gewählte Stufe (bei 5+ drüber eine
 * besser), alle weiteren eine darunter: Eine seltene Truhe ist
 * nicht bis oben voll mit Seltenem.
 */
export function beuteWuerfeln(daten, art, stufenNr, ergebnis, vorgabe = null) {
  if (ergebnis === 'misserfolg') return { menge: 0, funde: [] };
  // vorgabe = am Tisch gewürfelte Menge. Der Bonus (+1) kommt obendrauf.
  const grund = vorgabe > 0 ? vorgabe : wuerfleAusdruck(art.menge);
  const menge = grund + (ergebnis === 'bonus' ? 1 : 0);
  const hoechste = daten.STUFEN.length - 1;
  const funde = [];
  const schonDa = new Set();
  for (let i = 0; i < menge; i++) {
    const ziel = i === 0
      ? Math.min(stufenNr + (ergebnis === 'bonus' ? 1 : 0), hoechste)
      : Math.max(stufenNr - 1, 0);
    let fund = null;
    for (let versuch = 0; versuch < 6; versuch++) {
      const kat = gewichtetZiehen(art.gewichte);
      const f = fundAus(daten, kat, ziel);
      if (f && !schonDa.has(f.text)) { fund = { ...f, kat }; break; }
    }
    if (!fund) continue;
    schonDa.add(fund.text);
    funde.push(fund);
  }
  // Ab und zu hängt an einem Fund eine Spur, die Geschichten macht
  if (funde.length && Math.random() < 0.5) {
    funde[zufallIndex(funde.length)].auffaellig = daten.AUFFAELLIG[zufallIndex(daten.AUFFAELLIG.length)];
  }
  return { menge, funde };
}

/* ------------------------------------------------------------
   Oberfläche
   ------------------------------------------------------------ */

/** Die Karte samt Platzhalter. Aufrufer bindet mit bindeBeute(). */
export function beuteHtml({ id = '' } = {}) {
  return `<div class="beute-platz"${id ? ` id="${id}"` : ''}>${innenHtml()}</div>`;
}

function innenHtml() {
  const daten = beuteFuer(sitzung.gruppe);
  if (!daten) {
    return `
      <div class="karte">
        <div class="karte-kopf"><h2>Beute</h2></div>
        <p class="leise">Den Beute-Generator gibt es mit dem Set „Cirrusheim“. Umstellen unter Spielleitung → Tabellen.</p>
      </div>`;
  }
  const art = daten.ARTEN.find(a => a.schluessel === zustand.art) || daten.ARTEN[0];
  zustand.art = art.schluessel;
  const stufenNr = Math.max(0, daten.STUFEN.findIndex(s => s.schluessel === zustand.stufe));
  const stufe = daten.STUFEN[stufenNr];
  const sg = Math.min(25, Math.max(10, art.sg + stufe.sg));

  return `
    <div class="karte beute-karte">
      <div class="karte-kopf"><h2>Beute</h2>
        <span class="hinweis">Nur für dich. Oben die Probe für den Tisch, darunter tippst du an, wie der Wurf ausging.</span></div>

      <div class="beute-wahl">
        <label class="feld"><span>Wie wird gelootet?</span>
          <select data-beute="art">
            ${daten.ARTEN.map(a => `<option value="${a.schluessel}"${a === art ? ' selected' : ''}>${sicher(a.name)}</option>`).join('')}
          </select></label>
        <label class="feld"><span>Wie wertvoll?</span>
          <select data-beute="stufe">
            ${daten.STUFEN.map((s, i) => `<option value="${s.schluessel}"${i === stufenNr ? ' selected' : ''}>${sicher(s.name)}</option>`).join('')}
          </select></label>
      </div>
      <p class="beute-stufe-hinweis">${sicher(stufe.hinweis)}</p>

      <div class="beute-probe">
        <div class="beute-probe-kopf">
          <span>Probe</span>
          <b>${art.proben.map(p => sicher(p).replace(/\s*\((.+)\)$/, ' <small>($1)</small>')).join('<br>oder ')}</b>
          <span class="beute-sg">SG ${sg}</span>
        </div>
        <ul>
          <li><b>Vorteil:</b> ${sicher(art.vorteil)}</li>
          <li><b>Nachteil:</b> ${sicher(art.nachteil)}</li>
        </ul>
        <div class="beute-folgen">
          <div class="gut"><b>5+ drüber</b>${art.menge === '1' ? '2 Funde' : `${sicher(art.menge)} + 1 Funde`}, der erste eine Stufe besser</div>
          <div class="gut"><b>erreicht</b>${sicher(art.menge)} ${art.menge === '1' ? 'Fund' : 'Funde'}</div>
          <div class="mittel"><b>1 bis 4 drunter</b>Beute wie erreicht, aber: ${sicher(art.preis)}</div>
          <div class="schlecht"><b>5+ drunter</b>${sicher(art.misserfolg)}</div>
        </div>
      </div>

      <div class="beute-ergebnis-wahl">
        <span class="leise">Wie ging der Wurf aus?</span>
        <div class="segment">
          ${ERGEBNISSE.map(e => `<button type="button" data-beute-ergebnis="${e.schluessel}"${zustand.ergebnis === e.schluessel ? ' class="aktiv"' : ''}>${e.kurz}</button>`).join('')}
        </div>
      </div>
      ${art.menge !== '1' && zustand.ergebnis !== 'misserfolg' ? `
      <label class="feld beute-menge"><span>Menge: Was zeigt der ${sicher(art.menge)}?${zustand.ergebnis === 'bonus' ? ' (+1 kommt automatisch dazu)' : ''}</span>
        <input type="number" inputmode="numeric" min="1" max="${parseInt(art.menge.split(/W/i)[1], 10) * (parseInt(art.menge, 10) || 1) || 20}" data-beute="menge" value="${sicher(zustand.menge)}" placeholder="leer = die App würfelt"></label>` : ''}
      <button type="button" class="knopf knopf-haupt" data-beute="wuerfeln">Beute würfeln</button>

      ${zustand.funde ? ergebnisHtml(daten, art) : ''}
    </div>`;
}

function ergebnisHtml(daten, art) {
  const { funde, ergebnis } = zustand.funde;
  if (ergebnis === 'misserfolg') {
    return `<div class="beute-ergebnis"><p class="warnschild">${sicher(art.misserfolg)}</p>
      <div class="eintrag-fuss"><button type="button" class="knopf-klein" data-beute="wuerfeln">Nochmal</button></div></div>`;
  }
  return `
    <div class="beute-ergebnis">
      <p class="beute-anzahl">${zustand.funde.menge} ${zustand.funde.menge === 1 ? 'Fund' : 'Funde'}${zustand.funde.vorgabe ? ` (gewürfelt ${zustand.funde.vorgabe}${ergebnis === 'bonus' ? ' + 1 Bonus' : ''})` : ''}</p>
      ${ergebnis === 'preis' ? `<p class="beute-preis"><b>Preis:</b> ${sicher(art.preis)}</p>` : ''}
      <ul class="beute-liste">
        ${funde.map(f => `<li class="stufe-${f.stufe}">
          <span class="beute-marke">${sicher(daten.STUFEN[f.stufe].name)}</span>
          <span class="beute-text">${sicher(f.text)}${f.auffaellig ? `<span class="beute-spur">Auffällig: ${sicher(f.auffaellig)}</span>` : ''}</span>
        </li>`).join('') || '<li><span class="beute-text leise">Nichts Brauchbares.</span></li>'}
      </ul>
      <div class="eintrag-fuss">
        <button type="button" class="knopf-klein" data-beute="wuerfeln">Nochmal</button>
        <button type="button" class="knopf-klein" data-beute="festhalten">Für alle festhalten</button>
      </div>
    </div>`;
}

/** Bindet alle Beute-Karten in behaelter. */
export function bindeBeute(behaelter) {
  behaelter.querySelectorAll('.beute-platz').forEach(platz => binde(platz));
}

function neuZeichnen(platz) {
  platz.innerHTML = innenHtml();
  binde(platz);
}

function binde(platz) {
  const daten = beuteFuer(sitzung.gruppe);
  if (!daten) return;

  platz.querySelector('[data-beute="art"]')?.addEventListener('change', e => {
    zustand.art = e.target.value; zustand.menge = ''; zustand.funde = null; neuZeichnen(platz);
  });
  platz.querySelector('[data-beute="stufe"]')?.addEventListener('change', e => {
    zustand.stufe = e.target.value; zustand.funde = null; neuZeichnen(platz);
  });
  platz.querySelectorAll('[data-beute-ergebnis]').forEach(k => k.addEventListener('click', () => {
    zustand.ergebnis = k.dataset.beuteErgebnis; zustand.funde = null; neuZeichnen(platz);
  }));
  // Nur merken, nicht neu zeichnen: sonst springt der Fokus beim Tippen weg
  platz.querySelector('[data-beute="menge"]')?.addEventListener('input', e => { zustand.menge = e.target.value; });
  platz.querySelectorAll('[data-beute="wuerfeln"]').forEach(k => k.addEventListener('click', () => {
    const art = daten.ARTEN.find(a => a.schluessel === zustand.art) || daten.ARTEN[0];
    const stufenNr = Math.max(0, daten.STUFEN.findIndex(s => s.schluessel === zustand.stufe));
    zustand.funde = { ergebnis: zustand.ergebnis, vorgabe: parseInt(zustand.menge, 10) || null, ...beuteWuerfeln(daten, art, stufenNr, zustand.ergebnis, parseInt(zustand.menge, 10) || null) };
    neuZeichnen(platz);
    platz.querySelector('.beute-ergebnis')?.scrollIntoView({ block: 'nearest' });
  }));
  platz.querySelector('[data-beute="festhalten"]')?.addEventListener('click', () => festhalten(daten));
}

/** Füllt „Für alle festhalten“ auf dem Spieltisch vor. Eingetragen
    wird erst dort, damit die SL vorher kürzen kann (z. B. was die
    Gruppe noch gar nicht bemerkt hat). */
function festhalten(daten) {
  const text = document.getElementById('fest-text');
  const titel = document.getElementById('fest-titel');
  const artWahl = document.getElementById('fest-art');
  if (!text || !titel || !zustand.funde) {
    status('Festhalten geht über den Spieltisch');
    return;
  }
  const art = daten.ARTEN.find(a => a.schluessel === zustand.art);
  titel.value = `Beute: ${art?.name || ''}`;
  text.value = zustand.funde.funde.map(f => `• ${f.text}${f.auffaellig ? ` (${f.auffaellig})` : ''}`).join('\n');
  if (artWahl) artWahl.value = 'journal';
  // Spieltisch-Zone sichtbar machen, falls der Knopf in den Tabellen gedrückt wurde
  document.dispatchEvent(new CustomEvent('beute-festhalten'));
  document.getElementById('tisch-festhalten')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  status('Steht im Festhalten-Formular, prüfen und eintragen');
}
