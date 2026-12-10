/* ============================================================
   STADTPLAN UND REITTIERE — Übersichten in Welt (privat), nur SL
   ============================================================

   Baut aus den privaten Welteinträgen der SL zwei Ansichten für
   den schnellen Blick am Tisch:

   - Stadtplan: die Ebenen des Sets als gestapelte Bänder (oben
     die Krone, unten der Schlund). In jedem Band steht, wer dort
     lebt und was dort ist, als Knöpfe. Ein Tipp springt zum
     Eintrag (sl.js hört auf data-welt-zeige).
   - Reittiere: alle Reit- und Tragtiere nebeneinander mit Was,
     Wie (Proben) und Wo (Ebenen und Ställe).

   Reine Darstellung ohne Firebase: Die Daten kommen aus sl.js,
   die Ebenen aus dem Tabellen-Set (ebenenFuer() in daten/sets.js).
   Weil alles aus den Einträgen in `sl` gebaut wird, bleibt der
   Plan privat. Nichts davon liegt im öffentlichen Repo außer den
   Namen der Ebenen.

   Welche Ebene ein Eintrag hat:
   1. das Feld `ebenen` (Paket oder „Ändern“), sonst
   2. die Zeile „Ebene:“ oder „Wo:“ im Text, gelesen über die
      Wörter der Ebenen im Set („Geflecht“ → stratus).
   „ueberall“ ist ein eigenes Band für Leute und Gruppen, die an
   keine Ebene gebunden sind.
   ============================================================ */

import { sicher } from './app.js';

export const UEBERALL = { schluessel: 'ueberall', name: 'Überall', beiname: 'und von außerhalb', stimmung: 'an keine Ebene gebunden' };

const VORSILBE = /^(Nimbus|Reittier|Liebling)\s*[·–-]\s*/;

/** Titel ohne „Reittier – “ usw., für Knöpfe und Suche */
export function kurzname(titel) {
  return String(titel || '').replace(VORSILBE, '').trim();
}

/** Ebenen-Schlüssel eines Eintrags (siehe Kopfkommentar) */
export function ebenenVon(e, ebenen) {
  if (Array.isArray(e.ebenen) && e.ebenen.length) return e.ebenen;
  const zeile = String(e.text || '').split('\n').find(z => /^(Ebene|Wo):/.test(z)) || '';
  const t = zeile.toLowerCase();
  // Wortgrenze von Hand: \b kennt keine Umlaute, und „Cirrus“
  // soll nicht in „Cirrusheim“ treffen
  const treffer = ebenen.filter(eb => eb.woerter.some(w =>
    new RegExp(`(^|[^a-zäöüß])${w}([^a-zäöüß]|$)`).test(t))).map(eb => eb.schluessel);
  if (!treffer.length && /überall|außerhalb|keine/.test(t)) return ['ueberall'];
  return treffer;
}

/* Grobe Sortierung der Orte nach dem Titel. Reicht für den
   Überblick; wer es genauer will, benennt den Eintrag passend. */
const HANDEL = /markt|laden|pfandleihe|kneipe|sprosse|teehaus|garküche|suppe|basar|kontor|salon|hotel|schänke|wirtshaus|werkstatt/i;
const TIERE  = /stall|pferch|horst|bucht|zwinger|echsenhof|meckerhof|tierarzt|voliere|weide/i;

function gruppeVon(e) {
  if (e.art === 'person') return 'leute';
  if (e.art === 'fraktion') return 'fraktionen';
  if (e.art === 'kreatur') return /^(Reittier|Liebling)/.test(e.titel || '') ? 'tiere' : 'gefahr';
  if (e.art === 'ort') return TIERE.test(e.titel || '') ? 'tiere' : HANDEL.test(e.titel || '') ? 'handel' : 'orte';
  return null;
}

const GRUPPEN = [
  ['leute',      'Leute'],
  ['orte',       'Häuser und Orte'],
  ['handel',     'Märkte, Läden, Kneipen'],
  ['tiere',      'Tiere, Ställe, Lieblinge'],
  ['fraktionen', 'Gruppen'],
  ['gefahr',     'Wesen und Gefahren']
];

/** Ein Knopf, der zum Eintrag springt */
function chip(e) {
  const zusatz = /^Reittier/.test(e.titel || '') ? 'Reittier'
    : /^Liebling/.test(e.titel || '') ? 'Liebling' : '';
  return `<button type="button" class="plan-chip art-${sicher(e.art)}" data-welt-zeige="${sicher(e.id)}"
    title="${sicher(e.kurz || '')}">${e.stufe ? `<i class="plan-punkt stufe-${sicher(e.stufe)}" aria-hidden="true"></i>` : ''}${sicher(kurzname(e.titel))}${zusatz ? ` <small>${zusatz}</small>` : ''}</button>`;
}

/** Erste Zeile „Feld: …“ eines Eintrags */
function feld(e, name) {
  const z = String(e.text || '').split('\n').find(l => l.startsWith(name + ':'));
  return z ? z.slice(name.length + 1).trim() : '';
}

/**
 * Stadtplan als HTML.
 * eintraege: alle Welteinträge der SL, ebenen: aus dem Set
 */
export function stadtplanHtml(eintraege, ebenen) {
  const baender = [...ebenen, UEBERALL];
  const inBand = Object.fromEntries(baender.map(b => [b.schluessel, []]));
  const steckbrief = {};
  const ohne = [];
  eintraege.forEach(e => {
    const welche = ebenenVon(e, ebenen);
    if (e.steckbrief) { welche.forEach(k => { steckbrief[k] = e; }); return; }
    if (!gruppeVon(e)) return;           // Geheimnisse, Notizen: nicht auf den Plan
    if (!welche.length) { ohne.push(e); return; }
    welche.forEach(k => inBand[k]?.push(e));
  });

  const band = (b, i) => {
    const liste = inBand[b.schluessel];
    const sb = steckbrief[b.schluessel];
    if (b.schluessel === 'ueberall' && !liste.length) return '';
    return `
    <section class="plan-band ebene-${i + 1}${b.schluessel === 'ueberall' ? ' plan-ueberall' : ''}">
      <header class="plan-kopf">
        <h3>${sicher(b.name)}</h3>
        <p class="plan-beiname">${sicher(b.beiname)}</p>
        <p class="plan-stimmung">${sicher(sb?.kurz || b.stimmung)}</p>
        ${sb ? `<dl class="plan-fakten">${['Wer', 'Einwohner', 'Regiert', 'Hinauf und hinab']
          .filter(f => feld(sb, f)).map(f => `<div><dt>${f}</dt><dd>${sicher(feld(sb, f))}</dd></div>`).join('')}</dl>
          <button type="button" class="plan-mehr" data-welt-zeige="${sicher(sb.id)}">Steckbrief ansehen</button>` : ''}
      </header>
      <div class="plan-inhalt">
        ${GRUPPEN.map(([g, titel]) => {
          const drin = liste.filter(e => gruppeVon(e) === g);
          return drin.length ? `<div class="plan-gruppe"><h4>${titel}</h4><div class="plan-chips">${drin.map(chip).join('')}</div></div>` : '';
        }).join('') || '<p class="leise">Hier ist noch nichts eingetragen.</p>'}
      </div>
    </section>`;
  };

  return `
    <div class="plan" aria-label="Stadtplan nach Ebenen">
      <p class="hinweis-schild">Von oben nach unten. Tippe auf einen Namen, dann springt die Ansicht zum Eintrag. Die Ebene stellst du unter „Ändern“ ein.</p>
      <div class="plan-legende" aria-hidden="true">
        <span><i class="plan-punkt stufe-schwach"></i>schwach</span><span><i class="plan-punkt stufe-normal"></i>normal</span>
        <span><i class="plan-punkt stufe-stark"></i>stark</span><span><i class="plan-punkt stufe-monster"></i>Monster</span>
      </div>
      ${baender.map(band).join('')}
      ${ohne.length ? `<section class="plan-band plan-ohne"><header class="plan-kopf"><h3>Ohne Ebene</h3>
        <p class="plan-stimmung">Unter „Ändern“ eine Ebene wählen, dann steht es oben im Plan.</p></header>
        <div class="plan-inhalt"><div class="plan-chips">${ohne.map(chip).join('')}</div></div></section>` : ''}
    </div>`;
}

/**
 * Reittiere als HTML: Karten mit Was, Wie, Wo.
 * „Wo“ sind die Ebenen plus alle Orte, deren Text das Tier nennt
 * (so findet die Gerüstziege ihren Pferch von selbst).
 */
export function reittiereHtml(eintraege, ebenen, gegnerWerte) {
  const tiere = eintraege.filter(e => e.art === 'kreatur' && (/^Reittier/.test(e.titel || '') || feld(e, 'Wer reitet')));
  if (!tiere.length) return '<div class="karte"><p class="hinweis-schild">Noch keine Reittiere. Einträge der Art „Kreatur“, deren Titel mit „Reittier“ beginnt oder die eine Zeile „Wer reitet:“ haben, erscheinen hier.</p></div>';
  // Steckbriefe der Ebenen nennen viele Tiere, sind aber kein Stall
  const orte = eintraege.filter(e => e.art === 'ort' && !e.steckbrief);
  const name = (k) => [...ebenen, UEBERALL].find(b => b.schluessel === k);

  return `
    <p class="hinweis-schild">Was es ist, wer es reitet, wie die Probe geht und wo man es findet. Tippe auf einen Stall oder den Namen, dann springt die Ansicht zum Eintrag.</p>
    <div class="reit-gitter">${tiere.map(t => {
      const n = kurzname(t.titel);
      // Ganzer Name oder sein erstes Wort („Kesselfloß mit Ballon“ →
      // „Kesselfloß“), damit auch kurze Erwähnungen treffen
      const suche = [n, n.split(' ')[0]].filter(w => w.length > 4).map(w => w.toLowerCase());
      const staelle = orte.filter(o => suche.some(w => (o.text || '').toLowerCase().includes(w)));
      const werte = t.stufe ? gegnerWerte[t.stufe] : null;
      const zeile = (titel, wert, klasse = '') => wert ? `<div class="${klasse}"><dt>${titel}</dt><dd>${sicher(wert)}</dd></div>` : '';
      return `
      <article class="reit-karte">
        <button type="button" class="reit-name" data-welt-zeige="${sicher(t.id)}">${sicher(n)}</button>
        ${t.kurz ? `<p class="reit-was">${sicher(t.kurz)}</p>` : ''}
        ${werte ? `<p class="reit-werte"><span class="welt-stufe stufe-${sicher(t.stufe)}">${sicher(werte.name)}</span> VT ${sicher(werte.vt)} · Angriff ${sicher(werte.angriff)} · ${sicher(werte.schaden)}</p>` : ''}
        <dl class="reit-felder">
          ${zeile('Wer reitet', feld(t, 'Wer reitet'))}
          ${zeile('Kann', feld(t, 'Kann'))}
          ${zeile('Probe', feld(t, 'Proben'), 'feld-kampf')}
          ${zeile('Haken', feld(t, 'Haken'), 'feld-geheim')}
          ${zeile('Kostet', feld(t, 'Kostet'))}
        </dl>
        <div class="reit-wo">
          <span class="reit-wo-titel">Wo</span>
          ${ebenenVon(t, ebenen).map(k => name(k) ? `<span class="marke">${sicher(name(k).name)}</span>` : '').join('')}
          ${feld(t, 'Wo') ? `<span class="leise">${sicher(feld(t, 'Wo'))}</span>` : ''}
          ${staelle.map(chip).join('')}
        </div>
      </article>`;
    }).join('')}</div>`;
}
