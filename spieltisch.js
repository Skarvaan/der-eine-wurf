/* ============================================================
   ZONE „SPIELTISCH“ — nur für die Spielleitung
   ============================================================

   Die SL spielt in ihrer Runde meist keinen eigenen Charakter.
   Statt „Mein Charakter“ bekommt sie deshalb diese Zone: alles,
   was sie WÄHREND des Spiels mit einem Tipp erreichen muss.

     gruppe     LP, Stabilität, Schicksal und Zustand aller Figuren
     szene      NSC und Gegner mit Werten aus der Gegnertabelle,
                LP-Zähler, Angriff und Initiative auf Knopfdruck
     festhalten Was die Gruppe erlebt oder erfahren hat, landet in
                „Gemeinsam“ (die Chronik aller). Am Tisch wird offline
                gespielt und echt gewürfelt; die App sammelt, was
                passiert, statt Kommandos zu geben. Wichtiges kann
                zusätzlich oben bei allen eingeblendet werden.
     notieren   Festlegung in den aktuellen Fall schreiben
                („Einmal gesagt, bleibt gesagt“)
     erfinden   Kombiwürfe aus den Tabellen, Ergebnis direkt als
                NSC übernehmen
     beute      Beute-Generator mit Probe (beute.js, Daten im Set)
     spick      Die Regeln, die man mitten in der Szene braucht

   Würfelknöpfe (Angriff, Initiative) erscheinen nur, wenn auf
   diesem Gerät „Würfeln in der App“ an ist, wie überall sonst.

   Die Vorbereitung (Fall, Welt, Tabellen, Runde) bleibt in der
   Zone „Spielleitung“ (sl.js). Getrennt, damit der Spieltisch
   kurz bleibt und auf dem Handy nicht zur endlosen Seite wird.

   NSC liegen in der Sammlung "sl" (typ: 'nsc'). Spieler dürfen
   die laut firestore.rules gar nicht lesen, also darf hier auch
   Geheimes stehen. „Freigeben“ legt wie in der Welt eine
   gekürzte KOPIE in "geteilt" an.
   ============================================================ */

import { SLNotizen, Charaktere, Geteilt, Gruppen } from './speicher.js';
import { $, sicher, status, sitzung, merkeAbo, zufall, wuerfel, nutzerTippt, wuerfelnAktiv, zeitpunkt } from './app.js';
import { REGELN } from './daten/regeln.js';
import { karteHtml } from './daten/regeln-render.js';
import { textMitVerweisen, verlinkbar } from './daten/verweise.js';
import { SETS, setsFuer, eintraegeVon } from './daten/sets.js';
import { beuteHtml, bindeBeute } from './beute.js';
import { ortgenHtml, bindeOrtgen } from './ortgen.js';

/* ------------------------------------------------------------
   Gegnerstufen — aus der Tabelle „Gegner“ in daten/regeln.js
   gelesen, damit eine Änderung im Regelwerk hier mitkommt.
   „fällt beim ersten Treffer“ wird zu 1 LP, „40, ist zweimal
   pro Runde dran“ zu 40 LP plus Vermerk.
   ------------------------------------------------------------ */
const STUFEN = (() => {
  const zeilen = REGELN.find(r => r.titel === 'Gegner')?.tabelle?.zeilen || [];
  const stufen = {};
  zeilen.forEach(([name, vt, angriff, schaden, lp]) => {
    const zahl = parseInt(lp, 10);
    stufen[name.toLowerCase()] = {
      name, vt: parseInt(vt, 10), angriff: parseInt(angriff, 10), schaden,
      lp: Number.isNaN(zahl) ? 1 : zahl,
      vermerk: Number.isNaN(zahl) ? lp : lp.replace(/^\d+,?\s*/, '')
    };
  });
  return stufen;
})();

/* Spickzettel: Regeln, die mitten in der Szene gebraucht werden.
   Die Reihenfolge folgt der Häufigkeit am Tisch. */
const SPICKZETTEL = [
  ['SG festlegen',    'Den SG in zwei Sekunden festlegen'],
  ['Ergebnisse',      'Vier Ergebnisse statt zwei'],
  ['Vorteil',         'Vorteil und Nachteil'],
  ['Kampfrunde',      'Ablauf einer Kampfrunde'],
  ['Gegner',          'Gegner'],
  ['Viele Gegner',    'Viele Gegner auf einmal'],
  ['Angriffe',        'Angriffsmöglichkeiten'],
  ['Gegner zaubern',  'Zauber von Gegnern'],
  ['Elemente',        'Elementarschaden'],
  ['Waffen',          'Waffen und Rüstung'],
  ['Rüstungen',       'Rüstungen'],
  ['Beispielkampf',   'Ein Kampf von Anfang bis Ende'],
  ['Gefahren',        'Stürze, Feuer und andere Gefahren'],
  ['Heilung',         'Heilung'],
  ['Lebenspunkte',    'Lebenspunkte'],
  ['Schreckmomente',  'Stabilität und Schreckmomente'],
  ['Nerven reißen',   'Wenn die Nerven reißen'],
  ['Feststecken',     'Wenn die Gruppe feststeckt']
];

const ARTEN = { journal: 'Journal', indiz: 'Indiz', ort: 'Ort', nsc: 'Person' };

let gid = null;
let charaktere = [];
let notizen = [];
let geteilt = [];          // die Chronik aus „Gemeinsam“, neueste zuerst
let abos = [];
let zeichnenAusstehend = false;
let gruppeGebunden = false;

// Nur auf diesem Gerät: welcher Spickzettel offen ist, letzte
// Würfelergebnisse je NSC, letzter Kombiwurf.
let offenerSpick = null;
const letzteWuerfe = {};      // nscId → Text
let initiative = null;        // Text der letzten Gegner-Initiative
let erfunden = null;          // [{ label, wert }]

function zeichnenSicher() {
  if (nutzerTippt()) { zeichnenAusstehend = true; return; }
  zeichnenAusstehend = false;
  zeichnen();
}

document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (zeichnenAusstehend && !nutzerTippt()) zeichnenSicher();
  }, 120);
});

export function beendeSpieltisch() {
  abos.forEach(f => { try { f(); } catch (e) {} });
  abos = [];
  charaktere = []; notizen = []; geteilt = [];
  gid = null;
}

export function starteSpieltisch(gruppenId) {
  beendeSpieltisch();
  gid = gruppenId;
  const a1 = Charaktere.abonnieren(gid, (liste) => { charaktere = liste; zeichnenSicher(); });
  const a2 = SLNotizen.abonnieren(gid, (liste) => { notizen = liste; zeichnenSicher(); });
  const a3 = Geteilt.abonnieren(gid, (liste) => {
    geteilt = liste.sort((a, b) => (b.angelegt?.seconds || 0) - (a.angelegt?.seconds || 0));
    zeichnenSicher();
  });
  abos = [a1, a2, a3];
  abos.forEach(merkeAbo);
  // Nur einmal anmelden: starteSpieltisch läuft bei jedem
  // Rundenwechsel erneut, der Zuhörer soll sich nicht stapeln.
  if (!gruppeGebunden) {
    document.addEventListener('gruppe-geaendert', zeichnenSicher);
    document.addEventListener('wuerfeln-umgeschaltet', zeichnenSicher);
    gruppeGebunden = true;
  }
  zeichnen();
}

/* ============================================================
   ZEICHNEN
   ============================================================ */

function zeichnen() {
  const behaelter = $('tisch-bereich');
  if (!behaelter || !gid || !sitzung.istSL) return;

  behaelter.innerHTML = `
    <div class="sprungleiste" role="navigation" aria-label="Spieltisch">
      <a href="#tisch-gruppe">Gruppe</a>
      <a href="#tisch-szene">NSC und Gegner</a>
      <a href="#tisch-festhalten">Festhalten</a>
      <a href="#tisch-notieren">Notieren</a>
      <a href="#tisch-erfinden">Erfinden</a>
      <a href="#tisch-ort">Ort</a>
      <a href="#tisch-beute">Beute</a>
      <a href="#tisch-spick">Spickzettel</a>
      <a href="#tisch-hausregeln">Hausregeln</a>
    </div>
    ${gruppeHtml()}
    ${szeneHtml()}
    <div class="bogen-gitter">
      ${festhaltenHtml()}
      ${notierenHtml()}
    </div>
    ${erfindenHtml()}
    ${ortgenHtml({ id: 'tisch-ort' })}
    ${beuteHtml({ id: 'tisch-beute' })}
    ${spickHtml()}
    ${hausregelnHtml()}`;

  binde(behaelter);
  bindeBeute(behaelter);
  bindeOrtgen(behaelter, { speichern: (titel, text) => SLNotizen.anlegen(gid, { typ: 'welt', art: 'ort', titel, text }) });
}

/* ------------------------------------------------------------
   Die Gruppe auf einen Blick
   ------------------------------------------------------------ */

function gruppeHtml() {
  if (!charaktere.length) {
    return `<div class="karte" id="tisch-gruppe"><div class="karte-kopf"><h2>Die Gruppe</h2></div>
      <p class="hinweis-schild">Noch keine Charaktere. Spielende laden: Spielleitung → Runde → Einladungslink.</p></div>`;
  }
  const sortiert = [...charaktere].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
  return `
    <div class="karte" id="tisch-gruppe">
      <div class="karte-kopf"><h2>Die Gruppe</h2>
        <span class="hinweis">Aktualisiert sich von selbst, wenn jemand LP oder Stabilität ändert. Alle Werte stehen unter Spielleitung → Charaktere.</span></div>
      <div class="gruppen-tafel">
        ${sortiert.map(c => {
          const lpMax   = 10 + (c.attribute?.koerper || 0) * 2 + (c.bonusLp || 0);
          const stabMax = 10 + (c.attribute?.wille || 0) * 2 + (c.bonusStab || 0);
          const vt      = 10 + (c.attribute?.geschick || 0) + (c.fertigkeiten?.nahkampf || 0);
          const lp = c.lp ?? lpMax, stab = c.stab ?? stabMax;
          const marken = [
            !c.fertig ? '<span class="zustand warnung">im Baukasten</span>' : '',
            lp <= 0 ? '<span class="zustand gefahr">am Boden</span>'
              : lp <= Math.floor(lpMax / 2) ? '<span class="zustand warnung">angeschlagen</span>' : '',
            stab <= 0 ? '<span class="zustand gefahr">gebrochen</span>'
              : stab <= Math.floor(stabMax / 2) ? '<span class="zustand warnung">erschüttert</span>' : '',
            c.wesen ? '<span class="marke indiz">Wesen</span>' : ''
          ].join('');
          return `
            <div class="tafel-zeile">
              <b class="tafel-name">${sicher(c.name || 'Ohne Namen')}</b>
              <span class="tafel-wert ${klasse(lp, lpMax)}"><small>LP</small>${lp}/${lpMax}</span>
              <span class="tafel-wert ${klasse(stab, stabMax)}"><small>Stab</small>${stab}/${stabMax}</span>
              <span class="tafel-wert"><small>VT</small>${vt}</span>
              <span class="tafel-wert"><small>Schicksal</small>${c.sp || 0}</span>
              <span class="tafel-marken">${marken}</span>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}

function klasse(wert, max) {
  if (wert <= 0) return 'gefahr';
  if (wert <= Math.floor(max / 2)) return 'warnung';
  return '';
}

/* ------------------------------------------------------------
   NSC und Gegner
   ------------------------------------------------------------ */

function alleNsc() {
  // Wer noch steht, zuerst. Danach in der Reihenfolge des Anlegens.
  return notizen.filter(n => n.typ === 'nsc')
    .sort((a, b) => (a.aus === b.aus ? (a.nr || 0) - (b.nr || 0) : a.aus ? 1 : -1));
}

function szeneHtml() {
  const nsc = alleNsc();
  const gegner = nsc.filter(n => STUFEN[n.stufe] && !n.aus);
  return `
    <div class="karte" id="tisch-szene">
      <div class="karte-kopf"><h2>NSC und Gegner</h2>
        <span class="hinweis">Nur du siehst diese Liste. Werte kommen aus der Gegnertabelle: eine Stufe, höchstens eine Besonderheit.</span></div>

      <div class="nsc-anlegen">
        <label class="feld"><span>Name (leer = automatisch)</span>
          <input type="text" id="nsc-name" placeholder="z. B. Schläger, Gräfin Amalie"></label>
        <label class="feld"><span>Art</span>
          <select id="nsc-stufe">
            <option value="person">Person ohne Kampfwerte</option>
            ${Object.entries(STUFEN).map(([k, s]) => `<option value="${k}">Gegner: ${sicher(s.name)} (VT ${s.vt}, ${s.lp} LP)</option>`).join('')}
          </select></label>
        <label class="feld nsc-anzahl"><span>Anzahl</span>
          <select id="nsc-anzahl">${[1, 2, 3, 4, 5, 6].map(n => `<option>${n}</option>`).join('')}</select></label>
        <button type="button" class="knopf knopf-haupt" id="btn-nsc-neu">Anlegen</button>
      </div>

      ${gegner.length && wuerfelnAktiv() ? `
      <div class="nsc-werkzeuge">
        <button type="button" class="knopf" id="btn-initiative">Initiative der Gegner würfeln</button>
        ${initiative ? `<span class="wurf-ergebnis">${sicher(initiative)}</span>` : ''}
      </div>` : ''}

      ${nsc.length ? `<div class="nsc-gitter">${nsc.map(nscKarteHtml).join('')}</div>`
        : '<p class="hinweis-schild">Noch niemand in der Szene. Lege Gegner für den nächsten Kampf an oder eine Person, mit der gleich gesprochen wird. Unter „Erfinden“ entsteht ein NSC mit einem Tipp.</p>'}

      ${nsc.some(n => n.aus) ? '<button type="button" class="knopf-klein" id="btn-nsc-aufraeumen">Alle Ausgeschalteten entfernen</button>' : ''}
    </div>`;
}

function nscKarteHtml(n) {
  const s = STUFEN[n.stufe];
  const lpMax = n.lpMax || s?.lp || 0;
  const lp = n.lp ?? lpMax;
  return `
    <div class="nsc-karte ${n.aus ? 'ist-aus' : ''}" data-nsc="${sicher(n.id)}">
      <div class="nsc-kopf">
        <b>${sicher(n.name || 'Ohne Namen')}</b>
        <span class="marke ${s ? 'sl' : 'nsc'}">${s ? sicher(s.name) : 'Person'}</span>
      </div>
      ${s ? `
      <div class="nsc-werte">
        <span><small>VT</small>${s.vt}</span>
        <span><small>Angriff</small>+${s.angriff}</span>
        <span><small>Schaden</small>${sicher(s.schaden)}</span>
      </div>
      ${s.vermerk && lpMax > 1 ? `<p class="leise nsc-vermerk">${sicher(s.vermerk)}</p>` : ''}
      ${lpMax > 1 ? `
      <div class="nsc-lp">
        <button type="button" class="stufe" data-nsc-lp="-5" aria-label="5 Schaden">−5</button>
        <button type="button" class="stufe" data-nsc-lp="-1" aria-label="1 Schaden">−1</button>
        <span class="nsc-lp-zahl ${klasse(lp, lpMax)}">${lp}<small>/ ${lpMax} LP</small></span>
        <button type="button" class="stufe" data-nsc-lp="1" aria-label="1 heilen">+1</button>
      </div>` : '<p class="leise nsc-vermerk">Fällt beim ersten Treffer.</p>'}` : ''}
      ${n.notiz ? `<p class="nsc-notiz">${textMitVerweisen(n.notiz)}</p>` : ''}
      ${letzteWuerfe[n.id] ? `<p class="wurf-ergebnis">${sicher(letzteWuerfe[n.id])}</p>` : ''}
      <div class="eintrag-fuss">
        ${s && !n.aus && wuerfelnAktiv() ? `<button type="button" class="knopf-klein" data-nsc-angriff>Angriff würfeln</button>` : ''}
        <button type="button" class="knopf-klein" data-nsc-aus>${n.aus ? 'Wieder rein' : 'Ausgeschaltet'}</button>
        <button type="button" class="knopf-klein" data-nsc-notiz>${n.notiz ? 'Notiz ändern' : 'Besonderheit / Notiz'}</button>
        <button type="button" class="knopf-klein" data-nsc-frei>Freigeben</button>
        <button type="button" class="loeschen" data-nsc-weg title="Löschen" aria-label="Löschen">×</button>
      </div>
    </div>`;
}

/* ------------------------------------------------------------
   Für alle festhalten (schreibt in „Gemeinsam“)
   ------------------------------------------------------------ */

function festhaltenHtml() {
  const hinweis = sitzung.gruppe?.ansage?.text;
  return `
    <div class="karte" id="tisch-festhalten">
      <div class="karte-kopf"><h2>Für alle festhalten</h2>
        <span class="hinweis">Was die Gruppe gerade erlebt oder erfahren hat. Landet in „Gemeinsam“, dort lesen alle nach.</span></div>
      <div class="zeile-eingabe">
        <select id="fest-art" aria-label="Art">
          ${Object.entries(ARTEN).map(([k, b]) => `<option value="${k}">${b}</option>`).join('')}
        </select>
        <input type="text" id="fest-titel" placeholder="Überschrift, z. B. Gasthaus Zum Kessel">
      </div>
      <div class="feld" style="margin-top:8px"><span>Text</span>
        ${verlinkbar('<textarea id="fest-text" rows="3" aria-label="Text" placeholder="Der Wirt Jorge hat zugegeben, dass er die Gräfin am Abend gesehen hat."></textarea>')}</div>
      <label class="haken"><input type="checkbox" id="fest-oben">
        <span>Zusätzlich oben bei allen einblenden (für Wichtiges)</span></label>
      <button type="button" class="knopf knopf-haupt" id="btn-festhalten">Eintragen</button>

      ${hinweis ? `<div class="ansage-vorschau"><span>Oben eingeblendet:</span> <b>${sicher(hinweis)}</b>
        <button type="button" class="knopf-klein" id="btn-ansage-weg">Ausblenden</button></div>` : ''}

      ${geteilt.length ? `
      <h3 class="chronik-tag">Zuletzt festgehalten</h3>
      <ul class="liste">
        ${geteilt.slice(0, 5).map(e => `<li><span style="flex:1;min-width:0"><b>${sicher(e.titel || 'Ohne Titel')}</b>
          <span class="leise" style="font-size:13px"> · ${sicher(e.autorName || '')} · ${zeitpunkt(e.angelegt)}</span></span>
          <span class="marke ${e.typ}">${ARTEN[e.typ] || ''}</span></li>`).join('')}
      </ul>` : ''}
    </div>`;
}

/* ------------------------------------------------------------
   Festlegung notieren
   ------------------------------------------------------------ */

function aktuellerFall() {
  // Der zuletzt angelegte Fall gilt als der laufende
  const faelle = notizen.filter(n => n.typ === 'fall');
  return faelle[faelle.length - 1] || null;
}

function notierenHtml() {
  const fall = aktuellerFall();
  const fest = fall?.festlegungen || [];
  return `
    <div class="karte" id="tisch-notieren">
      <div class="karte-kopf"><h2>Festlegung notieren</h2>
        <span class="hinweis">Einmal gesagt, bleibt gesagt. Was du improvisierst und die Gruppe glaubt, gleich hier festhalten.</span></div>
      ${fall ? `
      <p class="leise" style="font-size:13px;margin:0 0 8px">Landet im Fall „${sicher(fall.titel || 'Ohne Titel')}“.</p>
      <div class="zeile-eingabe">
        <input type="text" id="tisch-festlegung" placeholder="Der Wirt heißt Jorge und schuldet der Gilde Geld">
        <button type="button" class="knopf-klein" id="btn-tisch-festlegung">Notieren</button>
      </div>
      ${fest.length ? `<ul class="liste" style="margin-top:10px">${fest.slice(-4).reverse().map(f =>
        `<li><span style="flex:1;min-width:0">${sicher(f)}</span></li>`).join('')}</ul>` : ''}`
      : '<p class="hinweis-schild">Noch kein Fall angelegt. Unter Spielleitung → Fall einen anlegen, dann landen Festlegungen dort.</p>'}
    </div>`;
}

/* ------------------------------------------------------------
   Erfinden (Kombiwürfe)
   ------------------------------------------------------------ */

/* eintraegeVon kommt aus daten/sets.js. Welche Kombiwürfe hier
   stehen, bestimmt das Tabellen-Set der Runde (Spielleitung →
   Tabellen): erst das gewählte Set, darunter das Grundset. */

function erfindenHtml() {
  return `
    <div class="karte" id="tisch-erfinden">
      <div class="karte-kopf"><h2>Schnell erfinden</h2>
        <span class="hinweis">Die Gruppe fragt nach einem Namen oder einem Raum, den du nicht vorbereitet hast? Ein Tipp. Set: <b>${sicher(setsFuer(sitzung.gruppe)[0].name)}</b>, umstellen unter Spielleitung → Tabellen.</span></div>
      ${setsFuer(sitzung.gruppe).map((set, nr, alle) => `
        ${alle.length > 1 ? `<h3 class="chronik-tag">${sicher(set.name)}</h3>` : ''}
        <div class="knopf-gitter">
          ${set.kombis.map((k, i) => `<button type="button" data-kombi="${set.schluessel}:${i}">${sicher(k.titel)}</button>`).join('')}
        </div>`).join('')}
      ${erfunden ? `
      <div class="erfunden">
        ${erfunden.zeilen.map(z => `<div class="ergebnis-zeile"><span class="label">${sicher(z.label)}</span><span class="wert">${sicher(z.wert)}</span></div>`).join('')}
        <div class="eintrag-fuss">
          <button type="button" class="knopf-klein" id="btn-erfunden-nsc">Als NSC übernehmen</button>
          <button type="button" class="knopf-klein" data-kombi="${erfunden.kombi}">Nochmal</button>
        </div>
      </div>` : ''}
    </div>`;
}

/* ------------------------------------------------------------
   Spickzettel
   ------------------------------------------------------------ */

function spickHtml() {
  const regel = offenerSpick ? REGELN.find(r => r.titel === offenerSpick) : null;
  return `
    <div class="karte" id="tisch-spick">
      <div class="karte-kopf"><h2>Spickzettel</h2>
        <span class="hinweis">Antippen zeigt die Regel hier. Alles Weitere steht im Bereich „Regeln“.</span></div>
      <div class="ansage-vorlagen">
        ${SPICKZETTEL.map(([kurz, titel]) => `<button type="button" class="untertab ${offenerSpick === titel ? 'aktiv' : ''}"
          data-spick="${sicher(titel)}">${sicher(kurz)}</button>`).join('')}
      </div>
      ${regel ? `<div class="spick-inhalt">${karteHtml(regel)}</div>` : ''}
    </div>`;
}

/* ------------------------------------------------------------
   Hausregeln (das Formular selbst lebt in der Zone „Regeln“)
   ------------------------------------------------------------ */

function hausregelnHtml() {
  const liste = sitzung.gruppe?.hausregeln || [];
  return `
    <div class="karte" id="tisch-hausregeln">
      <div class="karte-kopf"><h2>Hausregeln</h2>
        <span class="hinweis">Am Tisch etwas beschlossen? Aufschreiben, dann gilt es beim nächsten Mal genauso. Alle sehen es in der Regelübersicht.</span></div>
      ${liste.length ? `<ul class="liste">${liste.map(h => `<li><span style="flex:1;min-width:0">
        <b>${sicher(h.titel || 'Hausregel')}</b> <span class="leise" style="font-size:13px">· ${sicher(h.gruppe || '')}</span></span></li>`).join('')}</ul>` : ''}
      <button type="button" class="knopf knopf-haupt" id="btn-tisch-hausregel">Hausregel aufschreiben</button>
    </div>`;
}

/* ============================================================
   EREIGNISSE
   ============================================================ */

function binde(behaelter) {
  const nscVon = (el) => notizen.find(n => n.id === el.closest('[data-nsc]')?.dataset.nsc);

  // Sprungleiste: weich scrollen statt Anker-Sprung, damit die
  // klebenden Kopfleisten die Überschrift nicht verdecken (siehe
  // scroll-margin-top in stil.css).
  behaelter.querySelectorAll('.sprungleiste a').forEach(a => a.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  // --- NSC anlegen ---
  $('btn-nsc-neu')?.addEventListener('click', async () => {
    const stufe = $('nsc-stufe').value;
    const anzahl = parseInt($('nsc-anzahl').value, 10) || 1;
    const s = STUFEN[stufe];
    const basis = $('nsc-name').value.trim() || (s ? s.name : 'Person');
    const start = alleNsc().reduce((m, n) => Math.max(m, n.nr || 0), 0);
    $('btn-nsc-neu').disabled = true;
    try {
      for (let i = 0; i < anzahl; i++) {
        await SLNotizen.anlegen(gid, {
          typ: 'nsc', stufe,
          // Bei mehreren gleichen Gegnern durchnummerieren, damit
          // man am Tisch sagen kann, welcher getroffen wurde.
          name: anzahl > 1 ? `${basis} ${i + 1}` : basis,
          lp: s?.lp ?? null, lpMax: s?.lp ?? null,
          notiz: '', aus: false, nr: start + i + 1
        });
      }
      $('nsc-name').value = '';
      status(anzahl > 1 ? `${anzahl} angelegt` : 'angelegt');
    } finally {
      const k = $('btn-nsc-neu'); if (k) k.disabled = false;
    }
  });

  behaelter.querySelectorAll('[data-nsc-lp]').forEach(k => k.addEventListener('click', async () => {
    const n = nscVon(k); if (!n) return;
    const lpMax = n.lpMax || STUFEN[n.stufe]?.lp || 0;
    const neu = Math.max(0, Math.min(lpMax, (n.lp ?? lpMax) + parseInt(k.dataset.nscLp, 10)));
    // Bei 0 LP automatisch als ausgeschaltet markieren: Das ist
    // fast immer gemeint und spart am Tisch einen Tipp.
    // Wer von 0 wieder hochgeheilt wird, ist wieder dabei. Ein von
    // Hand ausgeschalteter NSC (geflohen) bleibt es.
    const warAmBoden = (n.lp ?? lpMax) <= 0;
    await SLNotizen.aendern(gid, n.id, { lp: neu, aus: neu <= 0 ? true : warAmBoden ? false : !!n.aus });
  }));

  behaelter.querySelectorAll('[data-nsc-aus]').forEach(k => k.addEventListener('click', async () => {
    const n = nscVon(k); if (!n) return;
    const aenderung = { aus: !n.aus };
    // Wer „wieder rein“ kommt, steht mit mindestens 1 LP da
    if (n.aus && n.lpMax && (n.lp ?? 0) <= 0) aenderung.lp = 1;
    await SLNotizen.aendern(gid, n.id, aenderung);
  }));

  behaelter.querySelectorAll('[data-nsc-angriff]').forEach(k => k.addEventListener('click', () => {
    const n = nscVon(k); const s = STUFEN[n?.stufe]; if (!s) return;
    const roh = wuerfel(20);
    const zusatz = roh === 20 ? ' · natürliche 20!' : roh === 1 ? ' · natürliche 1' : '';
    letzteWuerfe[n.id] = `Angriff: ${roh} + ${s.angriff} = ${roh + s.angriff} gegen VT${zusatz}. Schaden bei Treffer: ${s.schaden}.`;
    zeichnen();
  }));

  behaelter.querySelectorAll('[data-nsc-notiz]').forEach(k => k.addEventListener('click', async () => {
    const n = nscVon(k); if (!n) return;
    const text = prompt('Besonderheit oder Notiz (ein Satz, nur du siehst das):', n.notiz || '');
    if (text === null) return;
    await SLNotizen.aendern(gid, n.id, { notiz: text.trim() });
  }));

  behaelter.querySelectorAll('[data-nsc-frei]').forEach(k => k.addEventListener('click', async () => {
    const n = nscVon(k); if (!n) return;
    // Wie in der Welt: Die Spieler bekommen eine gekürzte KOPIE.
    // Die Notiz kann Geheimes enthalten, deshalb vorher fragen.
    const text = prompt('Was sollen die Spielenden über diese Person sehen?', '');
    if (text === null) return;
    await Geteilt.anlegen(gid, { typ: 'nsc', titel: n.name || 'Unbekannt', text: text.trim(), bild: '' });
    status('freigegeben, steht unter Gemeinsam → Personen');
  }));

  behaelter.querySelectorAll('[data-nsc-weg]').forEach(k => k.addEventListener('click', async () => {
    const n = nscVon(k); if (!n) return;
    if (!confirm(`„${n.name || 'Ohne Namen'}“ löschen?`)) return;
    await SLNotizen.loeschen(gid, n.id);
  }));

  $('btn-nsc-aufraeumen')?.addEventListener('click', async () => {
    const weg = alleNsc().filter(n => n.aus);
    if (!confirm(`${weg.length} ausgeschaltete NSC entfernen?`)) return;
    for (const n of weg) await SLNotizen.loeschen(gid, n.id);
  });

  // Laut Regeln würfeln alle Gegner zusammen EINMAL Initiative.
  // Gegner haben keine Wahrnehmung, also nur der W20.
  $('btn-initiative')?.addEventListener('click', () => {
    initiative = `Gegner-Initiative: ${wuerfel(20)}`;
    zeichnen();
  });

  // --- Für alle festhalten ---
  $('btn-festhalten')?.addEventListener('click', async () => {
    const titel = $('fest-titel').value.trim();
    const text = $('fest-text').value.trim();
    if (!titel && !text) return;
    const knopf = $('btn-festhalten');
    knopf.disabled = true;
    try {
      await Geteilt.anlegen(gid, { typ: $('fest-art').value, titel, text, bild: '' });
      if ($('fest-oben').checked) await Gruppen.ansageSetzen(gid, titel || text);
      $('fest-titel').value = ''; $('fest-text').value = ''; $('fest-oben').checked = false;
      status('eingetragen, steht unter Gemeinsam');
    } finally {
      knopf.disabled = false;
    }
  });
  $('btn-ansage-weg')?.addEventListener('click', async () => {
    await Gruppen.ansageSetzen(gid, '');
    status('ausgeblendet');
  });

  // --- Festlegung ---
  const festlegen = async () => {
    const fall = aktuellerFall();
    const text = $('tisch-festlegung')?.value.trim();
    if (!fall || !text) return;
    await SLNotizen.aendern(gid, fall.id, { festlegungen: [...(fall.festlegungen || []), text] });
    $('tisch-festlegung').value = '';
    status('notiert');
  };
  $('btn-tisch-festlegung')?.addEventListener('click', festlegen);
  $('tisch-festlegung')?.addEventListener('keydown', e => { if (e.key === 'Enter') festlegen(); });

  // --- Erfinden ---
  behaelter.querySelectorAll('[data-kombi]').forEach(k => k.addEventListener('click', () => {
    const [setKey, i] = k.dataset.kombi.split(':');
    const kombi = SETS[setKey]?.kombis[parseInt(i, 10)];
    if (!kombi) return;
    erfunden = {
      kombi: k.dataset.kombi,
      zeilen: kombi.listen.map(l => ({ label: l.label, wert: zufall(eintraegeVon(l.pfad)) || '' }))
    };
    zeichnen();
    $('tisch-erfinden')?.scrollIntoView({ block: 'nearest' });
  }));
  $('btn-erfunden-nsc')?.addEventListener('click', async () => {
    if (!erfunden) return;
    const z = erfunden.zeilen;
    const NAMENSTEILE = ['Vorname', 'Nachname', 'Beiname'];
    let name = NAMENSTEILE.map(t => z.find(x => x.label === t)?.wert).filter(Boolean).join(' ');
    // Gegner aus einem Set: „Normal · Nebelhund aus dem Schlund“
    // wird zu Stufe normal mit passenden Werten und LP.
    let stufe = 'person';
    const gegner = z.find(x => x.label === 'Gegner')?.wert || '';
    const treffer = gegner.match(/^\s*(Schwach|Normal|Stark|Monster)\s*·\s*(.+)$/i);
    if (treffer && STUFEN[treffer[1].toLowerCase()]) {
      stufe = treffer[1].toLowerCase();
      name = name || treffer[2].trim();
    }
    name = name || z[0]?.wert || 'Neue Person';
    const notiz = z.filter(x => !NAMENSTEILE.includes(x.label) && x.label !== 'Gegner')
      .map(x => `${x.label}: ${x.wert}`).join(' · ');
    const lp = STUFEN[stufe]?.lp ?? null;
    const nr = alleNsc().reduce((m, n) => Math.max(m, n.nr || 0), 0) + 1;
    await SLNotizen.anlegen(gid, { typ: 'nsc', stufe, name, notiz, lp, lpMax: lp, aus: false, nr });
    erfunden = null;
    status(`${name} steht jetzt bei NSC und Gegner`);
  });

  $('btn-tisch-hausregel')?.addEventListener('click', () =>
    document.dispatchEvent(new CustomEvent('hausregel-neu')));

  // --- Spickzettel ---
  behaelter.querySelectorAll('[data-spick]').forEach(k => k.addEventListener('click', () => {
    offenerSpick = offenerSpick === k.dataset.spick ? null : k.dataset.spick;
    zeichnen();
    $('tisch-spick')?.scrollIntoView({ block: 'start' });
  }));
}
