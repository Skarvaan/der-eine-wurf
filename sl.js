/* ============================================================
   ZONE „SPIELLEITUNG“
   ============================================================

   Fünf Untertabs:

     uebersicht  Alle Charaktere auf einen Blick, FP vergeben
     fall        Wahrheitsnotiz, Erkenntnisse, Uhr, Festlegungen
     welt        Orte, Personen, Fraktionen, Geheimnisse
                 — jeder Eintrag lässt sich an alle freigeben
     tabellen    Würfeltabellen und Kombiwürfe
     runde       Spieler einladen, Steigern freischalten

   Alles in diesem Bereich liegt in der Sammlung "sl", die
   Spieler laut Sicherheitsregeln gar nicht lesen dürfen.
   Freigeben heißt deshalb: eine Kopie in "geteilt" anlegen.
   Das Original bleibt hier und kann Notizen enthalten, die
   niemand sehen soll.
   ============================================================ */

import { SLNotizen, Geteilt, Charaktere, Gruppen, Einladungen, Notizbuch, Wissen } from './speicher.js';
import { $, $$, sicher, status, sitzung, merkeAbo, zufall, nutzerTippt,
         merkeAenderung, hatOffeneAenderungen, alleSpeichern } from './app.js';
import { SETS, setSchluessel, setsFuer, eintraegeVon, ebenenFuer } from './daten/sets.js';
import { stadtplanHtml, reittiereHtml, ebenenVon, UEBERALL } from './stadtplan.js';
import { beuteHtml, bindeBeute } from './beute.js';
import { ortgenHtml, bindeOrtgen } from './ortgen.js';
import { druckeCharaktere } from './druckbogen.js';
import { ATTRIBUTE, FERTIGKEITEN, wertZeile, bindeHilfe } from './daten/werte.js';
import { textMitVerweisen, verlinkbar, feldTextHtml, FELD_STIL } from './daten/verweise.js';
import { REGELN } from './daten/regeln.js';
import { symbol } from './daten/regeln-render.js';

const WELT_ARTEN = {
  ort:        'Ort',
  person:     'Person',
  fraktion:   'Fraktion',
  kreatur:    'Kreatur',
  geheimnis:  'Geheimnis',
  notiz:      'Notiz'
};

/* Kleines rundes Messgerät für die Charakterübersicht — dieselbe
   Optik wie im Spielbogen (siehe ".messgeraet" in stil.css), hier
   aber bewusst eigenständig gehalten statt aus charakter.js
   importiert: Die Zonen kennen einander laut Architektur nicht. */
function messgeraet(wert, max) {
  const klasse = wert <= 0 ? 'gefahr' : wert <= Math.floor(max / 2) ? 'warnung' : 'ok';
  const pct = Math.max(0, Math.min(100, Math.round((wert / max) * 100)));
  return `
    <div class="messgeraet ${klasse}" style="--pct:${pct}%">
      <div class="zeiger-zahl">${wert}<small>/ ${max}</small></div>
    </div>`;
}

let gid = null;
let notizen = [];       // alles aus der Sammlung "sl"
let charaktere = [];
let aktiverTab = 'uebersicht';

/* Charaktere, deren Werte die SL gerade ändert (IDs). Ein Set
   statt einer einzelnen ID: Am PC stehen mehrere Karten
   nebeneinander, und man will zwei Figuren gleichzeitig anpassen
   können. Überlebt das Neuzeichnen nach jedem Schreibvorgang. */
const inBearbeitung = new Set();
let aktiverFallId = null;
let abos = [];
let zeichnenAusstehend = false;

/* Siehe charakter.js: Das Fallblatt besteht fast nur aus
   Textfeldern. Ohne diese Bremse wäre es unbenutzbar. */
function zeichnenSicher() {
  // Nicht neu zeichnen, solange getippt wird oder etwas offen
  // ist — sonst überschreibt der Datenbankstand die Eingaben.
  // Dazu zählen auch getippte, noch nicht gespeicherte Texte an
  // einer Figur (siehe slTextfelderHtml): Ändert ein Spieler
  // währenddessen seine LP, würde das Neuzeichnen sie sonst löschen.
  if (nutzerTippt() || hatOffeneAenderungen('fall')
      || document.querySelector('.sl-textfelder[data-geaendert]')) {
    zeichnenAusstehend = true;
    return;
  }
  zeichnenAusstehend = false;
  zeichnen();
}

/* Der Zwischenstand des Fallblatts. Getippt wird hier hinein,
   geschrieben wird erst auf Knopfdruck. */
let fallEntwurf = {};

function fallGeaendert(fallId) {
  merkeAenderung('fall', async () => {
    await SLNotizen.aendern(gid, fallId, fallEntwurf);
    fallEntwurf = {};
  });
  const el = document.querySelector('#sl-bereich .stand-text');
  if (el) { el.textContent = 'Ungespeicherte Änderungen'; el.classList.add('offen'); }
}

document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (zeichnenAusstehend && !nutzerTippt()) zeichnenSicher();
  }, 120);
});

export function beendeSL() {
  abos.forEach(f => { try { f(); } catch (e) {} });
  abos = [];
  notizen = []; charaktere = [];
}

export function starteSL(gruppenId) {
  gid = gruppenId;

  $$('#sl-tabs .untertab').forEach(tab => {
    tab.addEventListener('click', () => {
      aktiverTab = tab.dataset.sl;
      weltVomFall = false;
      $$('#sl-tabs .untertab').forEach(t => t.classList.toggle('aktiv', t === tab));
      zeichnen();
    });
  });

  const a1 = SLNotizen.abonnieren(gid, (liste) => {
    notizen = liste;
    if (!aktiverFallId) {
      const faelle = notizen.filter(n => n.typ === 'fall');
      aktiverFallId = faelle[0]?.id || null;
    }
    zeichnenSicher();
  });

  const a2 = Charaktere.abonnieren(gid, (liste) => {
    charaktere = liste;
    zeichnenSicher();
  });

  abos = [a1, a2];
  abos.forEach(merkeAbo);
  document.addEventListener('gruppe-geaendert', zeichnenSicher);
  document.addEventListener('gespeichert', () => zeichnenSicher());
  document.addEventListener('verworfen', () => { fallEntwurf = {}; zeichnenAusstehend = false; zeichnen(); });
}

/* ============================================================
   ZEICHNEN
   ============================================================ */

function zeichnen() {
  const behaelter = $('sl-bereich');
  if (!behaelter || !sitzung.istSL) return;

  const zeichner = {
    uebersicht: zeichneUebersicht,
    fall:       zeichneFall,
    welt:       zeichneWelt,
    tabellen:   zeichneTabellen,
    runde:      zeichneRunde
  }[aktiverTab];

  zeichner(behaelter);
}

/* ============================================================
   1  CHARAKTERÜBERSICHT
   ============================================================ */

/* Werte, die sich aus den Attributen ergeben. Bewusst hier
   nachgerechnet statt aus charakter.js importiert: Die Zonen
   kennen einander laut Architektur nicht. */
const lpMaxVon   = (c) => 10 + (c.attribute?.koerper || 0) * 2 + (c.bonusLp || 0);
const stabMaxVon = (c) => 10 + (c.attribute?.wille || 0) * 2 + (c.bonusStab || 0);

/** Wer spielt diese Figur? Aus der Mitgliederliste der Runde. */
function spielerName(c) {
  if (!c.besitzer) return 'unbekannt';
  if (c.besitzer === sitzung.nutzer?.uid) return 'dir';
  return sitzung.gruppe?.mitglieder?.[c.besitzer]?.name || 'jemandem, der die Runde verlassen hat';
}

function slZaehler(c, feld, titel, wert, max, mitKlasse = true) {
  return `
    <div class="zaehler">
      <span class="titel">${titel}</span>
      <button type="button" data-sl-zaehler="${feld}:-1" aria-label="${titel} minus 1">−</button>
      ${mitKlasse ? messgeraet(wert, max) : messgeraet(wert, max).replace(/messgeraet (ok|warnung|gefahr)/, 'messgeraet')}
      <button type="button" data-sl-zaehler="${feld}:1" aria-label="${titel} plus 1">+</button>
    </div>`;
}

/** Die rechte Seite einer Wertzeile: im Bearbeiten-Modus −/+ */
function slWertRechts(art, k, wert, min, max, modus) {
  if (!modus) return `<span class="stand">${wert}</span>`;
  return `
    <button type="button" class="stufe" data-sl-wert="${art}:${k}:-1" ${wert <= min ? 'disabled' : ''} aria-label="weniger">−</button>
    <span class="stand">${wert}</span>
    <button type="button" class="stufe" data-sl-wert="${art}:${k}:1" ${wert >= max ? 'disabled' : ''} aria-label="mehr">+</button>`;
}

/** Textfelder zum Ändern. Jede Zeile hat data-sl-feld; gespeichert
    wird alles auf einmal mit „Texte speichern“, damit beim Tippen
    nicht bei jedem Buchstaben geschrieben wird. */
function slTextfelderHtml(c) {
  const feld = (schluessel, titel, wert, betont = false) => `
    <label class="feld${betont ? ' feld-betont' : ''}"><span>${titel}</span>
      <input type="text" data-sl-feld="${schluessel}" value="${sicher(wert || '')}"></label>`;
  const staerken = [...(c.staerken || [])];
  while (staerken.length < (c.wesen ? 1 : 3)) staerken.push('');
  const makel = [...(c.makel || [])];
  if (!makel.length || (makel[makel.length - 1] || '').trim()) makel.push('');
  return `
    <div class="sl-textfelder">
      <h3 class="chronik-tag">Texte ändern</h3>
      ${feld('name', 'Name', c.name)}
      ${feld('hintergrund', 'Ein Satz, wer die Figur ist', c.hintergrund)}
      ${staerken.map((x, i) => feld('staerke' + i, 'Stärke ' + (i + 1), x)).join('')}
      ${makel.map((x, i) => feld('makel' + i, 'Makel ' + (i + 1), x, true)).join('')}
      ${c.wesen ? feld('gabe', 'Gabe', c.gabe) + feld('bann', 'Bann', c.bann, true)
        + feld('zeichen', 'Zeichen', c.zeichen) + feld('ventil', 'Ventil', c.ventil) : ''}
      ${c.wesen ? '' : feld('anker', 'Anker', c.anker)}
      ${feld('riss', 'Riss', c.riss)}
      <label class="feld"><span>Ausrüstung</span>
        <textarea data-sl-feld="ausruestung" rows="3">${sicher(c.ausruestung || '')}</textarea></label>
      <label class="feld"><span>Geld</span>
        <input type="text" data-sl-feld="geld" value="${sicher(c.geld || '')}"></label>
      <label class="feld"><span>Narben (eine pro Zeile)</span>
        <textarea data-sl-feld="narben" rows="2">${sicher((c.narben || []).join(NEUE_ZEILE))}</textarea></label>
      <button type="button" class="knopf knopf-haupt" data-sl-texte>Texte speichern</button>
    </div>`;
}

function charakterKarteHtml(c) {
  const lpMax = lpMaxVon(c), stabMax = stabMaxVon(c);
  const vt = 10 + (c.attribute?.geschick || 0) + (c.fertigkeiten?.nahkampf || 0);
  const modus = inBearbeitung.has(c.id);
  return `
    <div class="karte" data-charakter="${sicher(c.id)}">
      <div class="karte-kopf">
        <h2>${sicher(c.name || 'Ohne Namen')}</h2>
        <button type="button" class="knopf-klein ${modus ? 'knopf-haupt' : ''}" data-sl-bearbeiten>
          ${modus ? 'Fertig' : 'Werte ändern'}</button>
        <span class="hinweis"><b>Gespielt von ${sicher(spielerName(c))}</b>${c.hintergrund ? ` · ${sicher(c.hintergrund)}` : ''}</span>
      </div>

      ${slZaehler(c, 'lp', 'LP', c.lp ?? lpMax, lpMax)}
      ${slZaehler(c, 'stab', 'Stabilität', c.stab ?? stabMax, stabMax)}
      ${slZaehler(c, 'sp', 'Schicksal', c.sp || 0, 3, false)}
      <p class="leise" style="font-size:13px;margin:0 0 10px">Verteidigung ${vt}</p>

      ${c.fertig ? '' : '<p class="warnschild">Noch im Baukasten, nicht fertig.</p>'}

      <!-- Alle Werte, nicht nur die besten: Die SL muss am Tisch
           auch sehen, dass jemand Heimlichkeit 0 hat. Aufklappbar,
           damit vier Charaktere nebeneinander nicht endlos lang
           werden. -->
      <details class="sl-werte" open>
        <summary>Attribute</summary>
        ${Object.entries(ATTRIBUTE).map(([k, bez]) =>
          wertZeile(k, bez, slWertRechts('attribut', k, c.attribute?.[k] ?? 0, 1, 7, modus))).join('')}
      </details>
      <details class="sl-werte" open>
        <summary>Fertigkeiten</summary>
        ${Object.entries(FERTIGKEITEN).map(([k, bez]) =>
          wertZeile(k, bez, slWertRechts('fertigkeit', k, c.fertigkeiten?.[k] || 0, 0, 5, modus),
            { gedimmt: !modus && !(c.fertigkeiten?.[k] > 0) })).join('')}
      </details>

      ${modus ? slTextfelderHtml(c) : `
      <ul class="liste">
        ${(c.staerken || []).slice(0, c.wesen ? 1 : 3).filter(Boolean).map(x => `<li><span style="flex:1">${sicher(x)}</span><span class="marke ort">Stärke</span></li>`).join('')}
        ${c.wesen && (c.gabe || '').trim() ? `<li><span style="flex:1">${sicher(c.gabe)}</span><span class="marke indiz">Gabe</span></li>` : ''}
        ${(c.makel || []).filter(Boolean).map(m => `<li><span style="flex:1">${sicher(m)}</span><span class="marke sl">Makel</span></li>`).join('')}
        ${c.wesen && (c.bann || '').trim() ? `<li><span style="flex:1">${sicher(c.bann)}</span><span class="marke sl">Bann</span></li>` : ''}
        ${c.wesen && (c.zeichen || '').trim() ? `<li><span style="flex:1">${sicher(c.zeichen)}</span><span class="marke nsc">Zeichen</span></li>` : ''}
        ${(c.narben || []).map(n => `<li><span style="flex:1">${sicher(n)}</span><span class="marke sl">Narbe</span></li>`).join('')}
      </ul>

      ${c.wesen ? `
      <p class="warnschild" style="margin-top:10px">
        <b>Ventil:</b> ${sicher((c.ventil || '').trim() || 'nicht festgelegt')}. Ersetzt den Anker, normale Erholung greift bei dieser Figur nicht.
      </p>` : ''}

      ${(c.anker && !c.wesen) || c.riss ? `
      <p class="hinweis-schild" style="margin-top:10px">
        ${c.anker && !c.wesen ? `<b>Anker:</b> ${sicher(c.anker)}<br>` : ''}
        ${c.riss  ? `<b>Riss:</b> ${sicher(c.riss)}` : ''}
      </p>` : ''}

      ${(c.ausruestung || '').trim() ? `
      <p class="hinweis-schild" style="margin-top:10px;white-space:pre-line"><b>Ausrüstung:</b> ${sicher(c.ausruestung)}</p>` : ''}
      ${(c.geld || '').trim() ? `<p class="hinweis-schild" style="margin-top:6px"><b>Geld:</b> ${sicher(c.geld)}</p>` : ''}`}

      <!-- Das Notizbuch liegt in einer eigenen Sammlung (nur Besitzer
           und SL lesen). Erst auf Knopfdruck laden: sonst hinge an
           jeder Karte ein Dauer-Abo, auch wenn niemand hineinsieht. -->
      ${c.besitzer ? `
      <details class="sl-werte" data-notizbuch-von="${sicher(c.besitzer)}">
        <summary>Notizbuch</summary>
        <p class="notizbuch-lesen leise">Lade …</p>
      </details>` : ''}

      <div class="eintrag-fuss">
        <span class="leise" style="font-size:13px">${c.fp || 0} FP</span>
        <button type="button" class="knopf-klein" data-fp="${c.id}:1">+1 FP</button>
        <button type="button" class="knopf-klein" data-fp="${c.id}:2">+2 FP (Abschluss)</button>
        <button type="button" class="knopf-klein" data-heilen="${c.id}">Voll heilen</button>
        <button type="button" class="knopf-klein" data-pdf="${sicher(c.id)}">PDF</button>
      </div>
    </div>`;
}

const NEUE_ZEILE = String.fromCharCode(10);

function zeichneUebersicht(behaelter) {
  if (!charaktere.length) {
    behaelter.innerHTML = `<div class="karte"><div class="karte-kopf"><h2>Charaktere</h2></div>
      <p class="hinweis-schild">Noch keine Charaktere. Lade deine Spieler unter „Runde“ ein.</p></div>`;
    return;
  }

  /* Die SL sieht hier nur Charaktere, die schon in der Runde liegen
     (Werkstatt-Charaktere sind laut firestore.rules nur für ihre
     Besitzer lesbar). Deshalb kann sie auch nur diese als PDF
     sichern, ohne dass dafür eine eigene Prüfung nötig wäre. */
  behaelter.innerHTML = `
    <div class="speichern-oben">
      <span class="leise" style="font-size:13px">${charaktere.length === 1 ? 'Ein Charakter' : charaktere.length + ' Charaktere'} in dieser Runde</span>
      <button type="button" class="knopf knopf-pdf" id="btn-alle-pdf">Alle als PDF sichern</button>
    </div>
    <p class="hinweis-schild">Unter „Werte ändern“ lässt sich jede Figur direkt anpassen. LP, Stabilität und Schicksal ändern sich mit − und + sofort, auch auf dem Gerät der Spielenden. Hat dort gerade jemand ungespeicherte Änderungen, gewinnt beim Speichern seine Fassung.</p>
    <div class="bogen-gitter">${charaktere.map(charakterKarteHtml).join('')}</div>`;

  // FP vergeben
  behaelter.querySelectorAll('[data-fp]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const [id, menge] = knopf.dataset.fp.split(':');
      const c = charaktere.find(x => x.id === id);
      await Charaktere.aendern(gid, id, { fp: (c.fp || 0) + parseInt(menge, 10) });
      status('FP vergeben');
    });
  });

  bindeHilfe(behaelter);
  bindeSlBearbeiten(behaelter);

  // Achtung: data-notizbuch-von landet als dataset.notizbuchVon
  behaelter.querySelectorAll('[data-notizbuch-von]').forEach(det => {
    det.addEventListener('toggle', () => {
      if (!det.open || det.dataset.geladen) return;
      det.dataset.geladen = '1';
      const ziel = det.querySelector('.notizbuch-lesen');
      Notizbuch.lesen(gid, det.dataset.notizbuchVon)
        .then(text => {
          // textContent statt innerHTML: Spielertext, kein HTML
          ziel.textContent = text.trim() || 'Noch nichts notiert.';
          ziel.classList.toggle('leise', !text.trim());
        })
        .catch(fehler => {
          console.warn('Notizbuch nicht lesbar:', fehler.code);
          ziel.textContent = 'Notizbuch konnte nicht geladen werden.';
          delete det.dataset.geladen;   // beim nächsten Aufklappen neu versuchen
        });
    });
  });

  behaelter.querySelectorAll('[data-pdf]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const c = charaktere.find(x => x.id === knopf.dataset.pdf);
      if (c) druckeCharaktere([c]);
    });
  });

  $('btn-alle-pdf')?.addEventListener('click', () => {
    // Alphabetisch, damit das Sammel-PDF jede Sitzung gleich aussieht
    const sortiert = [...charaktere].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
    druckeCharaktere(sortiert, {
      dateiname: `Charakterboegen ${sitzung.gruppe?.name || 'Runde'}`
    });
  });

  behaelter.querySelectorAll('[data-heilen]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const c = charaktere.find(x => x.id === knopf.dataset.heilen);
      await Charaktere.aendern(gid, c.id, {
        lp:   10 + (c.attribute?.koerper || 0) * 2 + (c.bonusLp || 0),
        stab: 10 + (c.attribute?.wille || 0) * 2 + (c.bonusStab || 0)
      });
      status('geheilt');
    });
  });
}

/* Alle Änderungen der SL an einer Figur werden SOFORT geschrieben
   (wie FP vergeben): Am Tisch soll ein Tipp auf „−“ reichen, ohne
   danach noch an Speichern denken zu müssen. Nur die Textfelder
   haben einen eigenen Knopf, weil dort getippt wird. */
function bindeSlBearbeiten(behaelter) {
  const figur = (el) => charaktere.find(x => x.id === el.closest('[data-charakter]')?.dataset.charakter);

  behaelter.querySelectorAll('.sl-textfelder').forEach(f =>
    f.addEventListener('input', () => { f.dataset.geaendert = '1'; }));

  behaelter.querySelectorAll('[data-sl-bearbeiten]').forEach(k => k.addEventListener('click', () => {
    const c = figur(k); if (!c) return;
    const offen = k.closest('[data-charakter]').querySelector('.sl-textfelder[data-geaendert]');
    if (offen && !confirm('Die geänderten Texte sind noch nicht gespeichert. Trotzdem schließen?')) return;
    if (inBearbeitung.has(c.id)) inBearbeitung.delete(c.id); else inBearbeitung.add(c.id);
    zeichnen();
  }));

  // Achtung: data-sl-zaehler landet als dataset.slZaehler
  behaelter.querySelectorAll('[data-sl-zaehler]').forEach(k => k.addEventListener('click', async () => {
    const c = figur(k); if (!c) return;
    const [feld, schritt] = k.dataset.slZaehler.split(':');
    const max = { lp: lpMaxVon(c), stab: stabMaxVon(c), sp: 3 }[feld];
    const jetzt = c[feld] ?? (feld === 'sp' ? 0 : max);
    const neu = Math.max(0, Math.min(max, jetzt + parseInt(schritt, 10)));
    if (neu === jetzt) return;
    await Charaktere.aendern(gid, c.id, { [feld]: neu });
  }));

  behaelter.querySelectorAll('[data-sl-wert]').forEach(k => k.addEventListener('click', async () => {
    const c = figur(k); if (!c) return;
    const [art, schluessel, schritt] = k.dataset.slWert.split(':');
    const pfad = art === 'attribut' ? 'attribute' : 'fertigkeiten';
    const [min, max] = art === 'attribut' ? [1, 7] : [0, 5];
    const neu = Math.max(min, Math.min(max, (c[pfad]?.[schluessel] || 0) + parseInt(schritt, 10)));
    // Punktpfad: ändert nur diesen einen Wert, nicht die ganze Liste
    const aenderung = { [`${pfad}.${schluessel}`]: neu };
    // Sinkt Körper oder Wille, dürfen LP/Stabilität nicht über dem
    // neuen Maximum stehen bleiben.
    const probe = { ...c, [pfad]: { ...c[pfad], [schluessel]: neu } };
    if ((c.lp ?? 0) > lpMaxVon(probe)) aenderung.lp = lpMaxVon(probe);
    if ((c.stab ?? 0) > stabMaxVon(probe)) aenderung.stab = stabMaxVon(probe);
    await Charaktere.aendern(gid, c.id, aenderung);
  }));

  behaelter.querySelectorAll('[data-sl-texte]').forEach(k => k.addEventListener('click', async () => {
    const c = figur(k); if (!c) return;
    const karte = k.closest('[data-charakter]');
    const wert = (f) => karte.querySelector(`[data-sl-feld="${f}"]`)?.value.trim() ?? '';
    const sammle = (praefix) => [...karte.querySelectorAll(`[data-sl-feld^="${praefix}"]`)]
      .map(el => el.value.trim());
    const aenderung = {
      name: wert('name'), hintergrund: wert('hintergrund'),
      anker: wert('anker'), riss: wert('riss'), ausruestung: wert('ausruestung'), geld: wert('geld'),
      // Leere Zeilen am Ende fallen weg, leere in der Mitte bleiben
      // stehen, damit die Reihenfolge erhalten bleibt.
      // Bei Wesen ist nur Stärke 1 sichtbar; die übrigen bleiben
      // unangetastet im Charakter stehen (wie in charakter.js).
      staerken: (() => { const st = [...(c.staerken || [])]; sammle('staerke').forEach((v, i) => { st[i] = v; }); return st; })(),
      makel: sammle('makel').filter((m, i, l) => m || l.slice(i).some(Boolean)),
      narben: wert('narben').split(NEUE_ZEILE).map(z => z.trim()).filter(Boolean)
    };
    if (c.wesen) Object.assign(aenderung, {
      gabe: wert('gabe'), bann: wert('bann'), zeichen: wert('zeichen'), ventil: wert('ventil')
    });
    k.disabled = true;
    try {
      await Charaktere.aendern(gid, c.id, aenderung);
      // Jetzt darf neu gezeichnet werden (zeigt den gespeicherten Stand)
      delete karte.querySelector('.sl-textfelder')?.dataset.geaendert;
      status('Texte gespeichert');
      zeichnenSicher();
    } finally {
      k.disabled = false;
    }
  }));
}

/* ============================================================
   2  FALLBLATT
   ============================================================ */

function zeichneFall(behaelter) {
  const faelle = notizen.filter(n => n.typ === 'fall');
  const fall = faelle.find(f => f.id === aktiverFallId) || faelle[0] || null;

  if (!fall) {
    behaelter.innerHTML = `
      <div class="karte">
        <div class="karte-kopf"><h2>Fallblatt</h2></div>
        <p class="hinweis-schild">Fünf Zeilen Wahrheit, und du kannst den ganzen Abend improvisieren. Alles Weitere begründest du im Spiel rückwärts.</p>
        <button type="button" class="knopf knopf-haupt" id="btn-fall-neu">Ersten Fall anlegen</button>
        ${fallPaketHtml()}
      </div>`;
    $('btn-fall-neu').addEventListener('click', fallAnlegen);
    fallPaketVerdrahten();
    return;
  }

  aktiverFallId = fall.id;
  const uhr = fall.uhr || 0;
  // Eigene Uhr eines Falls (aus einem Fall-Paket, z. B. sechs
  // Felder), sonst die vier allgemeinen Felder aus dem Regelwerk
  const uhrFelder = Array.isArray(fall.uhrFelder) && fall.uhrFelder.length ? fall.uhrFelder : [
    'Etwas verschwindet: Zeuge, Dokument, Spur',
    'Der Gegner handelt: jemand wird bedroht, versetzt, gekauft',
    'Es wird persönlich gefährlich für die Gruppe',
    'Das, was in Zeile fünf steht, passiert'];

  behaelter.innerHTML = `
    <div class="speichern-oben">
      <button type="button" class="knopf knopf-haupt" id="btn-fall-speichern">Speichern</button>
      <span class="stand-text ${hatOffeneAenderungen('fall') ? 'offen' : ''}">
        ${hatOffeneAenderungen('fall') ? 'Ungespeicherte Änderungen' : 'Alles gespeichert'}
      </span>
    </div>
    ${fallVorlesenHtml(fall)}
    <div class="karte">
      <div class="karte-kopf">
        <h2>Fall</h2>
        <select id="fall-wahl" style="min-height:38px;padding:4px 8px;border:1px solid var(--linie);border-radius:8px;background:var(--bg);color:var(--text)">
          ${faelle.map(f => `<option value="${f.id}" ${f.id === fall.id ? 'selected' : ''}>${sicher(f.titel || 'Ohne Titel')}</option>`).join('')}
        </select>
        <button type="button" class="knopf-klein" id="btn-fall-neu">Neu</button>
      </div>
      ${fallPaketHtml()}

      <label class="feld"><span>Titel</span>
        <input type="text" data-fall="titel" value="${sicher(fall.titel || '')}"></label>

      <div class="bogen-gitter">
        <label class="feld"><span>Was ist passiert</span>
          <textarea data-fall="passiert" rows="2" class="auto-hoch">${sicher(fall.passiert || '')}</textarea></label>
        <label class="feld"><span>Wer war es</span>
          <textarea data-fall="wer" rows="2" class="auto-hoch">${sicher(fall.wer || '')}</textarea></label>
        <label class="feld"><span>Was wollte er</span>
          <textarea data-fall="wollte" rows="2" class="auto-hoch">${sicher(fall.wollte || '')}</textarea></label>
        <label class="feld"><span>Was ging schief</span>
          <textarea data-fall="schief" rows="2" class="auto-hoch">${sicher(fall.schief || '')}</textarea></label>
      </div>
      <label class="feld feld-betont"><span>Was passiert als Nächstes, wenn niemand eingreift</span>
        <textarea data-fall="naechstes" rows="2" class="auto-hoch">${sicher(fall.naechstes || '')}</textarea></label>
    </div>

    <div class="bogen-gitter">
      <div class="karte">
        <div class="karte-kopf"><h2>Die drei Erkenntnisse</h2>
          <span class="hinweis">Wozu die Gruppe kommen soll. Für jede: drei Hinweise, drei Orte, drei Fertigkeiten.</span></div>
        <label class="feld"><span>1</span><textarea data-fall="erkenntnis1" rows="1" class="auto-hoch">${sicher(fall.erkenntnis1 || '')}</textarea></label>
        <label class="feld"><span>2</span><textarea data-fall="erkenntnis2" rows="1" class="auto-hoch">${sicher(fall.erkenntnis2 || '')}</textarea></label>
        <label class="feld"><span>3</span><textarea data-fall="erkenntnis3" rows="1" class="auto-hoch">${sicher(fall.erkenntnis3 || '')}</textarea></label>
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>Die Uhr</h2></div>
        <div class="uhr">
          ${uhrFelder.map((_, j) => `<button type="button" data-uhr="${j + 1}" class="${j + 1 <= uhr ? 'voll' : ''}">${j + 1}</button>`).join('')}
        </div>
        <p class="hinweis-schild">
          Ein Feld pro Szene ohne Fortschritt oder pro Fehler der Gruppe. Sie füllt sich nicht als Strafe, die Welt läuft weiter.<br><br>
          ${uhrFelder.map((t, j) => `<span class="${j + 1 <= uhr ? 'uhr-passiert' : ''}"><b>${j + 1}</b> ${sicher(t)}</span>`).join('<br>')}
        </p>
      </div>
    </div>

    ${fallStraengeHtml(fall)}

    <div class="bogen-gitter">
      <div class="karte">
        <div class="karte-kopf"><h2>Festgelegt im Spiel</h2>
          <span class="hinweis">Sobald eine Spielerentscheidung von einer Antwort abhängt: hier eintragen. Ab dann ist es Kanon.</span></div>
        <div class="zeile-eingabe">
          <input type="text" id="festlegung-eingabe" placeholder="z. B. Grothe war an dem Abend im Haus">
          <button type="button" class="knopf" id="btn-festlegung">Festlegen</button>
        </div>
        <ul class="liste">
          ${(fall.festlegungen || []).map((f, i) => `
            <li><span style="flex:1">${sicher(f)}</span>
            <button type="button" class="loeschen" data-fweg="${i}">×</button></li>`).join('')
            || '<li class="leise">Noch nichts festgelegt.</li>'}
        </ul>
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>Theorien der Spieler</h2>
          <span class="hinweis">Mittippen, was am Tisch gesagt wird. Falsche Theorien werden zu echten Fährten — nie zu Sackgassen.</span></div>
        <div class="zeile-eingabe">
          <input type="text" id="theorie-eingabe" placeholder="„Die haben nachts was anderes produziert“">
          <button type="button" class="knopf" id="btn-theorie">Notieren</button>
        </div>
        <ul class="liste">
          ${(fall.theorien || []).map((t, i) => `
            <li><span style="flex:1">${sicher(t)}</span>
            <button type="button" class="loeschen" data-tweg="${i}">×</button></li>`).join('')
            || '<li class="leise">Noch nichts notiert.</li>'}
        </ul>
      </div>
    </div>

    <div class="karte">
      <div class="karte-kopf"><h2>Diesen Fall löschen</h2></div>
      <button type="button" class="knopf knopf-gefahr" id="btn-fall-weg">Löschen</button>
    </div>
  `;

  // --- Ereignisse ---
  $('btn-fall-neu').addEventListener('click', fallAnlegen);

  $('fall-wahl').addEventListener('change', (e) => {
    aktiverFallId = e.target.value;
    zeichnen();
  });

  $('btn-fall-speichern').addEventListener('click', () => alleSpeichern());

  // Die Textfelder schreiben nur in den Entwurf. Erst der
  // Speichern-Knopf schickt alles in EINEM Vorgang los.
  behaelter.querySelectorAll('[data-fall]').forEach(el => {
    el.addEventListener('input', () => {
      fallEntwurf[el.dataset.fall] = el.value;
      fall[el.dataset.fall] = el.value;   // Anzeige aktuell halten
      fallGeaendert(fall.id);
    });
  });

  behaelter.querySelectorAll('[data-uhr]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const i = parseInt(knopf.dataset.uhr, 10);
      await SLNotizen.aendern(gid, fall.id, { uhr: uhr === i ? i - 1 : i });
    });
  });

  const anhaengen = async (feld, wert) => {
    const liste = [...(fall[feld] || []), wert];
    await SLNotizen.aendern(gid, fall.id, { [feld]: liste });
  };

  $('btn-festlegung').addEventListener('click', async () => {
    const wert = $('festlegung-eingabe').value.trim();
    if (wert) { await anhaengen('festlegungen', wert); }
  });
  $('festlegung-eingabe').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-festlegung').click(); });

  $('btn-theorie').addEventListener('click', async () => {
    const wert = $('theorie-eingabe').value.trim();
    if (wert) { await anhaengen('theorien', wert); }
  });
  $('theorie-eingabe').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-theorie').click(); });

  behaelter.querySelectorAll('[data-fweg]').forEach(k => k.addEventListener('click', async () => {
    const liste = (fall.festlegungen || []).filter((_, i) => i !== parseInt(k.dataset.fweg, 10));
    await SLNotizen.aendern(gid, fall.id, { festlegungen: liste });
  }));

  behaelter.querySelectorAll('[data-tweg]').forEach(k => k.addEventListener('click', async () => {
    const liste = (fall.theorien || []).filter((_, i) => i !== parseInt(k.dataset.tweg, 10));
    await SLNotizen.aendern(gid, fall.id, { theorien: liste });
  }));

  $('btn-fall-weg').addEventListener('click', async () => {
    if (!confirm('Diesen Fall wirklich löschen?')) return;
    await SLNotizen.loeschen(gid, fall.id);
    aktiverFallId = null;
  });

  fallPaketVerdrahten();
  fallVorlesenVerdrahten(behaelter, fall);
  fallStraengeVerdrahten(behaelter, fall);
  autoHoch(behaelter);
}

/* Textfelder im Fall zeigen immer ihren ganzen Inhalt: keine
   Scrollbalken in kleinen Kästchen, das Feld wächst mit. Per Skript,
   weil Safari „field-sizing: content“ nicht überall kann. Die Höhe
   wird beim Zeichnen und bei jeder Eingabe neu gesetzt, und wenn
   sich die Breite ändert (iPad drehen), weil dann die Zeilen anders
   umbrechen. */
const autoHochFelder = new Set();
function hoeheAnpassen(el) {
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + 2) + 'px';
}
function autoHoch(behaelter) {
  autoHochFelder.clear();
  behaelter.querySelectorAll('textarea.auto-hoch').forEach(el => {
    autoHochFelder.add(el);
    hoeheAnpassen(el);
    el.addEventListener('input', () => hoeheAnpassen(el));
  });
}
window.addEventListener('resize', () => autoHochFelder.forEach(el => el.isConnected && hoeheAnpassen(el)));

/* ------------------------------------------------------------
   STRÄNGE DES FALLS: Abschnitte mit Punkten zum Abhaken

   Ein Fall trägt `abschnitte: [{ id, titel, hinweis, punkte: [{ id,
   text, info, siehe: [Titel], erledigt }] }]`. Gedacht für den
   Spieltisch: Die Gruppe macht viel anderes, die SL hakt ab, was
   schon vorkam (Hinweis gefunden, Fährte gelegt, Angebot gemacht),
   und sieht auf einen Blick, welche Stränge noch offen sind.
   Haken schreiben sofort (ein Tipp am Tisch, kein Speichern-Knopf).
   Texte ändert man im Modus „Bearbeiten“ pro Abschnitt, damit am
   Tisch nichts aus Versehen gelöscht wird.
   „siehe“ nennt Titel aus Welt (privat): ein Tipp springt hin.
   ------------------------------------------------------------ */

// Welcher Abschnitt gerade bearbeitet wird (Index) und ob erledigte
// Punkte ausgeblendet sind. Lebt nur im Modul, wie weltFilter.
let fallBearbeitet = null;
let fallErledigteAus = false;
// Gesprungen aus dem Fall nach Welt (privat): Knopf „Zurück zum Fall“
let weltVomFall = false;
let fallScroll = 0;   // Stelle im Fall, an die „Zurück“ springt

const neueId = () => Math.random().toString(36).slice(2, 9);

function fallStraengeHtml(fall) {
  const abschnitte = Array.isArray(fall.abschnitte) ? fall.abschnitte : [];
  const alle = abschnitte.flatMap(a => a.punkte || []);
  const fertig = alle.filter(p => p.erledigt).length;
  const weltTitel = new Set(notizen.filter(n => n.typ === 'welt').map(n => (n.titel || '').trim().toLowerCase()));

  const punktHtml = (a, ai, p, pi) => {
    if (fallBearbeitet === ai) return `
      <li class="fall-punkt fall-punkt-bearbeiten">
        <div class="fall-punkt-felder">
          <input type="text" data-pt-text="${pi}" value="${sicher(p.text || '')}" aria-label="Punkt">
          <textarea data-pt-info="${pi}" rows="2" class="auto-hoch" aria-label="Erklärung" placeholder="Erklärung, Probe, Ort (freiwillig)">${sicher(p.info || '')}</textarea>
        </div>
        <button type="button" class="loeschen" data-pt-weg="${pi}" aria-label="Punkt löschen">×</button>
      </li>`;
    if (fallErledigteAus && p.erledigt) return '';
    const siehe = (p.siehe || []).map(t => weltTitel.has(String(t).trim().toLowerCase())
      ? `<button type="button" class="fall-siehe" data-fall-siehe="${sicher(t)}">${sicher(t)}</button>`
      : `<span class="fall-siehe fall-siehe-fehlt" title="Nicht in Welt (privat)">${sicher(t)}</span>`).join('');
    return `
      <li class="fall-punkt ${p.erledigt ? 'erledigt' : ''}">
        <button type="button" class="fall-haken" data-haken="${ai}:${pi}" aria-pressed="${p.erledigt ? 'true' : 'false'}"
          aria-label="${p.erledigt ? 'Haken entfernen' : 'Abhaken'}">${p.erledigt ? '✓' : ''}</button>
        <div class="fall-punkt-text">
          <span class="fall-punkt-titel">${sicher(p.text || '')}</span>
          ${p.info ? `<span class="fall-punkt-info">${sicher(p.info)}</span>` : ''}
          ${siehe ? `<span class="fall-siehe-reihe">${siehe}</span>` : ''}
        </div>
      </li>`;
  };

  const abschnittHtml = (a, ai) => {
    const punkte = a.punkte || [];
    const n = punkte.filter(p => p.erledigt).length;
    const bearbeiten = fallBearbeitet === ai;
    return `
      <section class="karte fall-strang ${n && n === punkte.length ? 'strang-fertig' : ''}" data-strang="${ai}">
        <header class="fall-strang-kopf">
          ${bearbeiten
            ? `<input type="text" class="fall-strang-titel-feld" data-ab-titel value="${sicher(a.titel || '')}" aria-label="Titel des Abschnitts">`
            : `<h3>${sicher(a.titel || 'Ohne Titel')}</h3>`}
          <span class="fall-zaehler">${n}/${punkte.length}</span>
          <button type="button" class="knopf-klein" data-ab-bearbeiten="${ai}">${bearbeiten ? 'Fertig' : 'Bearbeiten'}</button>
        </header>
        <div class="fall-balken"><i style="width:${punkte.length ? Math.round(n / punkte.length * 100) : 0}%"></i></div>
        ${bearbeiten
          ? `<textarea class="fall-strang-hinweis-feld auto-hoch" data-ab-hinweis rows="2" placeholder="Hinweis zum Abschnitt (freiwillig)">${sicher(a.hinweis || '')}</textarea>`
          : a.hinweis ? `<p class="fall-strang-hinweis">${sicher(a.hinweis)}</p>` : ''}
        <ul class="fall-punkte">${punkte.map((p, pi) => punktHtml(a, ai, p, pi)).join('')}</ul>
        <div class="zeile-eingabe fall-ergaenzen">
          <input type="text" data-punkt-neu="${ai}" placeholder="Ergänzen …" aria-label="Neuer Punkt in ${sicher(a.titel || '')}">
          <button type="button" class="knopf" data-punkt-dazu="${ai}">+</button>
        </div>
        ${bearbeiten ? `<button type="button" class="knopf knopf-gefahr fall-strang-weg" data-ab-weg="${ai}">Abschnitt löschen</button>` : ''}
      </section>`;
  };

  return `
    <div class="fall-straenge-kopf karte">
      <div class="karte-kopf"><h2>Stränge</h2>
        <span class="hinweis">Abhaken, was am Tisch schon vorkam. Ergänzen, was neu dazukommt. Ein Tipp auf einen Namen springt in Welt (privat).</span></div>
      ${alle.length ? `<div class="fall-gesamt"><div class="fall-balken"><i style="width:${Math.round(fertig / alle.length * 100)}%"></i></div>
        <span>${fertig} von ${alle.length} abgehakt</span></div>` : ''}
      <div class="fall-straenge-knoepfe">
        <button type="button" class="knopf-klein" id="fall-erledigte" aria-pressed="${fallErledigteAus}">${fallErledigteAus ? 'Erledigte zeigen' : 'Erledigte ausblenden'}</button>
        ${fertig ? '<button type="button" class="knopf-klein" id="fall-haken-zurueck">Alle Haken entfernen</button>' : ''}
      </div>
      <div class="zeile-eingabe">
        <input type="text" id="fall-abschnitt-neu" placeholder="Neuer Abschnitt, z. B. „Nebenfaden: der Kesselkobold“">
        <button type="button" class="knopf" id="btn-abschnitt-neu">Anlegen</button>
      </div>
    </div>
    ${abschnitte.length ? `<div class="fall-straenge">${abschnitte.map(abschnittHtml).join('')}</div>` : ''}`;
}

function fallStraengeVerdrahten(behaelter, fall) {
  const liste = () => structuredClone(Array.isArray(fall.abschnitte) ? fall.abschnitte : []);
  const schreiben = (abschnitte) => SLNotizen.aendern(gid, fall.id, { abschnitte });

  // Achtung: data-haken landet als dataset.haken („2:5“)
  behaelter.querySelectorAll('[data-haken]').forEach(k => k.addEventListener('click', async () => {
    const [ai, pi] = k.dataset.haken.split(':').map(Number);
    const ab = liste();
    const p = ab[ai]?.punkte?.[pi];
    if (!p) return;
    p.erledigt = !p.erledigt;
    await schreiben(ab);
  }));

  behaelter.querySelectorAll('[data-fall-siehe]').forEach(k => k.addEventListener('click', () => weltEintragZeigen(k.dataset.fallSiehe)));

  const dazu = async (ai) => {
    const feld = behaelter.querySelector(`[data-punkt-neu="${ai}"]`);
    const text = feld?.value.trim();
    if (!text) return;
    const ab = liste();
    ab[ai].punkte = [...(ab[ai].punkte || []), { id: neueId(), text, erledigt: false }];
    feld.value = '';
    await schreiben(ab);
  };
  behaelter.querySelectorAll('[data-punkt-dazu]').forEach(k => k.addEventListener('click', () => dazu(+k.dataset.punktDazu)));
  behaelter.querySelectorAll('[data-punkt-neu]').forEach(f => f.addEventListener('keydown', e => { if (e.key === 'Enter') dazu(+f.dataset.punktNeu); }));

  // Bearbeiten: Eingaben erst bei „Fertig“ übernehmen, in einem Rutsch
  behaelter.querySelectorAll('[data-ab-bearbeiten]').forEach(k => k.addEventListener('click', async () => {
    const ai = +k.dataset.abBearbeiten;
    if (fallBearbeitet !== ai) { fallBearbeitet = ai; zeichnen(); return; }
    const sek = behaelter.querySelector(`[data-strang="${ai}"]`);
    const ab = liste();
    const a = ab[ai];
    a.titel = sek.querySelector('[data-ab-titel]').value.trim() || a.titel;
    a.hinweis = sek.querySelector('[data-ab-hinweis]').value.trim();
    (a.punkte || []).forEach((p, pi) => {
      const t = sek.querySelector(`[data-pt-text="${pi}"]`);
      const i = sek.querySelector(`[data-pt-info="${pi}"]`);
      if (t) p.text = t.value.trim() || p.text;
      if (i) p.info = i.value.trim();
    });
    fallBearbeitet = null;
    await schreiben(ab);
    zeichnen();
  }));

  behaelter.querySelectorAll('[data-pt-weg]').forEach(k => k.addEventListener('click', async () => {
    const sek = k.closest('[data-strang]');
    const ai = +sek.dataset.strang;
    const ab = liste();
    const p = ab[ai].punkte[+k.dataset.ptWeg];
    if (!confirm(`„${p.text}“ löschen?`)) return;
    ab[ai].punkte.splice(+k.dataset.ptWeg, 1);
    await schreiben(ab);
  }));

  behaelter.querySelectorAll('[data-ab-weg]').forEach(k => k.addEventListener('click', async () => {
    const ai = +k.dataset.abWeg;
    const ab = liste();
    if (!confirm(`Den Abschnitt „${ab[ai].titel}“ mit allen Punkten löschen?`)) return;
    ab.splice(ai, 1);
    fallBearbeitet = null;
    await schreiben(ab);
  }));

  const neuerAbschnitt = async () => {
    const titel = $('fall-abschnitt-neu').value.trim();
    if (!titel) return;
    await schreiben([...liste(), { id: neueId(), titel, hinweis: '', punkte: [] }]);
  };
  $('btn-abschnitt-neu').addEventListener('click', neuerAbschnitt);
  $('fall-abschnitt-neu').addEventListener('keydown', e => { if (e.key === 'Enter') neuerAbschnitt(); });

  $('fall-erledigte').addEventListener('click', () => { fallErledigteAus = !fallErledigteAus; zeichnen(); });
  $('fall-haken-zurueck')?.addEventListener('click', async () => {
    if (!confirm('Alle Haken in diesem Fall entfernen? Gut für eine neue Runde mit demselben Fall.')) return;
    const ab = liste();
    ab.forEach(a => (a.punkte || []).forEach(p => { p.erledigt = false; }));
    await schreiben(ab);
  });
}

/** Person oder Kreatur aus Welt (privat) als NSC auf den Spieltisch.
    Exportiert, weil auch „Nachschlagen“ (nachschlagen.js) den Knopf hat. */
export async function inDieSzene(id) {
  const e = notizen.find(x => x.id === id);
  if (!e) return;
  const nr = notizen.filter(n => n.typ === 'nsc').reduce((m, n) => Math.max(m, n.nr || 0), 0) + 1;
  const zeilenText = (e.text || '').split('\n');
  // Bei Kreaturen gehört die Besonderheit mit auf den Spieltisch,
  // die braucht man mitten im Kampf
  const besonderheit = e.art === 'kreatur' ? zeilenText.find(z => z.startsWith('Besonderheit:')) : '';
  const notiz = [e.kurz || zeilenText[0].slice(0, 160), besonderheit].filter(Boolean).join(' ');
  // Kreaturen mit Gegnerstufe kommen mit Werten; lp/lpMax null heißt
  // für den Spieltisch: LP aus der Gegnertabelle nehmen.
  const stufe = SZENE_STUFEN.includes(e.stufe) ? e.stufe : 'person';
  await SLNotizen.anlegen(gid, { typ: 'nsc', stufe, name: e.titel || 'Unbekannt', notiz, lp: null, lpMax: null, aus: false, nr });
  status(`${e.titel} steht jetzt auf dem Spieltisch bei NSC und Gegner`);
}

/** Öffnet einen Eintrag in Welt (privat) zum Bearbeiten. Von
    „Nachschlagen“ benutzt; die Zone wechselt app.js (Ereignis). */
export function weltEintragOeffnen(id) {
  const e = notizen.find(n => n.id === id);
  if (!e) return;
  aktiverTab = 'welt';
  $$('#sl-tabs .untertab').forEach(k => k.classList.toggle('aktiv', k.dataset.sl === 'welt'));
  weltAnsicht = 'eintraege'; weltFilter = ''; weltTag = ''; weltZiel = e.id; weltVomFall = false;
  document.dispatchEvent(new CustomEvent('zone-zeigen', { detail: 'zone-sl' }));
  zeichnen();
}

/* Sprung vom Fall zu einem Eintrag in Welt (privat), über den Titel */
function weltEintragZeigen(titel) {
  const t = String(titel || '').trim().toLowerCase();
  const e = notizen.find(n => n.typ === 'welt' && (n.titel || '').trim().toLowerCase() === t);
  if (!e) { status(`„${titel}“ steht nicht in Welt (privat)`); return; }
  fallScroll = window.scrollY;
  aktiverTab = 'welt';
  $$('#sl-tabs .untertab').forEach(k => k.classList.toggle('aktiv', k.dataset.sl === 'welt'));
  weltAnsicht = 'eintraege'; weltFilter = ''; weltZiel = e.id; weltVomFall = true;
  zeichnen();
}

/* Ein Fall-Paket ist eine .json-Datei `{ ziel: 'fall', fall: { titel,
   passiert, wer, wollte, schief, naechstes, erkenntnis1..3,
   uhrFelder, abschnitte } }`. Wie die Welt-Pakete liegt es NICHT im
   öffentlichen Repo (Spoiler). Gibt es schon einen Fall mit gleichem
   Titel, wird er nach Rückfrage aktualisiert: Haken bleiben bei
   Punkten mit gleicher ID erhalten, selbst ergänzte Punkte (ohne
   Gegenstück im Paket) bleiben am Ende ihres Abschnitts stehen,
   Festlegungen, Theorien und Uhr werden nicht angefasst. */
function fallPaketHtml() {
  return `
    <details class="fall-paket">
      <summary><b>Fall aus Datei einspielen</b> <span class="leise">(vorbereiteter Fall als .json)</span></summary>
      <label class="feld"><span>Datei wählen</span>
        <input type="file" id="fall-paket-datei" accept=".json,application/json"></label>
      <button type="button" class="knopf" id="btn-fall-paket">Einspielen</button>
    </details>`;
}

function fallPaketVerdrahten() {
  $('btn-fall-paket')?.addEventListener('click', async () => {
    const datei = $('fall-paket-datei').files?.[0];
    if (!datei) { status('Erst eine Datei wählen'); return; }
    let paket;
    try { paket = JSON.parse(await datei.text()); } catch { status('Das ist kein gültiges Paket (JSON-Fehler)'); return; }
    if (paket?.ziel !== 'fall' || !paket.fall?.titel) { status('Das ist kein Fall-Paket (ziel: "fall" fehlt)'); return; }
    await fallPaketEinspielen(paket.fall);
  });
}

/* ------------------------------------------------------------
   Zum Vorlesen: Einstiegstexte des Falls (Stadt, Fest …)
   ------------------------------------------------------------
   Steht ganz oben im Fall, weil die SL ihn zu Beginn des Abends
   braucht. vorlesen: [{ titel, text }] im Falldokument (Sammlung
   sl, also nur SL). Lange Texte bleiben vollständig sichtbar,
   keine Kästen mit Scrollbalken. Bearbeiten wie bei den Strängen:
   erst „Fertig“ schreibt. */
let vorlesenBearbeiten = false;

function fallVorlesenHtml(fall) {
  const liste = Array.isArray(fall.vorlesen) ? fall.vorlesen : [];
  if (!liste.length && !vorlesenBearbeiten) {
    return `<div class="karte"><div class="karte-kopf"><h2>Zum Vorlesen</h2>
      <button type="button" class="knopf-klein" id="btn-vorlesen-bearbeiten">Text anlegen</button></div>
      <p class="leise">Noch kein Einstiegstext. Kommt auch über „Fall aus Datei einspielen“.</p></div>`;
  }
  if (vorlesenBearbeiten) {
    const zeilen = liste.length ? liste : [{ titel: '', text: '' }];
    return `<div class="karte"><div class="karte-kopf"><h2>Zum Vorlesen</h2>
      <button type="button" class="knopf-klein" id="btn-vorlesen-fertig">Fertig</button></div>
      <div class="fall-vorlesen">
        ${zeilen.map((v, i) => `<div class="fall-vorlesen-block">
          <label class="feld"><span>Überschrift</span><input type="text" data-vl-titel="${i}" value="${sicher(v.titel)}"></label>
          <label class="feld"><span>Text</span><textarea data-vl-text="${i}" rows="4" class="auto-hoch">${sicher(v.text)}</textarea></label>
          <button type="button" class="knopf-klein" data-vl-weg="${i}">Diesen Text löschen</button>
        </div>`).join('')}
        <button type="button" class="knopf-klein" id="btn-vorlesen-dazu">+ Weiterer Text</button>
      </div></div>`;
  }
  return `<div class="karte"><div class="karte-kopf"><h2>Zum Vorlesen</h2>
    <button type="button" class="knopf-klein" id="btn-vorlesen-bearbeiten">Bearbeiten</button></div>
    <div class="fall-vorlesen">
      ${liste.map(v => `<div class="fall-vorlesen-block">
        ${v.titel ? `<h3>${sicher(v.titel)}</h3>` : ''}
        <p class="fall-vorlesen-text">${sicher(v.text)}</p>
      </div>`).join('')}
    </div></div>`;
}

function fallVorlesenVerdrahten(behaelter, fall) {
  // Achtung: data-vl-text landet als dataset.vlText
  const lesen = () => [...behaelter.querySelectorAll('[data-vl-text]')].map(el => ({
    titel: behaelter.querySelector(`[data-vl-titel="${el.dataset.vlText}"]`).value.trim(),
    text: el.value.trim()
  }));
  behaelter.querySelector('#btn-vorlesen-bearbeiten')?.addEventListener('click', () => { vorlesenBearbeiten = true; zeichnen(); });
  behaelter.querySelector('#btn-vorlesen-fertig')?.addEventListener('click', async () => {
    vorlesenBearbeiten = false;
    await SLNotizen.aendern(gid, fall.id, { vorlesen: lesen().filter(v => v.titel || v.text) });
    zeichnen();
  });
  behaelter.querySelector('#btn-vorlesen-dazu')?.addEventListener('click', async () => {
    await SLNotizen.aendern(gid, fall.id, { vorlesen: [...lesen(), { titel: '', text: '' }] });
  });
  behaelter.querySelectorAll('[data-vl-weg]').forEach(k => k.addEventListener('click', async () => {
    if (!confirm('Diesen Vorlesetext löschen?')) return;
    const liste = lesen(); liste.splice(+k.dataset.vlWeg, 1);
    await SLNotizen.aendern(gid, fall.id, { vorlesen: liste });
  }));
}

async function fallPaketEinspielen(f) {
  const text = (k) => String(f[k] || '');
  const neuAbschnitte = (Array.isArray(f.abschnitte) ? f.abschnitte : []).map(a => ({
    id: String(a.id || neueId()), titel: String(a.titel || ''), hinweis: String(a.hinweis || ''),
    punkte: (Array.isArray(a.punkte) ? a.punkte : []).map(p => ({
      id: String(p.id || neueId()), text: String(p.text || ''), info: String(p.info || ''),
      siehe: Array.isArray(p.siehe) ? p.siehe.map(String) : [], erledigt: false }))
  }));
  const daten = {
    titel: text('titel'), passiert: text('passiert'), wer: text('wer'), wollte: text('wollte'),
    schief: text('schief'), naechstes: text('naechstes'),
    erkenntnis1: text('erkenntnis1'), erkenntnis2: text('erkenntnis2'), erkenntnis3: text('erkenntnis3'),
    uhrFelder: Array.isArray(f.uhrFelder) ? f.uhrFelder.map(String) : [],
    vorlesen: (Array.isArray(f.vorlesen) ? f.vorlesen : []).map(v => ({ titel: String(v.titel || ''), text: String(v.text || '') }))
  };
  // Umbenannter Fall: alterTitel: [Text] findet die bisherige Fassung,
  // damit Haken, Festlegungen und Uhr erhalten bleiben (z. B. nachdem
  // eine Figur am Tisch einen neuen Namen bekommen hat).
  const gleich = (n, titel) => (n.titel || '').trim().toLowerCase() === String(titel).trim().toLowerCase();
  const alteTitel = Array.isArray(f.alterTitel) ? f.alterTitel : [];
  const alt = notizen.find(n => n.typ === 'fall' && gleich(n, daten.titel))
    || notizen.find(n => n.typ === 'fall' && alteTitel.some(at => gleich(n, at)));
  if (!alt) {
    aktiverFallId = await SLNotizen.anlegen(gid, { typ: 'fall', ...daten, abschnitte: neuAbschnitte, uhr: 0, festlegungen: [], theorien: [] });
    status(`Fall „${daten.titel}“ angelegt`);
    return;
  }
  if (!confirm(`Den Fall „${alt.titel}“ gibt es schon${alt.titel !== daten.titel ? ` (er heißt danach „${daten.titel}“)` : ''}. Mit der Datei aktualisieren? Haken, Festlegungen, Theorien und Uhr bleiben, selbst ergänzte Punkte auch. Die Texte oben werden überschrieben.`)) return;
  const altAb = Array.isArray(alt.abschnitte) ? alt.abschnitte : [];
  const zusammen = neuAbschnitte.map(a => {
    const altA = altAb.find(x => x.id === a.id);
    if (!altA) return a;
    const altP = altA.punkte || [];
    const punkte = a.punkte.map(p => ({ ...p, erledigt: !!altP.find(x => x.id === p.id)?.erledigt }));
    const eigene = altP.filter(x => !a.punkte.some(p => p.id === x.id));
    return { ...a, punkte: [...punkte, ...eigene] };
  });
  // Selbst angelegte Abschnitte ohne Gegenstück im Paket bleiben hinten stehen
  const eigeneAb = altAb.filter(x => !neuAbschnitte.some(a => a.id === x.id));
  await SLNotizen.aendern(gid, alt.id, { ...daten, abschnitte: [...zusammen, ...eigeneAb] });
  aktiverFallId = alt.id;
  status(`Fall „${daten.titel}“ aktualisiert`);
}

async function fallAnlegen() {
  const id = await SLNotizen.anlegen(gid, {
    typ: 'fall', titel: 'Neuer Fall',
    passiert: '', wer: '', wollte: '', schief: '', naechstes: '',
    erkenntnis1: '', erkenntnis2: '', erkenntnis3: '',
    uhr: 0, festlegungen: [], theorien: []
  });
  aktiverFallId = id;
}

/* ============================================================
   3  WELT
   ============================================================ */

/* Werte der Gegnerstufen aus der Tabelle „Gegner“ in regeln.js
   (wie in spieltisch.js), damit Kreaturen ihre Werte auf einen
   Blick zeigen. Nicht doppelt pflegen: Ändert sich die Tabelle,
   ändern sich die Karten mit. */
const GEGNER_WERTE = (() => {
  const werte = {};
  (REGELN.find(r => r.titel === 'Gegner')?.tabelle?.zeilen || []).forEach(([name, vt, angriff, schaden, lp]) => {
    werte[name.toLowerCase()] = { name, vt, angriff, schaden, lp };
  });
  return werte;
})();

/* Welche Felder eines Eintrags wie aussehen. Die Pakete schreiben
   ihre Texte als Zeilen „Feld: Inhalt“; daraus wird eine Tabelle.
   „geheim“ = nur SL-Wissen (rot), „kampf“ = brauchst du im Kampf
   (Messing), „gut“ = friedliche Lösung (grün), „vorlesen“ = darf
   so an den Tisch. */
/* FELD_STIL steht in daten/verweise.js, weil auch die Suche (suche.js)
   die Felder so einfärbt wie Welt (privat). */

/* Symbol je Art (Pfade aus daten/regeln-render.js), für den Kopf
   der Karte. Hilft beim Überfliegen: Schädel-Gefühl für Kreaturen,
   Karte für Orte, Schlüssel für Geheimnisse. */
const ART_SYMBOL = { ort: 'karte', person: 'person', fraktion: 'gruppe', kreatur: 'auge', geheimnis: 'schluessel', notiz: 'feder' };

/** „40, ist zweimal pro Runde dran“ → „ist zweimal pro Runde dran“,
    „fällt beim ersten Treffer“ bleibt, „15“ → leer */
function lpVermerk(lp) {
  return String(lp).replace(/^\d+,?\s*/, '');
}

/** Kleine Marken „Stratus“, „Cumulus“ unter dem Titel (nur mit Set-Ebenen) */
function ebenenMarken(e) {
  const ebenen = ebenenFuer(sitzung.gruppe);
  if (!ebenen) return '';
  const alle = [...ebenen, UEBERALL];
  const welche = ebenenVon(e, ebenen).map(k => alle.find(b => b.schluessel === k)).filter(Boolean);
  return welche.length ? `<p class="welt-ebenen">${welche.map(b => `<span class="ebene-marke ebene-${b.schluessel}">${sicher(b.name)}</span>`).join('')}</p>` : '';
}

function weltKarteHtml(e) {
  const stufe = SZENE_STUFEN.includes(e.stufe) ? GEGNER_WERTE[e.stufe] : null;
  const art = WELT_ARTEN[e.art] ? e.art : 'notiz';
  // Untertitel wie in einem Monsterbuch: „Kreatur, Stark“
  // „Nimbus · Nebelhund“: Vorsilbe in den Untertitel, Name groß
  const teile = String(e.titel || '').split(/\s+[·–]\s+/);
  const name = teile.length > 1 ? teile.slice(1).join(' · ') : (e.titel || 'Ohne Titel');
  const vorsilbe = teile.length > 1 ? teile[0] : '';
  const unter = [vorsilbe, WELT_ARTEN[art], stufe?.name].filter(Boolean).join(', ');
  return `
    <article class="eintrag welt-karte buch-blatt art-${art}" data-id="${e.id}">
      <header class="blatt-kopf">
        <span class="blatt-symbol">${symbol(ART_SYMBOL[art] || 'feder')}</span>
        <div class="blatt-titel">
          <h4>${sicher(name)}</h4>
          <p class="blatt-unter">${sicher(unter)}${e.freigegeben ? ' <span class="blatt-frei">· freigegeben</span>' : ''}</p>
        </div>
      </header>
      ${ebenenMarken(e)}
      ${tagsVon(e).length ? `<p class="welt-tags-karte">${tagsVon(e).map(tg => `<span class="welt-tag-marke">${sicher(tg)}</span>`).join('')}</p>` : ''}
      ${e.kurz ? `<p class="blatt-kurz">${sicher(e.kurz)}</p>` : ''}
      <div class="buch-trenner" aria-hidden="true"></div>
      ${stufe ? `
      <div class="blatt-werte stufe-${sicher(e.stufe)}" aria-label="Kampfwerte">
        <div><small>VT</small><b>${sicher(stufe.vt)}</b></div>
        <div><small>Angriff</small><b>${sicher(stufe.angriff)}</b></div>
        <div><small>Schaden</small><b>${sicher(stufe.schaden)}</b></div>
        <div><small>LP</small><b>${Number.isNaN(parseInt(stufe.lp, 10)) ? 1 : parseInt(stufe.lp, 10)}</b></div>
      </div>
      ${lpVermerk(stufe.lp) ? `<p class="blatt-vermerk">${sicher(lpVermerk(stufe.lp))}</p>` : ''}
      <div class="buch-trenner" aria-hidden="true"></div>` : ''}
      ${feldTextHtml(e.text, name => FELD_STIL[name] || '')}
      <div class="eintrag-fuss blatt-fuss">
        <button type="button" class="knopf-klein" data-welt-aendern="${e.id}">Ändern</button>
        ${e.art === 'person' || e.art === 'kreatur' ? `<button type="button" class="knopf-klein knopf-szene" data-welt-szene="${e.id}">In die Szene</button>` : ''}
        <button type="button" class="knopf-klein" data-weltbuch="${e.id}">Ins Weltbuch</button>
        <button type="button" class="knopf-klein" data-freigeben="${e.id}">Freigeben</button>
        <button type="button" class="knopf-klein" data-welt-verteilen="${e.id}">An einzelne geben</button>
        <button type="button" class="knopf-klein knopf-gefahr blatt-weg" data-welt-weg="${e.id}" aria-label="Löschen">Löschen</button>
      </div>
      ${weltVerteilen === e.id ? verteilenHtml(e) : ''}
    </article>`;
}

/* „An einzelne geben“: legt Wissen nach Herkunft an (eigene Sammlung
   wissen, lesen nur SL und die Empfänger). Für alles, was nur eine
   oder zwei Figuren erlebt haben. Vorbelegt mit dem Spielertext. */
function verteilenHtml(e) {
  const leute = weltEmpfaenger();
  const schon = Array.isArray(e.verteiltAn) ? e.verteiltAn : [];
  return `
    <div class="welt-verteilen">
      <p class="leise">Nur die Angehakten sehen das, im Weltbuch unter „Nur für dich“.${schon.length ? ` Schon gegeben an: ${schon.map(u => sicher(leute.find(l => l.uid === u)?.figur || leute.find(l => l.uid === u)?.person || '?')).join(', ')}.` : ''}</p>
      <div class="welt-verteilen-leute">
        ${leute.map(l => `<label class="ebene-haken"><input type="checkbox" value="${l.uid}"> ${sicher(l.figur || l.person)}${l.figur ? ` <span class="leise">(${sicher(l.person)})</span>` : ''}</label>`).join('') || '<span class="leise">Noch niemand in der Runde.</span>'}
      </div>
      <label class="feld"><span>Herkunft (woher die Figur das weiß)</span>
        <input type="text" class="v-herkunft" value="${sicher(tagsVon(e)[0] || 'Erlebt')}"></label>
      <label class="feld"><span>Titel</span><input type="text" class="v-titel" value="${sicher(e.titel || '')}"></label>
      <label class="feld"><span>Text (Geheimes vorher löschen)</span>
        <textarea class="v-text auto-hoch" rows="4">${sicher(spielerText(e))}</textarea></label>
      <div class="eintrag-fuss">
        <button type="button" class="knopf knopf-haupt" data-v-geben="${e.id}">Geben</button>
        <button type="button" class="knopf" data-v-ab>Abbrechen</button>
      </div>
    </div>`;
}

// Gegnerstufen, die „In die Szene“ an den Spieltisch weitergibt
// (Schlüssel wie STUFEN in spieltisch.js, aus der Tabelle „Gegner“)
const SZENE_STUFEN = ['schwach', 'normal', 'stark', 'monster'];

// Filter „Welt (privat)“ nach Art (leer = alle). Lebt nur im Modul.
let weltFilter = '';
// Filter nach Tag (z. B. „Session 1“), leer = alle. Tags stehen als
// tags: [Text] am Welteintrag, kommen aus Paketen oder „Ändern“.
let weltTag = '';
// Welcher Eintrag gerade sein Feld „An einzelne geben“ offen hat
let weltVerteilen = null;

/** Tags eines Eintrags, aufgeräumt */
function tagsVon(e) {
  return (Array.isArray(e.tags) ? e.tags : []).map(x => String(x).trim()).filter(Boolean);
}

/* Was die Spielenden bekommen sollen: Zeilen „Spielertext: …“, sonst
   der ganze Text. So kommt beim Weitergeben nichts Geheimes mit, wenn
   der Eintrag sauber zwischen Spielertext und SL-Feldern trennt. Die
   SL kann vor dem Abschicken trotzdem noch kürzen. */
function spielerText(e) {
  const zeilen = String(e.text || '').split('\n').filter(z => /^Spielertext:/.test(z))
    .map(z => z.replace(/^Spielertext:\s*/, ''));
  return zeilen.length ? zeilen.join('\n\n') : String(e.text || '');
}

/* Wer Wissen bekommen kann: alle Spielenden der Runde, mit Figur und
   Person beschriftet (wie in geteilt.js). */
function weltEmpfaenger() {
  const mitglieder = sitzung.gruppe?.mitglieder || {};
  return Object.entries(mitglieder)
    .filter(([uid, m]) => m.rolle !== 'sl' && uid !== sitzung.gruppe?.slUid)
    .map(([uid, m]) => ({ uid, figur: charaktere.find(c => c.besitzer === uid)?.name || '', person: m.name || 'Unbekannt' }))
    .sort((a, b) => (a.figur || a.person).localeCompare(b.figur || b.person, 'de'));
}
// Ansicht in Welt (privat): 'eintraege' | 'plan' | 'reittiere'
let weltAnsicht = 'eintraege';
// Nach einem Sprung aus dem Plan: diesen Eintrag ansteuern
let weltZiel = null;

function zeichneWelt(behaelter) {
  const alleWelt = notizen.filter(n => n.typ === 'welt');
  // Nach Art, innerhalb der Art in der Reihenfolge eines Pakets
  // (reihe), sonst nach Titel
  const eintraege = alleWelt
    .filter(n => !weltFilter || n.art === weltFilter)
    .filter(n => !weltTag || tagsVon(n).includes(weltTag))
    .sort((a, b) => (a.art || '').localeCompare(b.art || '')
      || (a.reihe ?? 999) - (b.reihe ?? 999)
      || (a.titel || '').localeCompare(b.titel || ''));
  const anzahl = (art) => alleWelt.filter(n => n.art === art).length;
  const alleTags = [...new Set(alleWelt.flatMap(tagsVon))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
  if (weltTag && !alleTags.includes(weltTag)) weltTag = '';
  // Stadtplan gibt es nur, wenn das Set Ebenen kennt (Cirrusheim)
  const ebenen = ebenenFuer(sitzung.gruppe);
  const ansicht = ebenen ? weltAnsicht : 'eintraege';

  behaelter.innerHTML = `
    ${weltVomFall ? '<button type="button" class="knopf fall-zurueck" id="btn-zurueck-fall">← Zurück zum Fall</button>' : ''}
    <div class="karte">
      <div class="karte-kopf"><h2>Neuer Welteintrag</h2>
        <span class="hinweis">Was du hier notierst, sieht nur du. „Ins Weltbuch“ oder „An alle freigeben“ legt eine Kopie in „Gemeinsam“ an, die du vorher kürzen kannst. Dein Original mit den Geheimnissen bleibt hier.</span></div>
      <div class="zeile-eingabe">
        <select id="welt-art">
          ${Object.entries(WELT_ARTEN).map(([k, b]) => `<option value="${k}">${b}</option>`).join('')}
        </select>
        <input type="text" id="welt-titel" placeholder="Name">
      </div>
      <div class="feld"><span>Text</span>${verlinkbar('<textarea id="welt-text" rows="3" aria-label="Text"></textarea>')}</div>
      <button type="button" class="knopf knopf-haupt" id="btn-welt-neu">Anlegen</button>
    </div>

    <details class="karte welt-paket">
      <summary><b>Vorbereitete Einträge einspielen</b> <span class="leise">(Paket-Datei, z. B. die Figuren einer Kampagne)</span></summary>
      <p class="hinweis-schild">Ein Paket ist eine .json-Datei mit fertigen Einträgen. Sie liegt bewusst NICHT im öffentlichen Repo, weil sie Geheimnisse enthält. Alles landet nur hier bei dir und bleibt änderbar. Einträge mit gleichem Titel und gleicher Art werden übersprungen, zweimal einspielen schadet also nicht.</p>
      <label class="feld"><span>Datei wählen</span>
        <input type="file" id="welt-paket-datei" accept=".json,application/json"></label>
      <div class="feld"><span>Oder den Inhalt der Datei hier einfügen</span>
        <textarea id="welt-paket-text" rows="3" aria-label="Paket als Text"></textarea></div>
      <button type="button" class="knopf" id="btn-welt-paket">Einspielen</button>
    </details>

    ${alleWelt.length && ebenen ? `
    <div class="welt-ansicht" role="tablist" aria-label="Ansicht">
      <button type="button" class="${weltAnsicht === 'eintraege' ? 'aktiv' : ''}" data-welt-ansicht="eintraege">Einträge</button>
      <button type="button" class="${weltAnsicht === 'plan' ? 'aktiv' : ''}" data-welt-ansicht="plan">Stadtplan</button>
      <button type="button" class="${weltAnsicht === 'reittiere' ? 'aktiv' : ''}" data-welt-ansicht="reittiere">Reittiere</button>
    </div>` : ''}

    ${ansicht === 'plan' ? stadtplanHtml(alleWelt, ebenen)
    : ansicht === 'reittiere' ? reittiereHtml(alleWelt, ebenen, GEGNER_WERTE) : `
    ${alleWelt.length ? `
    <div class="untertabs welt-filter" role="tablist" aria-label="Nach Art filtern">
      <button type="button" class="untertab ${weltFilter ? '' : 'aktiv'}" data-welt-filter="">Alle (${alleWelt.length})</button>
      ${Object.entries(WELT_ARTEN).filter(([k]) => anzahl(k)).map(([k, b]) =>
        `<button type="button" class="untertab ${weltFilter === k ? 'aktiv' : ''}" data-welt-filter="${k}">${b} (${anzahl(k)})</button>`).join('')}
    </div>` : ''}
    ${alleTags.length ? `
    <div class="welt-tags" role="tablist" aria-label="Nach Tag filtern">
      <span class="leise">Tags:</span>
      <button type="button" class="welt-tag ${weltTag ? '' : 'aktiv'}" data-welt-tag="">alle</button>
      ${alleTags.map(tg => `<button type="button" class="welt-tag ${weltTag === tg ? 'aktiv' : ''}" data-welt-tag="${sicher(tg)}">${sicher(tg)} (${alleWelt.filter(n => tagsVon(n).includes(tg)).length})</button>`).join('')}
    </div>` : ''}

    ${eintraege.length ? `<div class="bogen-gitter welt-gitter">${eintraege.map(weltKarteHtml).join('')}</div>`
    : '<div class="karte"><p class="hinweis-schild">Noch nichts notiert. Drei Orte, drei Personen mit je einem Wunsch und einem Geheimnis — das trägt einen ganzen Abend.</p></div>'}`}
  `;

  $('btn-zurueck-fall')?.addEventListener('click', () => {
    weltVomFall = false;
    aktiverTab = 'fall';
    $$('#sl-tabs .untertab').forEach(k => k.classList.toggle('aktiv', k.dataset.sl === 'fall'));
    zeichnen();
    window.scrollTo(0, fallScroll);
  });

  // Achtung: data-welt-ansicht landet als dataset.weltAnsicht
  behaelter.querySelectorAll('[data-welt-ansicht]').forEach(k => k.addEventListener('click', () => {
    weltAnsicht = k.dataset.weltAnsicht;
    zeichnen();
  }));

  // Sprung aus Stadtplan oder Reittieren zum Eintrag: Ansicht
  // „Einträge“ ohne Filter, dann hinscrollen und kurz aufleuchten.
  // Achtung: data-welt-zeige landet als dataset.weltZeige
  behaelter.querySelectorAll('[data-welt-zeige]').forEach(k => k.addEventListener('click', () => {
    weltAnsicht = 'eintraege'; weltFilter = ''; weltZiel = k.dataset.weltZeige;
    zeichnen();
  }));
  if (weltZiel && ansicht === 'eintraege') {
    const ziel = behaelter.querySelector(`.welt-karte[data-id="${CSS.escape(weltZiel)}"]`);
    weltZiel = null;
    if (ziel) {
      ziel.scrollIntoView({ block: 'start', behavior: 'smooth' });
      ziel.classList.add('welt-blitz');
      setTimeout(() => ziel.classList.remove('welt-blitz'), 2200);
    }
  }

  $('btn-welt-neu').addEventListener('click', async () => {
    const titel = $('welt-titel').value.trim();
    const text  = $('welt-text').value.trim();
    if (!titel && !text) return;
    await SLNotizen.anlegen(gid, { typ: 'welt', art: $('welt-art').value, titel, text });
    $('welt-titel').value = ''; $('welt-text').value = '';
    status('angelegt');
  });

  // Achtung: data-welt-tag landet als dataset.weltTag
  behaelter.querySelectorAll('[data-welt-tag]').forEach(k => k.addEventListener('click', () => {
    weltTag = k.dataset.weltTag;
    zeichnen();
  }));
  behaelter.querySelectorAll('[data-welt-verteilen]').forEach(k => k.addEventListener('click', () => {
    weltVerteilen = weltVerteilen === k.dataset.weltVerteilen ? null : k.dataset.weltVerteilen;
    zeichnen();
  }));
  // Textfeld im offenen „An einzelne geben“ wächst mit, keine Scrollbalken
  autoHoch(behaelter);
  behaelter.querySelector('[data-v-ab]')?.addEventListener('click', () => { weltVerteilen = null; zeichnen(); });
  behaelter.querySelector('[data-v-geben]')?.addEventListener('click', async (ev) => {
    const e = notizen.find(x => x.id === ev.currentTarget.dataset.vGeben);
    const feld = ev.currentTarget.closest('.welt-verteilen');
    const empfaenger = [...feld.querySelectorAll('input[type=checkbox]:checked')].map(c => c.value);
    if (!e || !empfaenger.length) { status('erst jemanden anhaken'); return; }
    try {
      await Wissen.anlegen(gid, {
        herkunft: feld.querySelector('.v-herkunft').value.trim() || 'Erlebt',
        titel: feld.querySelector('.v-titel').value.trim() || e.titel || '',
        text: feld.querySelector('.v-text').value.trim(),
        empfaenger
      });
      await SLNotizen.aendern(gid, e.id, { verteiltAn: [...new Set([...(e.verteiltAn || []), ...empfaenger])] });
      weltVerteilen = null;
      status(`gegeben an ${empfaenger.length === 1 ? '1 Figur' : empfaenger.length + ' Figuren'}`);
    } catch (fehler) {
      console.error(fehler);
      alert('Das Wissen konnte nicht gespeichert werden.');
    }
  });

  // Achtung: data-welt-filter landet als dataset.weltFilter
  behaelter.querySelectorAll('[data-welt-filter]').forEach(k => k.addEventListener('click', () => {
    weltFilter = k.dataset.weltFilter;
    zeichnen();
  }));

  // Paket einspielen (Datei oder eingefügter Text)
  $('btn-welt-paket').addEventListener('click', async () => {
    const datei = $('welt-paket-datei').files?.[0];
    const roh = datei ? await datei.text() : $('welt-paket-text').value;
    if (!roh.trim()) { status('erst eine Datei wählen oder Text einfügen'); return; }
    await paketEinspielen(roh);
  });

  // Person aus der Vorbereitung auf den Spieltisch holen. Kopie als
  // NSC (Person ohne Kampfwerte) mit der Kurzbeschreibung als Notiz;
  // der Welteintrag mit allen Geheimnissen bleibt, wie er ist.
  // Achtung: data-welt-szene landet als dataset.weltSzene
  behaelter.querySelectorAll('[data-welt-szene]').forEach(k => k.addEventListener('click', () => inDieSzene(k.dataset.weltSzene)));

  // Achtung: data-welt-weg landet in JavaScript als dataset.weltWeg
  behaelter.querySelectorAll('[data-welt-weg]').forEach(k => k.addEventListener('click', async () => {
    if (!confirm('Eintrag löschen?')) return;
    await SLNotizen.loeschen(gid, k.dataset.weltWeg);
  }));

  behaelter.querySelectorAll('[data-freigeben]').forEach(k => k.addEventListener('click', async () => {
    const e = notizen.find(x => x.id === k.dataset.freigeben);
    if (!e) return;

    // Der Spielleiter darf den Text vor der Freigabe kürzen —
    // meistens soll nicht alles nach außen.
    const text = prompt('Was sollen die Spieler sehen? (Text bearbeiten)', spielerText(e));
    if (text === null) return;

    await Geteilt.anlegen(gid, {
      typ: e.art === 'person' ? 'nsc' : e.art === 'ort' ? 'ort' : 'indiz',
      titel: e.titel, text, bild: ''
    });
    await SLNotizen.aendern(gid, e.id, { freigegeben: true });
    status('freigegeben');
  }));

  // Ins Weltbuch: wie Freigeben eine gekürzte KOPIE, aber in den
  // Reiter „Weltbuch“, mit einem Bereich passend zur Art.
  // Achtung: data-weltbuch landet als dataset.weltbuch
  const BEREICH_ZU_ART = {
    ort: 'Länder und Orte', fraktion: 'Gruppen und Mächte',
    geheimnis: 'Geschichte und Legenden', person: 'Sonstiges', notiz: 'Überblick',
    kreatur: 'Wesen und Völker'
  };
  behaelter.querySelectorAll('[data-weltbuch]').forEach(k => k.addEventListener('click', async () => {
    const e = notizen.find(x => x.id === k.dataset.weltbuch);
    if (!e) return;
    const text = prompt('Was soll im Weltbuch stehen? (Text bearbeiten, Geheimes vorher löschen)', spielerText(e));
    if (text === null) return;
    await Geteilt.anlegen(gid, {
      typ: 'welt', bereich: BEREICH_ZU_ART[e.art] || 'Sonstiges',
      titel: e.titel, text, bild: ''
    });
    await SLNotizen.aendern(gid, e.id, { freigegeben: true });
    status('steht jetzt im Weltbuch (Gemeinsam → Weltbuch), Bereich dort änderbar');
  }));

  behaelter.querySelectorAll('[data-welt-aendern]').forEach(k => k.addEventListener('click', () => {
    const e = notizen.find(x => x.id === k.dataset.weltAendern);
    if (!e) return;
    const kasten = behaelter.querySelector(`.eintrag[data-id="${e.id}"]`);
    kasten.innerHTML = `
      <label class="feld"><span>Titel</span><input type="text" class="b-titel" value="${sicher(e.titel || '')}"></label>
      <div class="zeile-eingabe">
        <label class="feld"><span>Art</span><select class="b-art">
          ${Object.entries(WELT_ARTEN).map(([k, b]) => `<option value="${k}"${(e.art || 'notiz') === k ? ' selected' : ''}>${b}</option>`).join('')}
        </select></label>
        <label class="feld"><span>Gegnerstufe (nur Kreaturen)</span><select class="b-stufe">
          <option value="">keine</option>
          ${SZENE_STUFEN.map(k => `<option value="${k}"${e.stufe === k ? ' selected' : ''}>${sicher(GEGNER_WERTE[k]?.name || k)}</option>`).join('')}
        </select></label>
      </div>
      ${ebenenFuer(sitzung.gruppe) ? `<fieldset class="feld b-ebenen"><legend>Ebenen (für den Stadtplan)</legend>
        ${[...ebenenFuer(sitzung.gruppe), UEBERALL].map(b => `<label class="ebene-haken"><input type="checkbox" value="${b.schluessel}"${ebenenVon(e, ebenenFuer(sitzung.gruppe)).includes(b.schluessel) ? ' checked' : ''}> ${sicher(b.name)}</label>`).join('')}
      </fieldset>` : ''}
      <label class="feld"><span>Tags (mit Komma getrennt, z. B. Session 1)</span>
        <input type="text" class="b-tags" value="${sicher(tagsVon(e).join(', '))}"></label>
      <label class="feld"><span>Kurz (ein Satz oben auf der Karte und auf dem Spieltisch)</span>
        <input type="text" class="b-kurz" value="${sicher(e.kurz || '')}"></label>
      <div class="feld"><span>Text (Zeilen wie „Besonderheit: …“ werden auf der Karte zu einer Tabelle)</span>${verlinkbar(`<textarea class="b-text" rows="10" aria-label="Text">${sicher(e.text || '')}</textarea>`)}</div>
      <div style="display:flex;gap:8px">
        <button type="button" class="knopf knopf-haupt b-ok">Speichern</button>
        <button type="button" class="knopf b-ab">Abbrechen</button>
      </div>`;
    kasten.querySelector('.b-ok').addEventListener('click', async () => {
      await SLNotizen.aendern(gid, e.id, {
        titel: kasten.querySelector('.b-titel').value.trim(),
        text:  kasten.querySelector('.b-text').value.trim(),
        kurz:  kasten.querySelector('.b-kurz').value.trim(),
        art:   kasten.querySelector('.b-art').value,
        stufe: kasten.querySelector('.b-stufe').value || null,
        tags:  kasten.querySelector('.b-tags').value.split(',').map(x => x.trim()).filter(Boolean),
        ...(kasten.querySelector('.b-ebenen') ? { ebenen: [...kasten.querySelectorAll('.b-ebenen input:checked')].map(c => c.value) } : {})
      });
    });
    kasten.querySelector('.b-ab').addEventListener('click', zeichnen);
  }));
}

/**
 * Spielt ein Paket mit vorbereiteten Welteinträgen ein.
 * Format: { "paket": "Name", "eintraege": [ { "art": "person",
 * "titel": "…", "kurz": "ein Satz für den Spieltisch",
 * "text": "…", "stufe": "stark" }, … ] }. stufe nur bei
 * Kreaturen (schwach/normal/stark/monster), sonst weglassen. art muss in WELT_ARTEN stehen, sonst
 * wird es eine Notiz. Doppelte (gleiche Art und gleicher Titel)
 * werden übersprungen.
 *
 * Warum eine Datei und keine Daten im Repo: Kampagnenfiguren
 * tragen Geheimnisse (Täter, Pläne), und alles im Repo ist
 * öffentlich abrufbar. In "sl" lesen laut firestore.rules nur
 * die SL.
 */
/* Ein Paket mit ziel: 'weltbuch' ist Spielerwissen (Preise,
   Gesetze, Alltag). Es landet NICHT in Welt (privat), sondern
   direkt im Weltbuch in „Gemeinsam“, und das lesen alle. Darum
   vorher fragen: Ein falsch beschriftetes SL-Paket würde sonst
   Geheimnisse ausplaudern. Gleicher Titel im Weltbuch wird
   übersprungen. */
async function weltbuchPaketEinspielen(paket, liste) {
  if (!confirm(`„${paket.paket || 'Paket'}“ ist Spielerwissen: ${liste.length} Einträge landen in „Gemeinsam“ (Weltbuch oder Journal), und ALLE in der Runde können sie lesen. Einspielen?`)) return;
  // Einmal lesen, was schon im Weltbuch steht, dann Abo beenden
  const vorhanden = await new Promise(fertig => {
    let ab = null, erledigt = false;
    ab = Geteilt.abonnieren(gid, alle => {
      if (erledigt) return;
      erledigt = true;
      fertig(alle);
      setTimeout(() => ab && ab());
    });
  });
  // Ein Eintrag darf typ: 'journal' tragen (z. B. die Chronik eines
  // Abends): Der landet im Journal und in der Chronik „Alles“, nicht
  // im Weltbuch. Doppelte werden je Typ über den Titel erkannt.
  const titel = new Set(vorhanden.filter(x => x.typ === 'welt' || x.typ === 'journal').map(x => `${x.typ}|${(x.titel || '').trim().toLowerCase()}`));
  let neu = 0, doppelt = 0;
  for (const e of liste) {
    const t = String(e?.titel || '').trim();
    if (!t) continue;
    const typ = e.typ === 'journal' ? 'journal' : 'welt';
    if (titel.has(`${typ}|${t.toLowerCase()}`)) { doppelt++; continue; }
    titel.add(`${typ}|${t.toLowerCase()}`);
    await Geteilt.anlegen(gid, typ === 'journal'
      ? { typ, titel: t, text: String(e.text || ''), bild: '' }
      : { typ, bereich: String(e.bereich || 'Sonstiges'), titel: t, text: String(e.text || ''), bild: '' });
    neu++;
  }
  status([`${neu} Einträge in „Gemeinsam“`, doppelt && `${doppelt} standen schon drin`].filter(Boolean).join(', '));
}

async function paketEinspielen(roh) {
  let paket;
  try { paket = JSON.parse(roh); } catch { status('Das ist kein gültiges Paket (JSON-Fehler)'); return; }
  const liste = Array.isArray(paket) ? paket : paket?.eintraege;
  if (!Array.isArray(liste) || !liste.length) { status('Im Paket stehen keine Einträge'); return; }
  if (paket?.ziel === 'weltbuch') { await weltbuchPaketEinspielen(paket, liste); return; }
  // Vorhandene Einträge nach Titel. Wurde ein Paket schon einmal mit
  // einer älteren App-Fassung eingespielt, die eine Art noch nicht
  // kannte (z. B. „Kreatur“), stehen die Einträge als „Notiz“ da.
  // Erneutes Einspielen repariert dann Art, Stufe und Kurztext, den
  // Text selbst lässt es in Ruhe (könnte von der SL geändert sein).
  // Schlüssel Art + Titel: „Amt für Vermessung“ gibt es als Ort UND
  // als Fraktion. Ein Notiz-Eintrag mit gleichem Titel gilt als
  // falsch einsortierte Fassung und wird umgezogen.
  const vorhanden = new Map(notizen.filter(n => n.typ === 'welt')
    .map(n => [`${n.art || 'notiz'}|${(n.titel || '').trim().toLowerCase()}`, n]));

  /* Überarbeitete Fassung eines Pakets: Mit `ersetzen: true`
     überschreibt es Text und Kurztext gleichnamiger Einträge (sonst
     bleibt der Text unangetastet, er könnte von der SL geändert
     sein). `entfernen: [{ art, titel }]` löscht Einträge, die die
     Überarbeitung überflüssig macht. Beides nur nach Rückfrage, weil
     eigene Änderungen an diesen Einträgen verloren gehen. */
  const ersetzen = paket?.ersetzen === true;
  const weg = (Array.isArray(paket?.entfernen) ? paket.entfernen : [])
    .map(x => vorhanden.get(`${WELT_ARTEN[x?.art] ? x.art : 'notiz'}|${String(x?.titel || '').trim().toLowerCase()}`))
    .filter(Boolean);
  if (ersetzen || weg.length) {
    const treffer = ersetzen ? liste.filter(e => vorhanden.has(`${WELT_ARTEN[e?.art] ? e.art : 'notiz'}|${String(e?.titel || '').trim().toLowerCase()}`)).length : 0;
    const teile = [treffer && `${treffer} vorhandene Einträge werden überschrieben`, weg.length && `${weg.length} veraltete Einträge werden gelöscht`].filter(Boolean);
    if (teile.length && !confirm(`„${paket.paket || 'Paket'}“ ist eine Überarbeitung: ${teile.join(', ')}. Eigene Änderungen daran gehen verloren. Weiter?`)) return;
  }
  for (const n of weg) {
    await SLNotizen.loeschen(gid, n.id);
    vorhanden.delete(`${n.art || 'notiz'}|${(n.titel || '').trim().toLowerCase()}`);
  }
  let neu = 0, doppelt = 0, repariert = 0, ersetzt = 0;
  for (const [i, e] of liste.entries()) {
    const art = WELT_ARTEN[e?.art] ? e.art : 'notiz';
    const titel = String(e?.titel || '').trim();
    if (!titel) continue;
    const t = titel.toLowerCase();
    const alt = vorhanden.get(`${art}|${t}`) || vorhanden.get(`notiz|${t}`);
    if (alt) vorhanden.delete(`notiz|${t}`);
    if (alt && ersetzen) {
      await SLNotizen.aendern(gid, alt.id, {
        art, text: String(e.text || ''), kurz: String(e.kurz || ''), reihe: i,
        stufe: SZENE_STUFEN.includes(e.stufe) ? e.stufe : null,
        ...(Array.isArray(e.ebenen) ? { ebenen: e.ebenen.map(String) } : {}),
        ...(e.steckbrief ? { steckbrief: true } : {}),
        ...(Array.isArray(e.tags) ? { tags: e.tags.map(String) } : {})
      });
      ersetzt++;
      continue;
    }
    if (alt) {
      const stufe = SZENE_STUFEN.includes(e.stufe) ? e.stufe : null;
      const aenderung = {};
      if (alt.art !== art && alt.art === 'notiz') aenderung.art = art;
      if (stufe && !alt.stufe) aenderung.stufe = stufe;
      if (e.kurz && !alt.kurz) aenderung.kurz = String(e.kurz);
      if (alt.reihe == null) aenderung.reihe = i;
      if (Array.isArray(e.ebenen) && !alt.ebenen) aenderung.ebenen = e.ebenen.map(String);
      if (e.steckbrief && !alt.steckbrief) aenderung.steckbrief = true;
      if (Array.isArray(e.tags) && e.tags.some(x => !tagsVon(alt).includes(String(x)))) aenderung.tags = [...new Set([...tagsVon(alt), ...e.tags.map(String)])];
      if (Object.keys(aenderung).length) { await SLNotizen.aendern(gid, alt.id, aenderung); repariert++; }
      else doppelt++;
      continue;
    }
    vorhanden.set(`${art}|${t}`, { titel, art });
    await SLNotizen.anlegen(gid, {
      typ: 'welt', art, titel,
      text: String(e.text || ''),
      kurz: String(e.kurz || ''),
      ...(SZENE_STUFEN.includes(e.stufe) ? { stufe: e.stufe } : {}),
      ...(Array.isArray(e.ebenen) ? { ebenen: e.ebenen.map(String) } : {}),
      ...(e.steckbrief ? { steckbrief: true } : {}),
      ...(Array.isArray(e.tags) ? { tags: e.tags.map(String) } : {}),
      reihe: i,
      paket: String(paket?.paket || '')
    });
    neu++;
  }
  status([`${neu} Einträge angelegt`, ersetzt && `${ersetzt} überarbeitet`, weg.length && `${weg.length} gelöscht`,
    repariert && `${repariert} einsortiert`, doppelt && `${doppelt} schon vorhanden`]
    .filter(Boolean).join(', '));
}

/* ============================================================
   4  TABELLEN
   ============================================================ */

let letztesErgebnis = [];

/* eintraegeVon kommt aus daten/sets.js: Es sucht in ALLEN Sets,
   die Pfade haben je Set ein eigenes Präfix. */

function zeichneTabellen(behaelter) {
  const aktiv = setSchluessel(sitzung.gruppe);
  const sets = setsFuer(sitzung.gruppe);

  behaelter.innerHTML = `
    <div class="karte">
      <div class="karte-kopf"><h2>Tabellen-Set</h2>
        <span class="hinweis">Bestimmt, was die Kombiwürfe hier und „Schnell erfinden“ am Spieltisch liefern, passend zu eurer Welt. Gilt für die ganze Runde. Das Grundset bleibt darunter immer erreichbar.</span></div>
      <div class="set-wahl">
        ${Object.entries(SETS).map(([k, set]) => `
          <button type="button" class="set-knopf ${k === aktiv ? 'aktiv' : ''}" data-set="${k}" aria-pressed="${k === aktiv}">
            <b>${sicher(set.name)}${k === aktiv ? ' · gewählt' : ''}</b><span>${sicher(set.beschreibung)}</span></button>`).join('')}
      </div>
    </div>

    <div class="karte">
      <div class="karte-kopf"><h2>Kombiwürfe</h2>
        <span class="hinweis">Ein Tipp, mehrere Tabellen gleichzeitig.</span></div>
      ${sets.map(set => `
        ${sets.length > 1 ? `<h3 class="chronik-tag">${sicher(set.name)}</h3>` : ''}
        <div class="knopf-gitter">
          ${set.kombis.map((k, i) => `<button type="button" data-kombi="${set.schluessel}:${i}">${sicher(k.titel)}</button>`).join('')}
        </div>`).join('')}
    </div>

    <div class="karte karte-ergebnis" id="tab-ergebnis" hidden>
      <div class="karte-kopf"><h2>Ergebnis</h2>
        <button type="button" class="knopf-klein" id="btn-erg-welt">Als Welteintrag speichern</button></div>
      <div id="erg-inhalt"></div>
    </div>

    ${ortgenHtml()}

    ${beuteHtml()}

    <div class="karte">
      <div class="karte-kopf"><h2>Einzeltabellen</h2></div>
      <label class="feld"><span>Suchen</span>
        <input type="search" id="tab-suche" placeholder="z. B. Gerücht, Beruf, Strandgut, Bauteil"></label>
      <div id="tab-liste"></div>
    </div>`;

  // Set wählen: gilt für die ganze Runde (Gruppendokument)
  behaelter.querySelectorAll('[data-set]').forEach(k => k.addEventListener('click', async () => {
    if (k.dataset.set === aktiv) return;
    await Gruppen.tabellenSetSetzen(gid, k.dataset.set);
    status(`Tabellen-Set: ${SETS[k.dataset.set].name}`);
  }));

  // Kombiwürfe
  behaelter.querySelectorAll('[data-kombi]').forEach(knopf => knopf.addEventListener('click', () => {
    const [setKey, i] = knopf.dataset.kombi.split(':');
    const kombi = SETS[setKey]?.kombis[parseInt(i, 10)];
    if (!kombi) return;
    ergebnisZeigen(kombi.listen.map(l => ({ label: l.label, wert: zufall(eintraegeVon(l.pfad)) || '' })));
  }));

  bindeBeute(behaelter);
  // Gewürfelte Orte landen als Ort in Welt (privat), mit Feldzeilen im Buchstil
  bindeOrtgen(behaelter, { speichern: (titel, text) => SLNotizen.anlegen(gid, { typ: 'welt', art: 'ort', titel, text }) });
  einzelnZeichnen();
  $('tab-suche').addEventListener('input', e => einzelnZeichnen(e.target.value));

  $('btn-erg-welt').addEventListener('click', async () => {
    if (!letztesErgebnis.length) return;
    const titel = prompt('Name für den Eintrag?', letztesErgebnis[0].wert.slice(0, 40));
    if (!titel) return;
    await SLNotizen.anlegen(gid, {
      typ: 'welt', art: 'notiz', titel,
      text: letztesErgebnis.map(z => `${z.label}: ${z.wert}`).join('\n')
    });
    status('als Welteintrag gespeichert');
  });
}

function einzelnZeichnen(filter = '') {
  const behaelter = $('tab-liste');
  const suche = filter.trim().toLowerCase();
  behaelter.innerHTML = '';

  // Erst das gewählte Set, dann das Grundset (siehe setsFuer)
  setsFuer(sitzung.gruppe).forEach(set => Object.entries(set.tabellen).forEach(([gs, gruppe]) => {
    const treffer = Object.entries(gruppe.listen).filter(([, l]) =>
      !suche || l.titel.toLowerCase().includes(suche) || gruppe.titel.toLowerCase().includes(suche));
    if (!treffer.length) return;

    const block = document.createElement('div');
    block.className = 'tabellen-gruppe';
    block.innerHTML = `<h3>${sicher(gruppe.titel)}</h3>`;

    treffer.forEach(([ls, liste]) => {
      const pfad = `${gs}.${ls}`;
      const reihe = document.createElement('div');
      reihe.className = 'tabellen-reihe';
      reihe.innerHTML = `<span class="name">${sicher(liste.titel)}</span>
                         <span class="anzahl">${liste.eintraege.length}</span>`;
      const knopf = document.createElement('button');
      knopf.className = 'knopf-klein';
      knopf.type = 'button';
      knopf.textContent = 'Würfeln';
      knopf.addEventListener('click', () =>
        ergebnisZeigen([{ label: liste.titel, wert: zufall(eintraegeVon(pfad)) }]));
      reihe.appendChild(knopf);
      block.appendChild(reihe);
    });

    behaelter.appendChild(block);
  }));
}

function ergebnisZeigen(zeilen) {
  letztesErgebnis = zeilen;
  $('tab-ergebnis').hidden = false;
  $('erg-inhalt').innerHTML = zeilen.map(z =>
    `<div class="ergebnis-zeile"><span class="label">${sicher(z.label)}</span>
     <span class="wert">${sicher(z.wert)}</span></div>`).join('');
  $('tab-ergebnis').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ============================================================
   5  RUNDE
   ============================================================ */

function zeichneRunde(behaelter) {
  const g = sitzung.gruppe;
  const mitglieder = Object.entries(g.mitglieder || {});

  // Der Link zeigt auf dieselbe spiel.html, egal wo die Seite
  // liegt (GitHub Pages, lokal zum Testen …).
  const linkCode = g.einladungsCode || '';
  const link = linkCode
    ? `${location.origin}${location.pathname}?einladung=${encodeURIComponent(linkCode)}`
    : '';

  behaelter.innerHTML = `
    <div class="bogen-gitter">
      <div class="karte karte-breit">
        <div class="karte-kopf"><h2>Einladungslink</h2>
          <span class="hinweis">Am einfachsten: Link erzeugen und in eure Gruppe schicken, zum Beispiel bei Signal. Wer ihn öffnet, meldet sich an (oder legt ein Konto an) und tritt mit einem Tipp bei.</span></div>
        ${link ? `
          <label class="feld"><span>Dein Link</span>
            <input type="text" id="einladungslink" value="${sicher(link)}" readonly></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="knopf knopf-haupt" id="btn-link-teilen">Teilen</button>
            <button type="button" class="knopf" id="btn-link-kopieren">Kopieren</button>
            <button type="button" class="knopf" id="btn-link-erneuern">Neuen Link erzeugen</button>
            <button type="button" class="knopf knopf-gefahr" id="btn-link-aus">Link abschalten</button>
          </div>
          <p class="hinweis-schild">Jeder mit diesem Link kann beitreten, solange er gilt. Ist die Runde vollständig, schalte ihn ab. Ein neuer Link macht den alten ungültig.</p>`
        : `
          <button type="button" class="knopf knopf-haupt" id="btn-link-erneuern">Einladungslink erzeugen</button>`}
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>Per E-Mail einladen</h2>
          <span class="hinweis">Trag die E-Mail ein, mit der sich der Spieler anmeldet. Er sieht die Einladung dann beim nächsten Start.</span></div>
        <div class="zeile-eingabe">
          <input type="email" id="einladung-mail" placeholder="name@beispiel.de" inputmode="email">
          <button type="button" class="knopf knopf-haupt" id="btn-einladen">Einladen</button>
        </div>
        <ul class="liste">
          ${(g.eingeladeneMails || []).map(m => `
            <li><span style="flex:1">${sicher(m)}</span>
            <button type="button" class="loeschen" data-einladung-weg="${sicher(m)}" title="Einladung zurücknehmen">×</button></li>`).join('')
            || '<li class="leise">Noch niemand eingeladen.</li>'}
        </ul>
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>In der Runde</h2></div>
        <ul class="liste">
          ${mitglieder.map(([uid, m]) => `
            <li><span style="flex:1">${sicher(m.name)}</span>
            <span class="marke ${m.rolle === 'sl' ? 'sl' : 'journal'}">${m.rolle === 'sl' ? 'Spielleitung' : 'Spieler'}</span></li>`).join('')}
        </ul>
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>Freigaben</h2>
          <span class="hinweis">Schalte das Steigern frei, wenn ihr eine Sitzung abgeschlossen habt. Danach wieder zu — dann sammeln sich die Punkte nur an.</span></div>
        <div class="zaehler">
          <span class="titel" style="flex:1 1 160px">Charaktere dürfen steigern</span>
          <button type="button" class="knopf ${g.freigaben?.steigern ? 'knopf-haupt' : ''}" id="btn-steigern">
            ${g.freigaben?.steigern ? 'Freigeschaltet — jetzt schließen' : 'Steigern freischalten'}
          </button>
        </div>
      </div>

      <div class="karte">
        <div class="karte-kopf"><h2>Fortschrittspunkte für alle</h2>
          <span class="hinweis">1 FP pro Sitzung, 2 bei einem Abschluss.</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="knopf" data-alle-fp="1">Allen +1 FP</button>
          <button type="button" class="knopf" data-alle-fp="2">Allen +2 FP</button>
        </div>
      </div>
    </div>`;

  // --- Einladungslink ---
  $('btn-link-erneuern')?.addEventListener('click', async () => {
    if (linkCode && !confirm('Neuen Link erzeugen? Der bisherige Link funktioniert dann nicht mehr.')) return;
    $('btn-link-erneuern').disabled = true;
    try {
      await Einladungen.erneuern(gid, g.name, linkCode || null);
      status('Link erzeugt');
      // Die Runde meldet die Änderung (einladungsCode) selbst
      // zurück, dann zeichnet sich die Karte mit dem Link neu.
    } catch (fehler) {
      console.error(fehler);
      alert('Der Link konnte nicht erzeugt werden. Sind die Firestore-Regeln aktuell eingespielt?');
      $('btn-link-erneuern').disabled = false;
    }
  });

  $('btn-link-aus')?.addEventListener('click', async () => {
    if (!confirm('Link abschalten? Wer ihn noch hat, kann dann nicht mehr beitreten.')) return;
    await Einladungen.abschalten(gid, linkCode);
    status('Link abgeschaltet');
  });

  $('btn-link-kopieren')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      status('Link kopiert');
    } catch (e) {
      // Ältere Browser oder fehlende Erlaubnis: Feld markieren,
      // dann geht Kopieren von Hand.
      $('einladungslink').select();
      status('Link markiert, jetzt kopieren');
    }
  });

  // Teilen öffnet auf dem iPad/Handy das System-Menü (Signal,
  // WhatsApp, Mail …). Wo es das nicht gibt: wie Kopieren.
  $('btn-link-teilen')?.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: g.name, text: `Einladung zu „${g.name}“:`, url: link });
      } catch (e) { /* abgebrochen */ }
    } else {
      $('btn-link-kopieren').click();
    }
  });

  $('btn-einladen').addEventListener('click', async () => {
    const mail = $('einladung-mail').value.trim().toLowerCase();
    if (!mail || !mail.includes('@')) return alert('Bitte eine gültige E-Mail eintragen.');
    await Gruppen.einladen(gid, mail);
    $('einladung-mail').value = '';
    status('eingeladen');
  });

  behaelter.querySelectorAll('[data-einladung-weg]').forEach(k =>
    k.addEventListener('click', () => Gruppen.einladungZuruecknehmen(gid, k.dataset.einladungWeg)));

  $('btn-steigern').addEventListener('click', async () => {
    await Gruppen.freigabeSetzen(gid, 'steigern', !g.freigaben?.steigern);
    status(g.freigaben?.steigern ? 'geschlossen' : 'freigeschaltet');
  });

  behaelter.querySelectorAll('[data-alle-fp]').forEach(k =>
    k.addEventListener('click', async () => {
      const menge = parseInt(k.dataset.alleFp, 10);
      for (const c of charaktere) {
        await Charaktere.aendern(gid, c.id, { fp: (c.fp || 0) + menge });
      }
      status(`allen +${menge} FP`);
    }));
}
