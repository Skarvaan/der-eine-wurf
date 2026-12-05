/* ============================================================
   WERTE — Attribute, Fertigkeiten und ihre Schnellhilfe
   ============================================================

   Gemeinsame Stammdaten für den Spielbogen (charakter.js) und die
   Charakterübersicht der Spielleitung (sl.js). Vorher hatte jede
   Datei ihre eigene Liste, und die SL-Übersicht zeigte nur die
   vier besten Fertigkeiten. Eine Quelle heißt: Beide Ansichten
   zeigen immer dieselben fünfzehn Fertigkeiten in derselben
   Reihenfolge.

   Die Hilfetexte hinter dem „?“ werden NICHT neu geschrieben,
   sondern aus daten/regeln.js gelesen (Kapitel „Die sechs
   Attribute“ und „Die fünfzehn Fertigkeiten“). Ändert sich dort
   eine Formulierung, ändert sie sich auch auf dem Bogen. Nur die
   Rechenregeln (welcher Wert wovon abhängt) stehen hier als
   kurzer Zusatz, weil sie im Regeltext an anderen Stellen stehen.

   Bewusst ohne Abhängigkeit zu app.js oder Firebase, genau wie
   regeln-render.js: reine Daten und reines HTML.
   ============================================================ */

import { REGELN } from './regeln.js';

export const ATTRIBUTE = {
  koerper:      'Körper',
  geschick:     'Geschick',
  verstand:     'Verstand',
  wahrnehmung:  'Wahrnehmung',
  wille:        'Wille',
  ausstrahlung: 'Ausstrahlung'
};

export const FERTIGKEITEN = {
  athletik: 'Athletik',           nahkampf: 'Nahkampf',
  fernkampf: 'Fernkampf',         heimlichkeit: 'Heimlichkeit',
  fingerfertigkeit: 'Fingerfertigkeit', technik: 'Technik',
  handwerk: 'Handwerk',           ermittlung: 'Ermittlung',
  wissen: 'Wissen',               mysterien: 'Mysterien',
  heilkunde: 'Heilkunde',         ueberzeugen: 'Überzeugen',
  widerstand: 'Widerstand',       ueberleben: 'Überleben',
  steuern: 'Steuern'
};

/* Was ein Wert außer dem Würfeln noch beeinflusst. */
const ZUSATZ = {
  koerper:   'Lebenspunkte = 10 + Körper × 2.',
  geschick:  'Verteidigung = 10 + Geschick + Nahkampf.',
  wille:     'Stabilität = 10 + Wille × 2.',
  nahkampf:  'Zählt auch zur Verteidigung.',
  mysterien: 'Ab Mysterien 1 kostet jeder misslungene Schreckwurf 1 Stabilität extra.'
};

/* Hilfetexte einmal beim Laden aus den Regeln zusammensuchen.
   Gesucht wird über den Anzeigenamen (titel bzw. erste Spalte),
   denn so stehen sie im Regeltext. */
const HILFE = (() => {
  const nachName = {};
  const attr = REGELN.find(r => r.titel === 'Die sechs Attribute');
  (attr?.punkte || []).forEach(p => { nachName[p.titel] = p.text; });
  const fert = REGELN.find(r => r.titel === 'Die fünfzehn Fertigkeiten');
  (fert?.tabelle?.zeilen || []).forEach(([name, text]) => { nachName[name] = text + '.'; });

  const hilfe = {};
  Object.entries({ ...ATTRIBUTE, ...FERTIGKEITEN }).forEach(([k, name]) => {
    hilfe[k] = [nachName[name], ZUSATZ[k]].filter(Boolean).join(' ');
  });
  return hilfe;
})();

/* Die Zeilen aus Hintergrund und Wesen-Modul. Diese Texte stehen
   bewusst HIER und nicht in regeln.js: Sie erklären das Ausfüllen
   eines Feldes („was schreibe ich da hin?“), nicht die Regel. Ganz
   einfach gehalten, mit Beispielen, damit es auch versteht, wer
   noch nie ein Rollenspiel gespielt hat. Jeder Text sagt außerdem,
   worin er sich vom verwechselbaren Nachbarn unterscheidet:
   Anker und Ventil bringen beide Stabilität zurück, Riss und Bann
   machen beide das Leben schwer. */
const BEGRIFFE = {
  anker:
    'Ein Mensch, ein Ort oder etwas, woran deine Figur glaubt. Es gibt ihr Halt, wenn alles schiefgeht. '
    + 'Zum Beispiel: die kleine Schwester, die alte Werkstatt, der Glaube an Gerechtigkeit. '
    + 'Verbringt deine Figur Zeit mit ihrem Anker, bekommt sie einmal pro Spielabend 1W6 Stabilität zurück.',
  riss:
    'Ein Problem im Leben deiner Figur, das noch nicht gelöst ist. Eine Geschichte, keine Regel. '
    + 'Zum Beispiel: Schulden beim falschen Mann, ein Bruder im Gefängnis, ein Fehler, der sie bis heute verfolgt. '
    + 'Die SL kann den Riss ins Spiel bringen. Macht er dir das Leben schwer, bekommst du einen Schicksalspunkt.',
  gabe:
    'Die eine Sache, die deine Figur kann und ein Mensch nicht. Ein Satz. '
    + 'Zum Beispiel: im Dunkeln sehen wie bei Tag, mit Krähen sprechen, Gefühle anderer spüren. '
    + 'Jeder Einsatz kostet etwas, und sie gibt nie einfach einen Zahlenbonus.',
  bann:
    'Eine feste Regel deiner Natur: etwas, das dein Wesen immer tun muss oder nie tun kann. '
    + 'Zum Beispiel: kann nicht lügen, muss jede stehende Uhr aufziehen, kann Salzlinien nicht überschreiten. '
    + 'Anders als der Riss ist der Bann kein Problem aus deinem Leben, sondern ein Teil von dir, und er verschwindet nie. '
    + 'Bringt er dir Nachteil, bekommst du einen Schicksalspunkt.',
  zeichen:
    'Woran man merkt, dass deine Figur kein Mensch ist, wenn man genau hinsieht. '
    + 'Zum Beispiel: Wenn es still ist, hört man sie ticken. Ihre Pupillen sind schmal wie bei einer Katze. Sie wird nicht älter.',
  ventil:
    'Was dein Wesen tun muss, um sich zu erholen. Schlaf und Ruhe helfen ihm nicht, nur das Ventil bringt Stabilität zurück: 1W6, einmal pro Spielabend. '
    + 'Ein Wesen hat deshalb keinen Anker, das Ventil tritt an seine Stelle. Es darf trotzdem ein Mensch darin vorkommen. '
    + 'Zum Beispiel: eine Nacht durch den Wald laufen, stundenlang an Maschinen basteln, Zeit mit dem einen Menschen, der Bescheid weiß.'
};
Object.assign(HILFE, BEGRIFFE);

export function hilfeZu(schluessel) {
  return HILFE[schluessel] || '';
}

/**
 * Ein Eingabefeld mit „?“ neben der Beschriftung, für Anker, Riss
 * und die Wesen-Zeilen. Der Aufrufer reicht das fertige
 * Eingabe-HTML herein (input oder textarea, mit data-feld), damit
 * Baukasten und Spielbogen ihr eigenes Binden behalten.
 * Kein <label> um alles: Ein Knopf in einem Label führt in Safari
 * dazu, dass ein Tipp aufs „?“ auch das Feld fokussiert und die
 * Tastatur aufklappt. Die Beschriftung hängt deshalb über
 * aria-label am Feld selbst.
 */
export function feldMitHilfe(schluessel, titel, eingabeHtml, { betont = false } = {}) {
  const text = hilfeZu(schluessel);
  return `
    <div class="feld feld-mit-hilfe${betont ? ' feld-betont' : ''}">
      <div class="feld-titel"><span>${maskiert(titel)}</span>
        ${text ? `<button type="button" class="hilfe-knopf" data-hilfe aria-expanded="false"
          aria-label="Was ist das?" title="Was ist das?">?</button>` : ''}</div>
      ${text ? `<p class="wert-hilfe" hidden>${maskiert(text)}</p>` : ''}
      ${eingabeHtml}
    </div>`;
}

function maskiert(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Eine Zeile „Name (?) … Wert“. Was rechts steht (nur die Zahl,
 * Würfeln-Knopf, Minus/Plus), bestimmt die aufrufende Ansicht und
 * reicht es als fertiges HTML in `rechts` herein.
 *
 * Die Hilfe klappt UNTER der Zeile auf statt als schwebende Blase:
 * Auf dem iPad gibt es kein Überfahren mit der Maus, und eine Blase
 * am Bildschirmrand wird gern abgeschnitten.
 */
export function wertZeile(schluessel, name, rechts, { gedimmt = false } = {}) {
  const text = hilfeZu(schluessel);
  return `
    <div class="wert-zeile${gedimmt ? ' gedimmt' : ''}">
      <span class="bez">${maskiert(name)}</span>
      ${text ? `<button type="button" class="hilfe-knopf" data-hilfe aria-expanded="false"
        aria-label="Was ist ${maskiert(name)}?" title="Was ist ${maskiert(name)}?">?</button>` : ''}
      <span class="rechts">${rechts}</span>
      ${text ? `<p class="wert-hilfe" hidden>${maskiert(text)}</p>` : ''}
    </div>`;
}

/** Bindet alle „?“-Knöpfe in einem Behälter. Nach jedem
    innerHTML neu aufrufen, die alten Knöpfe sind dann weg. */
export function bindeHilfe(behaelter) {
  behaelter.querySelectorAll('[data-hilfe]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const text = knopf.closest('.wert-zeile, .feld-mit-hilfe')?.querySelector('.wert-hilfe');
      if (!text) return;
      text.hidden = !text.hidden;
      knopf.setAttribute('aria-expanded', String(!text.hidden));
      knopf.classList.toggle('offen', !text.hidden);
    });
  });
}
