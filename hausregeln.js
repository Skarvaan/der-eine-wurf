/* ============================================================
   HAUSREGELN — Baukasten für die Spielleitung
   ============================================================

   Was am Tisch als Regel beschlossen wird („Kritische Treffer
   machen doppelten Schaden“), schreibt die SL hier auf. Laut
   Regelwerk soll jede Hausregel aufgeschrieben werden, damit sie
   beim nächsten Mal genauso gilt.

   Jede Hausregel bekommt ein Kapitel aus dem Regelwerk (Kampf,
   Gesundheit …) und steht dann in der Regelübersicht genau dort,
   hinter den festen Regeln, mit dem Etikett „Hausregel“. So findet
   man sie beim Nachschlagen dort, wo man sie sucht.

   Speicherort: Gruppendokument, Feld "hausregeln" (siehe
   Gruppen.hausregelnSetzen in speicher.js).

   Das Formular wird an zwei Stellen gebraucht (Zone „Regeln“ und
   Spieltisch). Deshalb arbeitet es nur mit Klassen innerhalb
   seines Behälters, nicht mit festen IDs.
   ============================================================ */

import { Gruppen } from './speicher.js';
import { sicher, status, sitzung } from './app.js';
import { REGELN } from './daten/regeln.js';
import { regelGruppen } from './daten/regeln-render.js';
import { verlinkbar } from './daten/verweise.js';

/* Kapitel zur Auswahl: alle, die Spielende sehen (das Kapitel
   „Spielleitung“ ist für sie ausgeblendet, eine Hausregel dort
   wäre für sie unsichtbar), plus „Sonstiges“. */
export const KAPITEL = [...regelGruppen(REGELN.filter(r => !r.nurSL)), 'Sonstiges'];

/** Hausregeln der Runde als Einträge, die der Regel-Renderer
    versteht: der Text wird zu „kurz“, dazu hausregel: true. */
export function hausregelnAlsRegeln(gruppe) {
  return (gruppe?.hausregeln || []).map(h => ({
    id: h.id,
    gruppe: KAPITEL.includes(h.gruppe) ? h.gruppe : 'Sonstiges',
    titel: h.titel || 'Hausregel',
    kurz: h.text || '',
    schlagworte: 'hausregel',
    hausregel: true,
    datum: h.zeit ? new Date(h.zeit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  }));
}

/** Das Formular. `vorlage` füllt es zum Ändern einer Hausregel. */
export function hausregelFormularHtml(vorlage = null) {
  return `
    <div class="karte hausregel-formular" ${vorlage ? `data-bearbeite="${sicher(vorlage.id)}"` : ''}>
      <div class="karte-kopf"><h2>${vorlage ? 'Hausregel ändern' : 'Neue Hausregel'}</h2>
        <span class="hinweis">Was ihr am Tisch beschlossen habt. Steht danach für alle in der Regelübersicht, im passenden Kapitel. Eine gute Hausregel passt in einen Satz.</span></div>
      <label class="feld"><span>Kapitel</span>
        <select class="hr-kapitel">
          ${KAPITEL.map(k => `<option ${vorlage?.gruppe === k ? 'selected' : ''}>${sicher(k)}</option>`).join('')}
        </select></label>
      <label class="feld"><span>Überschrift</span>
        <input type="text" class="hr-titel" value="${sicher(vorlage?.titel || '')}" placeholder="z. B. Doppelter Schaden bei der 20"></label>
      <div class="feld"><span>Die Regel</span>
        ${verlinkbar(`<textarea class="hr-text" rows="3" aria-label="Die Regel" placeholder="Bei einer natürlichen 20 im Kampf wird der Schaden verdoppelt statt maximiert.">${sicher(vorlage?.text || '')}</textarea>`)}</div>
      <p class="leise" style="font-size:13px;margin:-4px 0 10px">Tipp: **so** wird fett.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="knopf knopf-haupt hr-speichern">${vorlage ? 'Änderung speichern' : 'Hausregel aufschreiben'}</button>
        ${vorlage ? '<button type="button" class="knopf hr-abbrechen">Abbrechen</button>' : ''}
      </div>
    </div>`;
}

/**
 * Bindet ein Formular in `behaelter`. `fertig` wird nach dem
 * Speichern oder Abbrechen aufgerufen (z. B. um das leere
 * Formular wieder hinzustellen).
 */
export function bindeHausregelFormular(behaelter, fertig = () => {}) {
  const form = behaelter.querySelector('.hausregel-formular');
  if (!form) return;
  const bearbeite = form.dataset.bearbeite || null;

  form.querySelector('.hr-speichern').addEventListener('click', async () => {
    const gid = sitzung.gruppe?.id;
    const titel = form.querySelector('.hr-titel').value.trim();
    const text = form.querySelector('.hr-text').value.trim();
    const gruppe = form.querySelector('.hr-kapitel').value;
    if (!gid || !text) { alert('Bitte die Regel selbst eintragen.'); return; }

    const liste = [...(sitzung.gruppe.hausregeln || [])];
    if (bearbeite) {
      const i = liste.findIndex(h => h.id === bearbeite);
      if (i >= 0) liste[i] = { ...liste[i], gruppe, titel, text };
    } else {
      liste.push({ id: 'h' + Date.now().toString(36), gruppe, titel, text, zeit: Date.now() });
    }

    const knopf = form.querySelector('.hr-speichern');
    knopf.disabled = true;
    try {
      await Gruppen.hausregelnSetzen(gid, liste);
      status(bearbeite ? 'Hausregel geändert' : `Hausregel steht jetzt unter Regeln → ${gruppe}`);
      fertig();
    } catch (fehler) {
      console.error(fehler);
      alert('Die Hausregel konnte nicht gespeichert werden.');
      knopf.disabled = false;
    }
  });

  form.querySelector('.hr-abbrechen')?.addEventListener('click', fertig);
}

/** Löschen mit Rückfrage */
export async function hausregelLoeschen(id) {
  const gid = sitzung.gruppe?.id;
  const h = (sitzung.gruppe?.hausregeln || []).find(x => x.id === id);
  if (!gid || !h) return;
  if (!confirm(`Hausregel „${h.titel || 'ohne Titel'}“ löschen?`)) return;
  await Gruppen.hausregelnSetzen(gid, sitzung.gruppe.hausregeln.filter(x => x.id !== id));
  status('Hausregel gelöscht');
}

/* ------------------------------------------------------------
   Zwei Zustände im Behälter: zugeklappt nur ein Knopf, damit die
   Regelübersicht nicht hinter einem Formular verschwindet, und
   aufgeklappt das Formular. Nach dem Speichern wieder der Knopf.
   ------------------------------------------------------------ */

export function hausregelKnopfZeichnen(behaelter) {
  behaelter.innerHTML = `
    <button type="button" class="knopf hr-neu">
      <span class="schreib-plus" aria-hidden="true">+</span> Hausregel aufschreiben</button>`;
  behaelter.querySelector('.hr-neu').addEventListener('click', () => hausregelFormularZeigen(behaelter));
}

export function hausregelFormularZeigen(behaelter, vorlage = null) {
  if (!behaelter) return;
  behaelter.innerHTML = hausregelFormularHtml(vorlage);
  bindeHausregelFormular(behaelter, () => hausregelKnopfZeichnen(behaelter));
  // Im Formular gleich bei der Überschrift anfangen. Bewusst ohne
  // preventScroll-Trickserei: Safari scrollt ohnehin dorthin.
  behaelter.querySelector(vorlage ? '.hr-text' : '.hr-titel')?.focus();
}
