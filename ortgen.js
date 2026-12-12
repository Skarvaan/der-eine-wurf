/* ============================================================
   ORT-GENERATOR — Raum, Haus, Firma, Lager, Dungeon (nur SL)
   ============================================================

   Die Gruppe biegt ab, wo nichts vorbereitet ist. Ein Tipp liefert
   einen Ort zum Vorlesen (Sehen, Riechen, Hören) und pro Raum, was
   man benutzen kann, was versteckt ist (mit Probe und SG) und wer
   da ist. Beim Dungeon dazu Fallen, Rätsel, Gegner mit Stufe und
   Wege zwischen den Räumen. Jeder Raum lässt sich einzeln neu
   würfeln, wenn er nicht passt.

   Wie der Beute-Generator: Zustand nur in diesem Modul (ein
   Neuzeichnen der Zone durch neue Daten wirft nichts weg), keine
   IDs, damit Spieltisch und Tabellen gleichzeitig im DOM stehen
   können. Speichern in Welt (privat) macht der Aufrufer (sl.js,
   spieltisch.js) über die mitgegebene Funktion, damit dieses Modul
   keinen Firestore-Zugriff braucht.

   Daten: daten/orte-generator.js (öffentlich, allgemein gehalten).
   ============================================================ */

import { sicher, status } from './app.js';
import { STIMMUNGEN, RAUM_ARTEN, BENUTZBAR, VERSTECKT, WER_DA, STIMMT_NICHT, HAUS, FIRMA, LAGER, DUNGEON } from './daten/orte-generator.js';

const ARTEN = [
  { schluessel: 'raum', name: 'Raum' },
  { schluessel: 'haus', name: 'Haus' },
  { schluessel: 'firma', name: 'Firma' },
  { schluessel: 'lager', name: 'Lager' },
  { schluessel: 'dungeon', name: 'Dungeon' }
];

const zustand = { art: 'raum', stimmung: 'allgemein', ort: null };

/* ------------------------------------------------------------
   Würfeln
   ------------------------------------------------------------ */

const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];
const zahl = (von, bis) => von + Math.floor(Math.random() * (bis - von + 1));
const chance = (p) => Math.random() < p;

function gewichtet(gewichte) {
  const e = Object.entries(gewichte);
  let rest = Math.random() * e.reduce((s, [, g]) => s + g, 0);
  for (const [k, g] of e) { rest -= g; if (rest < 0) return k; }
  return e[0][0];
}

/** Sinneseindruck: gewählte Stimmung überwiegt, Allgemeines mischt mit */
function sinn(stimmung, feld) {
  const eigen = STIMMUNGEN[stimmung]?.[feld] || [];
  const allg = STIMMUNGEN.allgemein[feld];
  return zufall(stimmung !== 'allgemein' && eigen.length && chance(0.7) ? eigen : allg);
}

function vorlesen(stimmung) {
  return `${sinn(stimmung, 'sieht')} Es riecht nach ${sinn(stimmung, 'riecht')}. ${sinn(stimmung, 'hoert')}`;
}

/** Ein Raum. `vergeben`: schon benutzte Raumarten (keine Doppelten) */
function raumWuerfeln(art, stimmung, vergeben = []) {
  const frei = RAUM_ARTEN[art].filter(r => !vergeben.includes(r));
  const name = zufall(frei.length ? frei : RAUM_ARTEN[art]);
  const felder = [];
  if (art === 'dungeon') {
    const inhalt = gewichtet(DUNGEON.inhalt);
    if (inhalt === 'falle') { const f = zufall(DUNGEON.fallen); felder.push(['Falle', `${f.text}. ${f.probe}, sonst ${f.folge}.`, 'kampf']); }
    if (inhalt === 'raetsel') { const r = zufall(DUNGEON.raetsel); felder.push(['Rätsel', r.text, 'tipp'], ['Lösung', r.loesung, 'geheim']); }
    if (inhalt === 'gegner') felder.push(['Gegner', zufall(DUNGEON.gegner), 'kampf']);
    if (inhalt === 'schatz') felder.push(['Schatz', zufall(DUNGEON.schatz), 'gut']);
    if (inhalt === 'hinweis') felder.push(['Hinweis', zufall(DUNGEON.hinweise), '']);
    if (chance(0.5)) felder.push(['Benutzbar', zufall(BENUTZBAR), '']);
    felder.push(['Weiter', zufall(DUNGEON.gaenge), '']);
  } else {
    felder.push(['Benutzbar', zufall(BENUTZBAR), '']);
    if (art === 'raum' || chance(0.6)) {
      const v = zufall(VERSTECKT);
      felder.push(['Versteckt', `${v.text} (${v.probe} ${v.sg})`, 'geheim']);
    }
    if (art === 'raum' || chance(0.45)) felder.push(['Wer ist da', zufall(WER_DA), '']);
    if (chance(art === 'raum' ? 0.5 : 0.25)) felder.push(['Etwas stimmt nicht', zufall(STIMMT_NICHT), 'tipp']);
  }
  return { name, vorlesen: vorlesen(stimmung), felder };
}

function ortWuerfeln(art, stimmung) {
  const anzahl = { raum: 1, haus: zahl(4, 6), firma: zahl(4, 6), lager: zahl(3, 5), dungeon: zahl(5, 7) }[art];
  const raeume = [];
  for (let i = 0; i < anzahl; i++) raeume.push(raumWuerfeln(art, stimmung, raeume.map(r => r.name)));

  // Ein einzelner Raum heißt wie seine Art (Hinterzimmer, Keller …)
  let titel = raeume[0].name, kopf = [];
  if (art === 'haus') {
    const hausArt = zufall(HAUS.arten);
    titel = `Haus: ${hausArt}`;
    kopf = [['Von außen', zufall(HAUS.fassade), 'vorlesen'], ['Wer wohnt da', zufall(HAUS.bewohner), ''], ['Geheimnis', zufall(HAUS.geheimnis), 'geheim']];
  }
  if (art === 'firma') {
    const b = zufall(FIRMA.branchen), n = zufall(FIRMA.namen), z = zufall(FIRMA.zusatz);
    const name = ['Gebrüder', 'Witwe'].includes(z) ? `${z} ${n}` : `${n} ${z}`;
    titel = `${name}, ${b.name}`;
    kopf = [['Macht', b.ware, ''], ['Chefin oder Chef', zufall(FIRMA.chef), ''], ['Sicherung', zufall(FIRMA.sicherung), 'kampf'], ['Geheimnis', zufall(FIRMA.geheimnis), 'geheim']];
  }
  if (art === 'lager') {
    titel = `Lager: ${zufall(LAGER.arten)}`;
    kopf = [['Lagert', zufall(LAGER.waren), ''], ['Sicherung', zufall(LAGER.sicherung), 'kampf'], ['Besonderheit', zufall(LAGER.besonderheit), 'tipp']];
  }
  if (art === 'dungeon') {
    const herz = zufall(DUNGEON.herz);
    titel = `Dungeon: ${zufall(DUNGEON.frueher)}`;
    kopf = [['Jetzt haust dort', zufall(DUNGEON.jetzt), ''], ['Im Innersten', herz, 'geheim']];
    // Der letzte Raum ist das Herz: dort wartet immer ein Gegner oder das Ziel
    const letzter = raeume[raeume.length - 1];
    letzter.name = `Innerstes · ${herz}`;
    letzter.felder = [['Gegner', zufall(DUNGEON.gegner.filter(g => /^(Stark|Monster)/.test(g))), 'kampf'],
      ['Schatz', zufall(DUNGEON.schatz), 'gut']];
  }
  return { art, stimmung, titel, kopf, raeume };
}

/* ------------------------------------------------------------
   Oberfläche
   ------------------------------------------------------------ */

/** Die Karte samt Platzhalter. Aufrufer bindet mit bindeOrtgen(). */
export function ortgenHtml({ id = '' } = {}) {
  return `<div class="ortgen-platz"${id ? ` id="${id}"` : ''}>${innenHtml(false)}</div>`;
}

function feldHtml([label, wert, stil]) {
  return `<p class="og-feld${stil ? ` og-${stil}` : ''}"><b>${sicher(label)}.</b> ${sicher(wert)}</p>`;
}

function innenHtml(kannSpeichern) {
  const o = zustand.ort;
  return `
    <div class="karte ortgen-karte">
      <div class="karte-kopf"><h2>Ort erfinden</h2>
        <span class="hinweis">Raum, Haus, Firma, Lager oder Dungeon in einem Tipp. Kursiv steht, was du vorlesen kannst. Passt ein Raum nicht, würfle nur ihn neu.</span></div>
      <div class="segment og-arten">
        ${ARTEN.map(a => `<button type="button" data-og-art="${a.schluessel}"${zustand.art === a.schluessel ? ' class="aktiv"' : ''}>${a.name}</button>`).join('')}
      </div>
      <label class="feld og-stimmung"><span>Stimmung</span>
        <select data-og="stimmung">
          ${Object.entries(STIMMUNGEN).map(([k, s]) => `<option value="${k}"${zustand.stimmung === k ? ' selected' : ''}>${sicher(s.name)}</option>`).join('')}
        </select></label>
      <button type="button" class="knopf knopf-haupt" data-og="wuerfeln">${sicher(ARTEN.find(a => a.schluessel === zustand.art).name)} würfeln</button>
      ${o ? `
      <div class="og-ergebnis">
        <h3 class="og-titel">${sicher(o.titel)}</h3>
        ${o.kopf.map(feldHtml).join('')}
        <ol class="og-raeume">
          ${o.raeume.map((r, i) => `
          <li class="og-raum">
            <div class="og-raum-kopf">
              <h4>${o.raeume.length > 1 ? `${i + 1} · ${sicher(r.name)}` : 'Beschreibung'}</h4>
              <button type="button" class="knopf-klein og-neu" data-og-neu="${i}" aria-label="Diesen Raum neu würfeln">↻ neu</button>
            </div>
            <p class="og-vorlesen">${sicher(r.vorlesen)}</p>
            ${r.felder.map(feldHtml).join('')}
          </li>`).join('')}
        </ol>
        <div class="eintrag-fuss">
          <button type="button" class="knopf-klein" data-og="wuerfeln">Alles neu</button>
          ${kannSpeichern ? '<button type="button" class="knopf-klein" data-og="speichern">In Welt (privat) speichern</button>' : ''}
        </div>
      </div>` : ''}
    </div>`;
}

/** Text für Welt (privat): Zeilen „Feld: Inhalt“, damit die Karte
    dort im Buchstil mit farbigen Kästen erscheint. */
function alsWelttext(o) {
  const zeilen = o.kopf.map(([l, w, stil]) => `${stil === 'vorlesen' ? 'Spielertext' : l}: ${w}`);
  o.raeume.forEach((r, i) => {
    const rest = r.felder.map(([l, w]) => `${l}: ${w}`).join(' · ');
    zeilen.push(`Raum ${i + 1} · ${r.name}: ${r.vorlesen}${rest ? ` · ${rest}` : ''}`);
  });
  return zeilen.join('\n');
}

/** Bindet alle Ort-Karten in behaelter. speichern(titel, text) ist
    optional; ohne gibt es den Knopf nicht. */
export function bindeOrtgen(behaelter, { speichern = null } = {}) {
  behaelter.querySelectorAll('.ortgen-platz').forEach(platz => {
    platz._speichern = speichern;
    neuZeichnen(platz);
  });
}

function neuZeichnen(platz) {
  platz.innerHTML = innenHtml(!!platz._speichern);
  platz.querySelectorAll('[data-og-art]').forEach(k => k.addEventListener('click', () => {
    zustand.art = k.dataset.ogArt;
    zustand.ort = ortWuerfeln(zustand.art, zustand.stimmung);
    neuZeichnen(platz);
  }));
  platz.querySelector('[data-og="stimmung"]').addEventListener('change', e => { zustand.stimmung = e.target.value; });
  platz.querySelectorAll('[data-og="wuerfeln"]').forEach(k => k.addEventListener('click', () => {
    zustand.ort = ortWuerfeln(zustand.art, zustand.stimmung);
    neuZeichnen(platz);
    platz.querySelector('.og-ergebnis')?.scrollIntoView({ block: 'nearest' });
  }));
  // Achtung: data-og-neu landet als dataset.ogNeu
  platz.querySelectorAll('[data-og-neu]').forEach(k => k.addEventListener('click', () => {
    const i = +k.dataset.ogNeu, o = zustand.ort;
    const istHerz = o.art === 'dungeon' && i === o.raeume.length - 1;
    if (istHerz) { status('Das Innerste bleibt. Für ein neues Ziel: Alles neu.'); return; }
    o.raeume[i] = raumWuerfeln(o.art, o.stimmung, o.raeume.map(r => r.name));
    if (o.art === 'raum') o.titel = o.raeume[0].name;
    neuZeichnen(platz);
  }));
  platz.querySelector('[data-og="speichern"]')?.addEventListener('click', async () => {
    await platz._speichern(zustand.ort.titel, alsWelttext(zustand.ort));
    status('In Welt (privat) gespeichert');
  });
}
