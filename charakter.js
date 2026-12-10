/* ============================================================
   ZONE „MEIN CHARAKTER“
   ============================================================

   Enthält drei Dinge in einer Ansicht:

     1. Den Baukasten (solange der Charakter nicht fertig ist)
     2. Den Spielbogen (Zähler, Fertigkeiten antippen zum Würfeln)
     3. Das Steigerungswerkzeug (nur wenn der Spielleiter es
        freigegeben hat)

   Ein Spieler sieht immer nur seinen eigenen Charakter.
   Der Spielleiter sieht alle — das steckt aber in sl.js.
   ============================================================ */

import { Charaktere, Notizbuch, Werkstatt } from './speicher.js';
import { $, sicher, status, sitzung, merkeAbo, wuerfelnMit, wuerfelnAktiv, nutzerTippt,
         merkeAenderung, hatOffeneAenderungen, verwirfAenderung, alleSpeichern } from './app.js';
import { druckeCharaktere } from './druckbogen.js';
import { ATTRIBUTE, FERTIGKEITEN, wertZeile, bindeHilfe, feldMitHilfe } from './daten/werte.js';

/* Ein einzeiliges Textfeld für feldMitHilfe. aria-label ersetzt das
   fehlende <label> (siehe feldMitHilfe in daten/werte.js). */
const textfeld = (feld, wert, beschriftung, platzhalter = '') =>
  `<input type="text" data-feld="${feld}" value="${sicher(wert || '')}" aria-label="${sicher(beschriftung)}"${platzhalter ? ` placeholder="${sicher(platzhalter)}"` : ''}>`;

/* ------------------------------------------------------------
   Stammdaten
   ------------------------------------------------------------ */

/* ATTRIBUTE und FERTIGKEITEN kommen aus daten/werte.js, damit
   Spielbogen und SL-Übersicht dieselbe Liste benutzen. */

/* Vorgaben aus dem Regelheft */
const START_ATTRIBUT   = 2;
const PUNKTE_ATTRIBUTE = 7;
const MAX_ATTRIBUT_START = 5;
const PUNKTE_FERTIGKEITEN = 10;
const MAX_FERTIGKEIT_START = 3;

/* Obergrenzen im laufenden Spiel (wie beim Steigern) */
const MAX_ATTRIBUT_SPIEL = 7;
const MAX_FERTIGKEIT_SPIEL = 5;

/* ------------------------------------------------------------
   Abgeleitete Werte
   ------------------------------------------------------------ */

const maxLp   = (c) => 10 + (c.attribute.koerper || 0) * 2 + (c.bonusLp || 0);
const maxStab = (c) => 10 + (c.attribute.wille || 0) * 2 + (c.bonusStab || 0);
const vert    = (c) => 10 + (c.attribute.geschick || 0) + (c.fertigkeiten.nahkampf || 0);

/* ------------------------------------------------------------
   Das Messgerät — ein rundes Druckmessgerät statt trockener
   Zahl für Lebenspunkte, Stabilität und Schicksal. Der
   Füllstand kommt über einen Kegelverlauf in CSS, siehe
   ".messgeraet" in stil.css.
   ------------------------------------------------------------ */
function gaugeKlasse(wert, max) {
  if (wert <= 0) return 'gefahr';
  if (wert <= Math.floor(max / 2)) return 'warnung';
  return 'ok';
}
function gaugePct(wert, max) {
  return Math.max(0, Math.min(100, Math.round((wert / max) * 100)));
}
function messgeraet(wert, max, mitKlasse = true) {
  const klasse = mitKlasse ? gaugeKlasse(wert, max) : '';
  return `
    <div class="messgeraet ${klasse}" style="--pct:${gaugePct(wert, max)}%">
      <div class="zeiger-zahl">${wert}<small>/ ${max}</small></div>
    </div>`;
}

/* ------------------------------------------------------------
   Zustand dieses Moduls
   ------------------------------------------------------------ */

let gid = null;
let meiner = null;         // mein Charakter oder null

/* „Werte ändern“ auf dem Spielbogen. Früher ging Ändern nur über
   den Baukasten, und der prüft die STARTpunkte (7 und 10): Nach
   der ersten Steigerung kam man dort nie wieder heraus, und
   „Fertig“ setzte LP und Stabilität auf voll zurück. Der
   Änderungsmodus erlaubt freie Korrekturen im Rahmen der
   Spielgrenzen und lässt LP und Stabilität in Ruhe. Gilt nur
   auf diesem Gerät und nur bis zum Neuladen. */
let anpassen = false;

/* Wessen Bogen wird gezeigt? Normalerweise der eigene. In der
   Spielersicht der SL (sitzung.vorschau, siehe app.js) der Bogen
   der gewählten Person, oder keiner („Allgemein“). */
const sichtUid = () => sitzung.vorschau ? sitzung.vorschau.uid : sitzung.nutzer.uid;
let aboBeenden = null;
let zeichnenAusstehend = false;

/* Wo der Charakter liegt:
     null        → in der Runde gid (Normalfall)
     '<cid>'     → in der eigenen Werkstatt (nutzer/{uid}/charaktere),
                   also ohne Runde. Dann gibt es kein Notizbuch und
                   keine Steigerung, beides hängt an einer Runde. */
let werkstattId = null;
const inWerkstatt = () => werkstattId !== null;

/* Das Notizbuch lebt bewusst NICHT im Charakterdokument (das
   dürfen alle in der Runde lesen), sondern in einer eigenen,
   wirklich geschützten Sammlung — siehe Notizbuch in speicher.js
   und firestore.rules. Deshalb eigener Entwurfszustand hier. */
let notizenText = '';
let notizenAboBeenden = null;

/**
 * Zeichnet nur, wenn der Nutzer gerade NICHT tippt.
 * Sonst wird gemerkt, dass etwas nachzuholen ist — und sobald
 * das Feld verlassen wird, holen wir es nach (siehe unten).
 *
 * Ohne diese Bremse zerstört jede Rückmeldung aus Firestore
 * das Feld, in das gerade geschrieben wird.
 */
function zeichnenSicher() {
  // Nicht neu zeichnen, solange getippt wird ODER es
  // ungespeicherte Änderungen gibt — sonst würde der Stand aus
  // der Datenbank die Arbeit des Nutzers überschreiben.
  // Das Notizbuch zählt mit — es hat einen eigenen Puffer
  // ('notizen'), sitzt aber in derselben Ansicht.
  if (nutzerTippt() || hatOffeneAenderungen('charakter') || hatOffeneAenderungen('notizen')) {
    zeichnenAusstehend = true;
    return;
  }
  zeichnenAusstehend = false;
  zeichnen();
}

/**
 * Meldet dem Änderungspuffer, dass etwas offen ist.
 * Beim Speichern wird der ganze Charakter in EINEM Vorgang
 * geschrieben — nicht Feld für Feld.
 */
function geaendert() {
  merkeAenderung('charakter', speichernAlles);
  aktualisiereSpeicherhinweis();
}

/** Schreibt den kompletten Charakter — ein Schreibvorgang */
async function speichernAlles() {
  if (!meiner) return;
  const { id, ...daten } = meiner;
  if (inWerkstatt()) await Werkstatt.aendern(sitzung.nutzer.uid, id, daten);
  else               await Charaktere.aendern(gid, id, daten);
  aktualisiereSpeicherhinweis();
  zeichnenSicher();
}

/** Färbt den Hinweis neben dem Speichern-Knopf */
function aktualisiereSpeicherhinweis() {
  const el = document.querySelector('#charakter-bereich .stand-text');
  if (!el) return;
  const offen = hatOffeneAenderungen('charakter') || hatOffeneAenderungen('notizen');
  el.textContent = offen ? 'Ungespeicherte Änderungen' : 'Alles gespeichert';
  el.classList.toggle('offen', offen);
}

/** Der Kopf mit dem Speichern-Knopf, in beiden Ansichten gleich */
function speichernKopf() {
  const offen = hatOffeneAenderungen('charakter') || hatOffeneAenderungen('notizen');
  return `
    <div class="speichern-oben">
      <button type="button" class="knopf knopf-haupt" id="btn-char-speichern">Speichern</button>
      <span class="stand-text ${offen ? 'offen' : ''}">
        ${offen ? 'Ungespeicherte Änderungen' : 'Alles gespeichert'}
      </span>
      <button type="button" class="knopf knopf-pdf" id="btn-char-pdf">Als PDF sichern</button>
    </div>`;
}

/** Meldet dem Änderungspuffer, dass das Notizbuch geändert
    wurde — eigener Eimer ('notizen'), weil es in eine andere
    Sammlung schreibt als der Rest des Charakterbogens. */
function notizenGeaendert() {
  merkeAenderung('notizen', async () => {
    await Notizbuch.speichern(gid, sitzung.nutzer.uid, notizenText);
  });
  aktualisiereSpeicherhinweis();
}

function bindeSpeichernKopf() {
  document.getElementById('btn-char-speichern')?.addEventListener('click', () => alleSpeichern());

  /* Gedruckt wird der Stand im Arbeitsspeicher, also genau das,
     was gerade auf dem Bildschirm steht, auch wenn es noch nicht
     gespeichert ist. Das eigene Notizbuch kommt mit: Es ist das
     PDF der Person selbst. In der Werkstatt gibt es keins. */
  document.getElementById('btn-char-pdf')?.addEventListener('click', () => {
    if (!meiner) return;
    druckeCharaktere([meiner], {
      notizbuecher: inWerkstatt() ? {} : { [meiner.id]: notizenText }
    });
  });
}

// Beim Verlassen eines Feldes nachholen, was übersprungen wurde.
// Das kleine Zeitfenster gibt dem Browser Gelegenheit, den Fokus
// auf das nächste Feld zu setzen — dann wird weiter gewartet.
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (zeichnenAusstehend && !nutzerTippt()) zeichnenSicher();
  }, 120);
});

export function beendeCharakter() {
  if (aboBeenden) { aboBeenden(); aboBeenden = null; }
  if (notizenAboBeenden) { notizenAboBeenden(); notizenAboBeenden = null; }
  meiner = null;
  notizenText = '';
  werkstattId = null;
  gid = null;
  // Abgebrochene Übernahme-Liste darf nicht in die nächste
  // Runde hineinzeichnen (siehe zeichneStart).
  startZaehler++;
}

/* Die Dokument-Ereignisse nur EINMAL binden. Früher kam bei
   jedem Rundenwechsel ein weiterer Zuhörer dazu, und nach drei
   Wechseln wurde dreimal gezeichnet. */
let ereignisseGebunden = false;
function ereignisseBinden() {
  if (ereignisseGebunden) return;
  ereignisseGebunden = true;

  // Wenn der Spielleiter die Steigerung freischaltet, neu zeichnen
  document.addEventListener('gruppe-geaendert', zeichnenSicher);

  // Der Würfeln-Schalter entscheidet, ob Würfeln-Knöpfe oder nur
  // der Bonus zu sehen sind — bei Änderung neu zeichnen.
  document.addEventListener('wuerfeln-umgeschaltet', zeichnenSicher);

  // Nach dem Speichern oder Verwerfen darf wieder gezeichnet werden
  document.addEventListener('gespeichert', () => zeichnenSicher());
  document.addEventListener('verworfen', () => { zeichnenAusstehend = false; zeichnen(); });
}

export function starteCharakter(gruppenId) {
  gid = gruppenId;
  werkstattId = null;

  aboBeenden = Charaktere.abonnieren(gid, (alle) => {
    meiner = sichtUid() ? (alle.find(c => c.besitzer === sichtUid()) || null) : null;
    zeichnenSicher();
  });
  merkeAbo(aboBeenden);

  // Die SL darf jedes Notizbuch lesen, in der Spielersicht also das
  // der gewählten Person. In „Allgemein“ gibt es keins.
  if (sichtUid()) {
    notizenAboBeenden = Notizbuch.abonnieren(gid, sichtUid(), (text) => {
      notizenText = text;
      zeichnenSicher();
    });
    merkeAbo(notizenAboBeenden);
  }

  ereignisseBinden();
}

/**
 * Öffnet einen Charakter aus der eigenen Werkstatt, also ohne
 * Runde. Derselbe Baukasten und Bogen wie in einer Runde, nur
 * ohne Notizbuch und Steigerung (beides gehört zu einer Runde).
 */
export function starteWerkstatt(charakterId) {
  gid = null;
  werkstattId = charakterId;
  meiner = null;
  $('charakter-bereich').innerHTML = '<p class="leise">Lade …</p>';

  aboBeenden = Werkstatt.abonnieren(sitzung.nutzer.uid, (alle) => {
    meiner = alle.find(c => c.id === werkstattId) || null;
    zeichnenSicher();
  });
  merkeAbo(aboBeenden);

  ereignisseBinden();
}

/** Legt einen leeren Charakter in der Werkstatt an, gibt die ID zurück */
export async function neuerWerkstattCharakter() {
  return Werkstatt.anlegen(sitzung.nutzer.uid, leer());
}

/* ------------------------------------------------------------
   Leerer Charakter
   ------------------------------------------------------------ */

function leer() {
  const attribute = {};
  Object.keys(ATTRIBUTE).forEach(k => attribute[k] = START_ATTRIBUT);
  const fertigkeiten = {};
  Object.keys(FERTIGKEITEN).forEach(k => fertigkeiten[k] = 0);

  return {
    besitzer: sitzung.nutzer.uid,
    name: '', attribute, fertigkeiten,
    staerken: ['', ''], makel: [''],
    hintergrund: '', anker: '', riss: '', ausruestung: '', geld: '',
    lp: 14, stab: 14, sp: 0,
    fp: 0, bonusLp: 0, bonusStab: 0,
    narben: [], tick: '',
    /* Wesen-Modul (Regelgruppe „Wesen“). Bei Menschen bleibt
       „wesen“ auf false und die vier Zeilen bleiben leer — dann
       verhält sich der Bogen exakt wie vorher. Alte Charaktere
       ohne diese Felder funktionieren weiter, weil überall mit
       (c.gabe || '') gelesen wird. */
    wesen: false, gabe: '', bann: '', zeichen: '', ventil: '',
    fertig: false
  };
}

/* ============================================================
   ZEICHNEN
   ============================================================ */

function zeichnen() {
  const behaelter = $('charakter-bereich');
  if (!behaelter) return;

  if (!meiner && inWerkstatt()) {
    behaelter.innerHTML = `
      <div class="karte">
        <div class="karte-kopf"><h2>Charakter nicht gefunden</h2></div>
        <p class="hinweis-schild">Dieser Charakter liegt nicht mehr in deiner Werkstatt. Über „Runde“ oben rechts geht es zurück zur Übersicht.</p>
      </div>`;
    return;
  }
  // Spielersicht der SL: nie den Start-Bildschirm zeigen, der
  // würde einen neuen Charakter auf den Namen der SL anlegen.
  if (!meiner && sitzung.vorschau) {
    behaelter.innerHTML = `
      <div class="karte">
        <div class="karte-kopf"><h2>${sitzung.vorschau.uid ? 'Noch kein Charakter' : 'Kein eigener Charakter'}</h2></div>
        <p class="hinweis-schild">${sitzung.vorschau.uid
          ? 'Diese Person hat in der Runde noch keinen Charakter angelegt. Sie sieht hier gerade den Start: einen neuen Charakter bauen oder einen aus ihrer Werkstatt übernehmen.'
          : 'In der allgemeinen Spielersicht gibt es keinen eigenen Bogen. Unten über „Andere Figur“ eine Figur wählen, um ihren Bogen so zu sehen, wie die Person ihn sieht.'}</p>
      </div>`;
    return;
  }
  if (!meiner) { zeichneStart(behaelter); return; }

  const kopf = inWerkstatt() ? werkstattHinweis() : '';
  if (!meiner.fertig) zeichneBaukasten(behaelter);
  else                zeichneSpielbogen(behaelter);
  if (kopf) behaelter.insertAdjacentHTML('afterbegin', kopf);
}

/** Kurzer Hinweis über dem Bogen, solange er in der Werkstatt liegt */
function werkstattHinweis() {
  return `
    <p class="hinweis-schild">Dieser Charakter liegt in deiner <b>Werkstatt</b>, noch ohne Runde.
    Sobald dich die Spielleitung eingeladen hat und du beigetreten bist, übernimmst du ihn dort unter „Mein Charakter“.</p>`;
}

/* ------------------------------------------------------------
   Noch kein Charakter (in einer Runde)
   ------------------------------------------------------------
   Hat der Spieler schon Charaktere in seiner Werkstatt gebaut,
   bietet die Ansicht an, einen davon zu übernehmen. Übernehmen
   heißt KOPIEREN: Der Werkstatt-Charakter bleibt als Vorlage
   liegen, die Runde bekommt ihre eigene Fassung. So kann derselbe
   Entwurf auch in einer zweiten Runde verwendet werden. */

// Zählt jeden Aufruf hoch. Kommt die (asynchrone) Werkstatt-Liste
// erst an, wenn längst etwas anderes gezeichnet wurde, verwirft
// sie sich selbst, statt fremden Inhalt zu überschreiben.
let startZaehler = 0;

function zeichneStart(behaelter) {
  const meinAufruf = ++startZaehler;

  behaelter.innerHTML = `
    <div class="karte">
      <div class="karte-kopf"><h2>Noch kein Charakter in dieser Runde</h2></div>
      <div id="werkstatt-auswahl"><p class="leise">Suche nach Charakteren in deiner Werkstatt …</p></div>
    </div>
    <div class="karte">
      <div class="karte-kopf"><h2>Neu anfangen</h2></div>
      <p>Ein Charakter ist in einer Viertelstunde fertig. Das Werkzeug rechnet alles mit,
      du musst nur entscheiden.</p>
      <button type="button" class="knopf knopf-haupt" id="btn-char-neu">Neuen Charakter anlegen</button>
    </div>`;

  $('btn-char-neu').addEventListener('click', async () => {
    $('btn-char-neu').disabled = true;
    await Charaktere.anlegen(gid, leer());
    // Das Abo zeichnet automatisch neu
  });

  werkstattAuswahlZeichnen(meinAufruf);
}

async function werkstattAuswahlZeichnen(meinAufruf) {
  let vorlagen = [];
  try {
    vorlagen = await Werkstatt.alle(sitzung.nutzer.uid);
  } catch (fehler) {
    console.warn('Werkstatt nicht lesbar:', fehler);
  }

  const ziel = $('werkstatt-auswahl');
  if (meinAufruf !== startZaehler || !ziel) return;   // inzwischen veraltet

  if (!vorlagen.length) {
    ziel.innerHTML = `<p class="hinweis-schild">Du hast noch keinen Charakter in deiner Werkstatt.
      Leg unten einen neuen an, direkt in dieser Runde.</p>`;
    return;
  }

  ziel.innerHTML = `
    <p>Du hast schon ${vorlagen.length === 1 ? 'einen Charakter' : vorlagen.length + ' Charaktere'} vorbereitet.
    Wähle, mit wem du in dieser Runde spielst:</p>
    <ul class="liste">
      ${vorlagen.map(v => `
        <li>
          <span style="flex:1"><b>${sicher(v.name || 'Ohne Namen')}</b><br>
            <span class="leise" style="font-size:13px">${v.fertig ? 'fertig' : 'noch im Bau'}${v.hintergrund ? ' · ' + sicher(v.hintergrund) : ''}</span></span>
          <button type="button" class="knopf knopf-haupt" data-uebernehmen="${sicher(v.id)}">Übernehmen</button>
        </li>`).join('')}
    </ul>
    <p class="hinweis-schild">Übernehmen legt eine Kopie in dieser Runde an. Die Fassung in deiner Werkstatt bleibt unverändert liegen.</p>`;

  ziel.querySelectorAll('[data-uebernehmen]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const vorlage = vorlagen.find(v => v.id === knopf.dataset.uebernehmen);
      if (!vorlage) return;
      ziel.querySelectorAll('button').forEach(b => b.disabled = true);

      // Verwaltungsfelder der Werkstatt nicht mitnehmen; die Runde
      // setzt ihre eigenen (angelegt, autorUid …).
      const { id, angelegt, geaendert, autorUid, autorName, ...daten } = vorlage;
      try {
        await Charaktere.anlegen(gid, {
          ...daten,
          besitzer: sitzung.nutzer.uid,   // die Regeln verlangen das
          ausWerkstatt: id
        });
        status('Charakter übernommen');
        // Das Abo auf die Runde zeichnet den Bogen automatisch
      } catch (fehler) {
        console.error(fehler);
        alert('Der Charakter konnte nicht übernommen werden.');
        ziel.querySelectorAll('button').forEach(b => b.disabled = false);
      }
    });
  });
}

/* ------------------------------------------------------------
   Der Baukasten
   ------------------------------------------------------------ */

function zeichneBaukasten(behaelter) {
  const c = meiner;

  const attributPunkte = Object.values(c.attribute)
    .reduce((s, w) => s + (w - START_ATTRIBUT), 0);
  const fertigkeitPunkte = Object.values(c.fertigkeiten)
    .reduce((s, w) => s + w, 0);

  const attributRest   = PUNKTE_ATTRIBUTE - attributPunkte;
  const fertigkeitRest = PUNKTE_FERTIGKEITEN - fertigkeitPunkte;

  const istWesen = !!c.wesen;

  /* Wer ein Wesen spielt, braucht drei der vier Zeilen ausgefüllt.
     Das Zeichen ist bewusst freiwillig: Manche Figuren haben eins,
     das erst im Spiel auffällt, und die Spielleitung darf es auch
     nachreichen. Gabe, Bann und Ventil dagegen greifen sofort in
     Regeln ein und müssen stehen. */
  const wesenFehlt = istWesen
    ? [!(c.gabe || '').trim()   ? 'die Gabe'   : null,
       !(c.bann || '').trim()   ? 'der Bann'   : null,
       !(c.ventil || '').trim() ? 'das Ventil' : null].filter(Boolean)
    : [];

  const fertigMoeglich = attributRest === 0 && fertigkeitRest === 0
    && c.name.trim() && wesenFehlt.length === 0;

  behaelter.innerHTML = `
    ${speichernKopf()}
    <div class="karte">
      <div class="karte-kopf">
        <h2>Schritt 1: Wer bist du?</h2>
      </div>
      <label class="feld">
        <span>Name</span>
        <input type="text" data-feld="name" value="${sicher(c.name)}" placeholder="z. B. Elsbeth Grothe">
      </label>
      <label class="feld">
        <span>Ein Satz, wer du bist</span>
        <input type="text" data-feld="hintergrund" value="${sicher(c.hintergrund)}"
          placeholder="Ehemalige Polizistin, entlassen, weil sie in die falsche Richtung ermittelt hat">
      </label>
    </div>

    <div class="bogen-gitter">
      <div class="karte">
        <div class="karte-kopf">
          <h2>Schritt 2: Attribute</h2>
          <span class="hinweis">Alle starten auf 2. Verteile 7 Punkte, höchstens bis 5.</span>
        </div>
        <div class="punkte-anzeige ${attributRest === 0 ? 'passt' : attributRest < 0 ? 'zuviel' : 'offen'}">
          <span class="zahl">${attributRest}</span>
          <span class="leise">${attributRest === 0 ? 'Punkte verteilt — passt' : attributRest > 0 ? 'Punkte übrig' : 'Punkte zu viel'}</span>
        </div>
        ${Object.entries(ATTRIBUTE).map(([k, bez]) => stufenZeile(
          k, bez, c.attribute[k], 1, MAX_ATTRIBUT_START, 'attribut', attributRest
        )).join('')}
      </div>

      <div class="karte">
        <div class="karte-kopf">
          <h2>Schritt 3: Fertigkeiten</h2>
          <span class="hinweis">Alle starten auf 0. Verteile 10 Punkte, höchstens bis 3.</span>
        </div>
        <div class="punkte-anzeige ${fertigkeitRest === 0 ? 'passt' : fertigkeitRest < 0 ? 'zuviel' : 'offen'}">
          <span class="zahl">${fertigkeitRest}</span>
          <span class="leise">${fertigkeitRest === 0 ? 'Punkte verteilt — passt' : fertigkeitRest > 0 ? 'Punkte übrig' : 'Punkte zu viel'}</span>
        </div>
        <p class="hinweis-schild">Eine 0 ist <b>kein Abzug</b> — du darfst alles versuchen, nur eben ohne Bonus.</p>
        ${Object.entries(FERTIGKEITEN).map(([k, bez]) => stufenZeile(
          k, bez, c.fertigkeiten[k], 0, MAX_FERTIGKEIT_START, 'fertigkeit', fertigkeitRest
        )).join('')}
      </div>
    </div>

    <div class="karte">
      <div class="karte-kopf">
        <h2>Schritt 4: Eigenschaften</h2>
        <span class="hinweis">${istWesen
          ? 'Eine Stärke, ein Makel — deine <b>Gabe</b> nimmt den Platz der zweiten Stärke ein, dein <b>Bann</b> kommt als zusätzlicher Makel dazu (Schritt 5).'
          : 'Zwei Stärken, ein Makel. Konkret formulieren: „Hat Medizin studiert“ statt „klug“. Ist eine Eigenschaft relevant, gibt sie Vorteil oder Nachteil.'}</span>
      </div>
      <label class="feld"><span>Stärke 1</span>
        <input type="text" data-feld="staerke0" value="${sicher(c.staerken[0] || '')}" placeholder="Zwölf Jahre bei der Kriminalpolizei"></label>
      ${istWesen ? '' : `
      <label class="feld"><span>Stärke 2</span>
        <input type="text" data-feld="staerke1" value="${sicher(c.staerken[1] || '')}" placeholder="Merkt sich jedes Gesicht"></label>
      <label class="feld"><span>Stärke 3 <span class="leise">— nur in Runden mit Wesen</span></span>
        <input type="text" data-feld="staerke2" value="${sicher(c.staerken[2] || '')}" placeholder="Leer lassen, wenn alle am Tisch Menschen sind"></label>`}
      <label class="feld feld-betont"><span>Makel</span>
        <input type="text" data-feld="makel0" value="${sicher(c.makel[0] || '')}" placeholder="Kann nicht aufhören, wenn sie einmal angefangen hat"></label>
      <p class="hinweis-schild">Wenn dein Makel dir einen Nachteil einbringt, bekommst du einen <b>Schicksalspunkt</b>.</p>
    </div>

    <!-- Schritt 5 — das Wesen-Modul. Die Karte steht immer da,
         auch für Menschen: Nur so bleibt die Schrittnummerierung
         stabil, egal wie der Schalter steht. -->
    <div class="karte">
      <div class="karte-kopf">
        <h2>Schritt 5: Mensch oder Wesen?</h2>
        <span class="schalter-text">Ich bin kein Mensch</span>
        <label class="schalter" title="Optionales Modul. Aus bedeutet: ganz normaler Mensch.">
          <input type="checkbox" id="schalter-wesen" ${istWesen ? 'checked' : ''}>
          <span class="lauf"><span class="griff"></span></span>
        </label>
      </div>
      ${istWesen ? `
      <p class="hinweis-schild">Vier Zeilen, sonst ändert sich nichts an deinem Bogen. Das <b>?</b> neben jeder Zeile erklärt sie mit Beispielen.</p>
      ${feldMitHilfe('gabe', 'Gabe (was du kannst und ein Mensch nicht)',
        textfeld('gabe', c.gabe, 'Gabe', 'Wer mich für ein Kind hält, unterschätzt mich'))}
      ${feldMitHilfe('bann', 'Bann (was du immer tun musst oder nie tun kannst)',
        textfeld('bann', c.bann, 'Bann', 'Bei Tage sehe ich nur Umrisse'), { betont: true })}
      ${feldMitHilfe('zeichen', 'Zeichen (woran man merkt, dass du kein Mensch bist)',
        textfeld('zeichen', c.zeichen, 'Zeichen', 'Ich werde nicht älter'))}
      ${feldMitHilfe('ventil', 'Ventil (was du zur Erholung tun musst)',
        textfeld('ventil', c.ventil, 'Ventil', 'Eine Nacht durch den Wald laufen'))}
      <p class="warnschild">Ein Satz pro Zeile, und die Gabe kostet immer etwas. Gaben geben <b>nie</b> einen Zahlenbonus. Sie erlauben etwas oder geben Vorteil.</p>
      <p class="hinweis-schild">Als Wesen hast du <b>keinen Anker</b>: Dein Ventil tritt an seine Stelle. Schlaf, Ruhe und ein abgeschlossenes Abenteuer bringen dir keine Stabilität. Nur das Ventil, 1W6 einmal pro Spielabend.</p>
      ` : `
      <p class="hinweis-schild">Alles aus? Dann bist du ein Mensch und darfst überall hin, wo Tageslicht, Einladungen und Behörden sind. In einer Runde voller Wesen ist das mehr wert, als es klingt.</p>`}
    </div>

    <div class="karte">
      <div class="karte-kopf">
        <h2>${istWesen ? 'Schritt 6: Riss und Ausrüstung' : 'Schritt 6: Anker und Riss'}</h2>
        <span class="hinweis">${istWesen
          ? 'Den Anker hast du als Wesen nicht, dafür steht oben dein Ventil. Der Riss ist die Zeile, mit der die SL am meisten anfangen kann.'
          : 'Die zwei Zeilen, mit denen die SL am meisten anfangen kann. Das <b>?</b> erklärt sie mit Beispielen.'}</span>
      </div>
      ${istWesen ? '' : feldMitHilfe('anker', 'Anker (was dir Halt gibt)',
        textfeld('anker', c.anker, 'Anker', 'Ihre Schwester, die noch immer zu ihr hält'))}
      ${feldMitHilfe('riss', 'Riss (welches Problem in deinem Leben offen ist)',
        textfeld('riss', c.riss, 'Riss', 'Der Fall, wegen dem sie gehen musste, ist nicht abgeschlossen'))}
      <label class="feld"><span>Ausrüstung — Waffe, Werkzeug, drei besondere Gegenstände</span>
        <textarea data-feld="ausruestung" rows="3">${sicher(c.ausruestung)}</textarea></label>
      <label class="feld"><span>Geld (wenn eure Welt Münzen hat, sonst arm, kommt zurecht oder reich)</span>
        <input type="text" data-feld="geld" value="${sicher(c.geld || '')}" placeholder="z. B. 7 Nieten"></label>
    </div>

    <div class="karte">
      <div class="karte-kopf"><h2>Deine Werte</h2></div>
      <div class="werte-gitter">
        <div class="wert-kachel"><span>Lebenspunkte</span><b>${maxLp(c)}</b></div>
        <div class="wert-kachel"><span>Stabilität</span><b>${maxStab(c)}</b></div>
        <div class="wert-kachel"><span>Verteidigung</span><b>${vert(c)}</b></div>
      </div>
      <button type="button" class="knopf knopf-haupt" id="btn-fertig" ${fertigMoeglich ? '' : 'disabled'} style="width:100%">
        ${fertigMoeglich ? 'Fertig — ab ins Spiel' : 'Noch nicht fertig'}
      </button>
      ${fertigMoeglich ? '' : '<p class="warnschild" style="margin-top:8px">Es fehlt noch: '
        + [ !c.name.trim() ? 'ein Name' : null,
            attributRest !== 0 ? 'die Attributspunkte' : null,
            fertigkeitRest !== 0 ? 'die Fertigkeitspunkte' : null,
            ...wesenFehlt
          ].filter(Boolean).join(', ') + '.</p>'}
    </div>
  `;

  bindeSpeichernKopf();
  bindeFelder(behaelter);
  bindeStufen(behaelter);
  bindeHilfe(behaelter);

  /* Der Wesen-Schalter zeichnet neu, weil er die Eigenschaftskarte
     umbaut (Stärke 2 verschwindet, Gabe und Bann treten an ihre
     Stelle). Eingetragene Zeilen bleiben dabei im Charakter
     stehen: Wer versehentlich umschaltet, verliert nichts. */
  $('schalter-wesen')?.addEventListener('change', (e) => {
    meiner.wesen = e.target.checked;
    if (meiner.wesen) {
      /* Die zweite und dritte Stärke weichen der Gabe — der Text
         wandert nicht mit, aber er geht auch nicht verloren, falls
         der Schalter gleich wieder zurückgestellt wird. */
      meiner.staerken = [meiner.staerken[0] || '', meiner.staerken[1] || '', meiner.staerken[2] || ''];
    }
    geaendert();
    zeichnen();
  });

  $('btn-fertig')?.addEventListener('click', async () => {
    meiner.fertig = true;
    /* Neu gebaut: mit vollen Werten ins Spiel. Kommt die Figur aus
       dem Spiel zurück in den Baukasten (warFertig), bleiben ihre
       aktuellen Wunden stehen, nur gedeckelt auf das neue Maximum. */
    if (meiner.warFertig) {
      meiner.lp = Math.min(meiner.lp ?? maxLp(meiner), maxLp(meiner));
      meiner.stab = Math.min(meiner.stab ?? maxStab(meiner), maxStab(meiner));
    } else {
      meiner.lp = maxLp(meiner);
      meiner.stab = maxStab(meiner);
    }
    geaendert();
    await alleSpeichern();   // hier lohnt sich das sofortige Schreiben
  });
}

/** Eine Zeile mit Minus, Wert, Plus */
function stufenZeile(schluessel, bezeichnung, wert, min, max, art, rest) {
  const runterAus = wert <= min;
  const hochAus   = wert >= max || rest <= 0;
  return `
    <div class="stufen-zeile">
      <span class="bez">${bezeichnung}</span>
      <button type="button" data-stufe="${art}:${schluessel}:-1" ${runterAus ? 'disabled' : ''}>−</button>
      <span class="stand">${wert}</span>
      <button type="button" data-stufe="${art}:${schluessel}:1" ${hochAus ? 'disabled' : ''}>+</button>
    </div>`;
}

function bindeStufen(behaelter) {
  behaelter.querySelectorAll('[data-stufe]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const [art, schluessel, richtung] = knopf.dataset.stufe.split(':');
      const ziel = art === 'attribut' ? meiner.attribute : meiner.fertigkeiten;
      ziel[schluessel] += parseInt(richtung, 10);

      geaendert();
      zeichnen();   // sofort neu zeichnen, damit die Punkte stimmen
    });
  });
}

/** Textfelder an den Charakter binden */
function bindeFelder(behaelter) {
  behaelter.querySelectorAll('[data-feld]').forEach(el => {

    const uebernehmen = () => {
      const feld = el.dataset.feld;

      if (feld.startsWith('staerke')) {
        meiner.staerken[parseInt(feld.slice(7), 10)] = el.value;
      } else if (feld.startsWith('makel')) {
        meiner.makel[parseInt(feld.slice(5), 10)] = el.value;
      } else {
        meiner[feld] = el.value;
      }
      geaendert();
    };

    // Nur in den Arbeitsspeicher übernehmen. Geschrieben wird
    // erst beim Druck auf Speichern.
    el.addEventListener('input', uebernehmen);
  });
}

/* ------------------------------------------------------------
   Der Spielbogen
   ------------------------------------------------------------ */

function zeichneSpielbogen(behaelter) {
  const c = meiner;
  const lpMax = maxLp(c), stabMax = maxStab(c);
  const angeschlagen = c.lp <= Math.floor(lpMax / 2);
  const erschuettert = c.stab <= Math.floor(stabMax / 2);
  const wuerfelt = wuerfelnAktiv();

  const lpZustand = c.lp <= 0
    ? '<span class="zustand gefahr">AM BODEN</span>'
    : angeschlagen ? '<span class="zustand warnung">angeschlagen</span>'
                   : '<span class="zustand ok">unversehrt</span>';

  const stabZustand = c.stab <= 0
    ? '<span class="zustand gefahr">GEBROCHEN</span>'
    : erschuettert ? '<span class="zustand warnung">erschüttert</span>'
                   : '<span class="zustand ok">gefasst</span>';

  const darfSteigern = sitzung.gruppe?.freigaben?.steigern || c.steigernFrei;

  const istWesen = !!c.wesen;

  /* Bei einem Wesen bricht nicht der Mensch zusammen, sondern
     seine Natur übernimmt — wer entscheidet, bleibt aber gleich:
     der Spieler. Nur die Formulierung ändert sich. */
  const erschuettertText = istWesen
    ? 'Erschüttert: Nachteil auf alles mit Wille oder Wahrnehmung. Deine Natur fährt mit — spiel ihren Tick, nicht deinen.'
    : 'Erschüttert: Nachteil auf alles mit Wille oder Wahrnehmung. Spiel deinen Tick.';
  const gebrochenText = istWesen
    ? '<b>Gebrochen — sie übernimmt.</b> Wie sie übernimmt, entscheidest du selbst. Bis zum Ende der Szene.'
    : '<b>Gebrochen.</b> Du entscheidest selbst, wie dein Charakter bricht — fliehen, erstarren, zusammenbrechen. Bis zum Ende der Szene.';

  behaelter.innerHTML = `
    ${speichernKopf()}
    <!-- Sprungleiste: Der Bogen ist am Handy sehr lang. Mitten in
         der Szene soll man mit einem Tipp bei den Fertigkeiten oder
         im Notizbuch sein, ohne zu scrollen. -->
    <div class="sprungleiste" role="navigation" aria-label="Charakterbogen">
      <a href="#bogen-zustand">Zustand</a>
      <a href="#bogen-attribute">Attribute</a>
      <a href="#bogen-fertigkeiten">Fertigkeiten</a>
      <a href="#bogen-eigenschaften">Eigenschaften</a>
      ${inWerkstatt() ? '' : '<a href="#bogen-notizbuch">Notizbuch</a>'}
      <a href="#bogen-anker">${istWesen ? 'Natur und Ausrüstung' : 'Anker und Ausrüstung'}</a>
      ${inWerkstatt() ? '' : '<a href="#bogen-fortschritt">Fortschritt</a>'}
    </div>
    <div class="karte" id="bogen-zustand">
      <div class="karte-kopf">
        <h2>${sicher(c.name)}</h2>
        <button type="button" class="knopf-klein ${anpassen ? 'knopf-haupt' : ''}" id="btn-anpassen">
          ${anpassen ? 'Fertig mit Ändern' : 'Werte ändern'}</button>
        ${c.hintergrund && !anpassen ? `<span class="hinweis">${sicher(c.hintergrund)}</span>` : ''}
      </div>
      ${anpassen ? `
      <p class="hinweis-schild">Änderungsmodus: Alles auf dem Bogen lässt sich jetzt direkt ändern. Gespeichert wird wie immer über „Speichern“ oben.</p>
      <label class="feld"><span>Name</span>
        <input type="text" data-feld="name" value="${sicher(c.name)}"></label>
      <label class="feld"><span>Ein Satz, wer du bist</span>
        <input type="text" data-feld="hintergrund" value="${sicher(c.hintergrund)}"></label>` : ''}

      <div class="zaehler">
        <span class="titel">Lebenspunkte</span>
        <button type="button" data-zaehler="lp:-1" aria-label="Lebenspunkte minus 1">−</button>
        <button type="button" class="messgeraet-knopf" data-direkt="lp" aria-label="Lebenspunkte direkt eingeben">${messgeraet(c.lp, lpMax)}</button>
        <button type="button" data-zaehler="lp:1">+</button>
        ${lpZustand}
      </div>
      <div class="zaehler">
        <span class="titel">Stabilität</span>
        <button type="button" data-zaehler="stab:-1" aria-label="Stabilität minus 1">−</button>
        <button type="button" class="messgeraet-knopf" data-direkt="stab" aria-label="Stabilität direkt eingeben">${messgeraet(c.stab, stabMax)}</button>
        <button type="button" data-zaehler="stab:1">+</button>
        ${stabZustand}
      </div>
      <div class="zaehler">
        <span class="titel">Schicksal</span>
        <button type="button" data-zaehler="sp:-1" aria-label="Schicksal minus 1">−</button>
        <button type="button" class="messgeraet-knopf" data-direkt="sp" aria-label="Schicksal direkt eingeben">${messgeraet(c.sp, 3, false)}</button>
        <button type="button" data-zaehler="sp:1">+</button>
        <span class="leise" style="font-size:13px">Makel greift → +1</span>
      </div>

      <p class="leise" style="font-size:13px;margin:0 0 10px">− und + ändern um 1. Für mehr Schaden auf einmal die Anzeige antippen und den neuen Wert eingeben.</p>
      ${angeschlagen && c.lp > 0 ? '<p class="warnschild">Angeschlagen: Nachteil auf alles mit Körper oder Geschick.</p>' : ''}
      ${c.lp <= 0 && istWesen ? '<p class="warnschild kritisch"><b>Am Boden.</b> Wirst du jetzt erneut getroffen, stirbst du nicht — du <b>erlischst</b>: raus aus der Szene, für alle Anwesenden tot, und Stunden später wach. Das kostet 1W6 Stabilität und hinterlässt eine Spur.</p>' : ''}
      ${erschuettert && c.stab > 0 ? `<p class="warnschild">${erschuettertText}</p>` : ''}
      ${c.stab <= 0 ? `<p class="warnschild kritisch">${gebrochenText}</p>` : ''}
    </div>

    <div class="bogen-gitter">
      <div class="karte" id="bogen-attribute">
        <div class="karte-kopf">
          <h2>Attribute</h2>
          <span class="hinweis">Was deine Figur von Natur aus mitbringt. Das <b>?</b> erklärt jeden Wert.</span>
        </div>
        ${Object.entries(ATTRIBUTE).map(([k, bez]) =>
          wertZeile(k, bez, wertRechts('attribut', k, c.attribute[k], 1, MAX_ATTRIBUT_SPIEL, wuerfelt))
        ).join('')}
        <div class="werte-gitter" style="margin-top:12px">
          <div class="wert-kachel"><span>Verteidigung</span><b>${vert(c)}</b></div>
          <div class="wert-kachel"><span>Max. LP</span><b>${lpMax}</b></div>
          <div class="wert-kachel"><span>Max. Stabilität</span><b>${stabMax}</b></div>
        </div>
      </div>

      <div class="karte" id="bogen-fertigkeiten">
        <div class="karte-kopf">
          <h2>Fertigkeiten</h2>
          <span class="hinweis">Alle fünfzehn. Eine 0 ist kein Abzug, du darfst alles versuchen. Welches Attribut dazukommt, sagt die SL je nach Lage.</span>
        </div>
        ${Object.entries(FERTIGKEITEN).map(([k, bez]) =>
          wertZeile(k, bez, wertRechts('fertigkeit', k, c.fertigkeiten[k] || 0, 0, MAX_FERTIGKEIT_SPIEL, false),
            { gedimmt: !anpassen && !(c.fertigkeiten[k] > 0) })
        ).join('')}
      </div>

      <div class="karte" id="bogen-eigenschaften">
        <div class="karte-kopf"><h2>Eigenschaften</h2></div>
        ${anpassen ? eigenschaftenFelder(c, istWesen) : ''}
        <ul class="liste" ${anpassen ? 'hidden' : ''}>
          ${c.staerken.slice(0, istWesen ? 1 : 3).filter(Boolean).map(s => `<li><span style="flex:1">${sicher(s)}</span><span class="marke ort">Stärke</span></li>`).join('')}
          ${istWesen && (c.gabe || '').trim() ? `<li><span style="flex:1">${sicher(c.gabe)}</span><span class="marke indiz">Gabe</span></li>` : ''}
          ${c.makel.filter(Boolean).map(m => `<li><span style="flex:1">${sicher(m)}</span><span class="marke sl">Makel</span></li>`).join('')}
          ${istWesen && (c.bann || '').trim() ? `<li><span style="flex:1">${sicher(c.bann)}</span><span class="marke sl">Bann</span></li>` : ''}
          ${istWesen && (c.zeichen || '').trim() ? `<li><span style="flex:1">${sicher(c.zeichen)}</span><span class="marke nsc">Zeichen</span></li>` : ''}
          ${(c.narben || []).map(n => `<li><span style="flex:1">${sicher(n)}</span><span class="marke sl">Narbe</span></li>`).join('')}
        </ul>
        ${anpassen && (c.narben || []).length ? `
        <ul class="liste">
          ${c.narben.map((n, i) => `<li><span style="flex:1;min-width:0">${sicher(n)}</span><span class="marke sl">Narbe</span>
            <button type="button" class="loeschen" data-narbe-weg="${i}" title="Narbe entfernen">×</button></li>`).join('')}
        </ul>` : ''}
        <div class="zeile-eingabe" style="margin-top:12px">
          <input type="text" id="narbe-eingabe" placeholder="Neue Narbe (Körper oder Seele)">
          <button type="button" class="knopf-klein" id="btn-narbe">Hinzufügen</button>
        </div>
        <p class="hinweis-schild">Narben entstehen, wenn du am Boden lagst oder gebrochen warst. Du formulierst sie selbst.${istWesen ? ' Dein <b>Bann</b> dagegen bleibt für immer — er wird nie überwunden.' : ''}</p>
      </div>

      ${inWerkstatt() ? '' : `
      <div class="karte" id="bogen-notizbuch">
        <div class="karte-kopf"><h2>Notizbuch</h2>
          <span class="hinweis">Nur du und deine Spielleitung sehen das. Verdächtige, Gedächtnisstützen, was dein Charakter denkt.</span></div>
        <div class="notizbuch-umriss">
          <textarea class="notizbuch-feld" data-notizbuch rows="8" ${sitzung.vorschau ? 'readonly' : ''}
            placeholder="${sitzung.vorschau ? 'Noch nichts notiert.' : 'Verdacht: der Hausmeister hat gelogen …'}">${sicher(notizenText)}</textarea>
        </div>
      </div>`}

      <div class="karte karte-breit" id="bogen-anker">
        <div class="karte-kopf"><h2>${istWesen ? 'Natur, Riss, Ausrüstung' : 'Anker, Riss, Ausrüstung'}</h2></div>
        ${istWesen ? `
        ${feldMitHilfe('gabe', 'Gabe', textfeld('gabe', c.gabe, 'Gabe'))}
        ${feldMitHilfe('bann', 'Bann', textfeld('bann', c.bann, 'Bann'), { betont: true })}
        ${feldMitHilfe('zeichen', 'Zeichen', textfeld('zeichen', c.zeichen, 'Zeichen'))}
        ${feldMitHilfe('ventil', 'Ventil (was du zur Erholung tun musst)', textfeld('ventil', c.ventil, 'Ventil'))}` : `
        ${feldMitHilfe('anker', 'Anker (was dir Halt gibt)', textfeld('anker', c.anker, 'Anker'))}`}
        ${feldMitHilfe('riss', 'Riss (welches Problem offen ist)', textfeld('riss', c.riss, 'Riss'))}
        <label class="feld"><span>Ausrüstung (sechs Dinge am Körper)</span><textarea data-feld="ausruestung" rows="3">${sicher(c.ausruestung)}</textarea></label>
        <label class="feld"><span>Geld</span><input type="text" data-feld="geld" value="${sicher(c.geld || '')}" placeholder="z. B. 3 Räder, 4 Nieten"></label>
        ${istWesen
          ? `<p class="warnschild">Schlaf, Ruhe und ein abgeschlossenes Abenteuer geben dir <b>keine</b> Stabilität zurück. Nur dein Ventil: <b>${sicher((c.ventil || '').trim() || 'noch nicht festgelegt')}</b>, 1W6 einmal pro Spielabend.</p>`
          : '<p class="hinweis-schild">Zeit mit dem Anker gibt 1W6 Stabilität zurück, einmal pro Spielabend.</p>'}
      </div>
    </div>

    ${inWerkstatt() ? '' : steigerungsKarte(c, darfSteigern)}

    ${anpassen ? `
    <div class="karte karte-breit">
      <div class="karte-kopf"><h2>Ganz neu aufbauen</h2>
        <span class="hinweis">Zurück in den Baukasten, z. B. um Mensch oder Wesen umzustellen. Der Baukasten prüft die Startpunkte (7 und 10). Nach Steigerungen passt das nicht mehr, dann besser hier im Änderungsmodus bleiben.</span></div>
      <button type="button" class="knopf" id="btn-baukasten">In den Baukasten</button>
    </div>` : ''}
  `;

  bindeSpeichernKopf();
  bindeFelder(behaelter);
  bindeZaehler(behaelter);
  bindeWuerfe(behaelter);
  bindeNotizbuch(behaelter);
  bindeSteigerung(behaelter, darfSteigern);
  bindeHilfe(behaelter);
  bindeAnpassen(behaelter);

  behaelter.querySelectorAll('.sprungleiste a').forEach(a => a.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  $('btn-anpassen')?.addEventListener('click', () => {
    anpassen = !anpassen;
    zeichnen();
  });

  $('btn-baukasten')?.addEventListener('click', async () => {
    if (!confirm('Zurück in den Baukasten? Deine Werte bleiben erhalten, aber du musst dort wieder auf „Fertig“ tippen.')) return;
    anpassen = false;
    meiner.fertig = false;
    meiner.warFertig = true;
    geaendert();
    await alleSpeichern();
  });

  $('btn-narbe')?.addEventListener('click', async () => {
    const wert = $('narbe-eingabe').value.trim();
    if (!wert) return;
    meiner.narben = [...(meiner.narben || []), wert];
    geaendert();
    zeichnen();
  });
}

/** Das Notizbuch schreibt nur in den lokalen Entwurf
    (notizenText) — geschrieben wird wie überall erst über den
    Speichern-Knopf bzw. den gemeinsamen Änderungspuffer. */
function bindeNotizbuch(behaelter) {
  const feld = behaelter.querySelector('[data-notizbuch]');
  if (!feld) return;
  // In der Spielersicht nur lesen: Das Notizbuch darf laut
  // firestore.rules ohnehin nur die Person selbst schreiben.
  if (sitzung.vorschau) return;
  feld.addEventListener('input', () => {
    notizenText = feld.value;
    notizenGeaendert();
  });
}

/** Rechte Seite einer Wertzeile: im Änderungsmodus Minus/Plus,
    sonst die Zahl (bei Attributen mit Würfeln-Knopf, wenn das
    Würfeln in der App eingeschaltet ist). */
function wertRechts(art, schluessel, wert, min, max, wuerfelt) {
  if (anpassen) {
    return `
      <button type="button" class="stufe" data-anpassen="${art}:${schluessel}:-1" ${wert <= min ? 'disabled' : ''} aria-label="weniger">−</button>
      <span class="stand">${wert}</span>
      <button type="button" class="stufe" data-anpassen="${art}:${schluessel}:1" ${wert >= max ? 'disabled' : ''} aria-label="mehr">+</button>`;
  }
  return `
    ${wuerfelt ? `<button type="button" class="knopf-klein" data-wurf="attribut:${schluessel}">Würfeln</button>` : ''}
    <span class="stand">${wert}</span>`;
}

/** Stärken, Makel und Wesen-Zeilen als Eingabefelder. bindeFelder
    übernimmt staerkeN und makelN schon aus dem Baukasten. Eine
    leere Zeile am Ende, damit man etwas dazuschreiben kann. */
function eigenschaftenFelder(c, istWesen) {
  const staerken = [...(c.staerken || [])];
  const sichtbar = istWesen ? 1 : 3;
  while (staerken.length < sichtbar) staerken.push('');
  // Nicht filtern: Die Nummer im Feldnamen muss zur Stelle im
  // gespeicherten Feld passen, sonst überschreibt man den falschen.
  const makel = [...(c.makel || [])];
  if (!makel.length || (makel[makel.length - 1] || '').trim()) makel.push('');
  return `
    ${staerken.map((st, i) => `<label class="feld"><span>Stärke ${i + 1}</span>
      <input type="text" data-feld="staerke${i}" value="${sicher(st)}"></label>`).join('')}
    ${makel.map((m, i) => `<label class="feld feld-betont"><span>Makel ${i + 1}${i === makel.length - 1 ? ' (neu, leer lassen wenn keiner)' : ''}</span>
      <input type="text" data-feld="makel${i}" value="${sicher(m)}"></label>`).join('')}`;
}

function bindeAnpassen(behaelter) {
  behaelter.querySelectorAll('[data-anpassen]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const [art, schluessel, schritt] = knopf.dataset.anpassen.split(':');
      const ziel = art === 'attribut' ? meiner.attribute : meiner.fertigkeiten;
      const [min, max] = art === 'attribut' ? [1, MAX_ATTRIBUT_SPIEL] : [0, MAX_FERTIGKEIT_SPIEL];
      ziel[schluessel] = Math.max(min, Math.min(max, (ziel[schluessel] || 0) + parseInt(schritt, 10)));
      // Sinkt Körper oder Wille, darf LP/Stabilität nicht über dem
      // neuen Maximum stehen bleiben.
      meiner.lp = Math.min(meiner.lp, maxLp(meiner));
      meiner.stab = Math.min(meiner.stab, maxStab(meiner));
      geaendert();
      zeichnen();
    });
  });

  // Achtung: data-narbe-weg landet als dataset.narbeWeg
  behaelter.querySelectorAll('[data-narbe-weg]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const i = parseInt(knopf.dataset.narbeWeg, 10);
      meiner.narben = (meiner.narben || []).filter((_, j) => j !== i);
      geaendert();
      zeichnen();
    });
  });

  // Messgerät antippen: Wert direkt eingeben, z. B. nach 7 Schaden
  // nicht siebenmal auf Minus tippen müssen.
  behaelter.querySelectorAll('[data-direkt]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      const feld = knopf.dataset.direkt;
      const max = { lp: maxLp(meiner), stab: maxStab(meiner), sp: 3 }[feld];
      const name = { lp: 'Lebenspunkte', stab: 'Stabilität', sp: 'Schicksal' }[feld];
      const eingabe = prompt(`${name}: neuer Wert (0 bis ${max})`, meiner[feld] ?? 0);
      if (eingabe === null || eingabe.trim() === '') return;
      const zahl = parseInt(eingabe, 10);
      if (Number.isNaN(zahl)) return;
      meiner[feld] = Math.max(0, Math.min(max, zahl));
      geaendert();
      zeichnen();
    });
  });
}

/* ------------------------------------------------------------
   Steigerung
   ------------------------------------------------------------ */

/** Was kostet der nächste Punkt? Werte aus dem Regelheft. */
function kostenAttribut(aktuell) { return aktuell < 5 ? 6 : 10; }
function kostenFertigkeit(aktuell) { return aktuell < 3 ? 2 : 4; }

function steigerungsKarte(c, darfSteigern) {
  if (!darfSteigern) {
    return `
      <div class="karte karte-breit" id="bogen-fortschritt">
        <div class="karte-kopf"><h2>Fortschritt</h2></div>
        <div class="punkte-anzeige offen">
          <span class="zahl">${c.fp || 0}</span><span class="leise">Fortschrittspunkte gesammelt</span>
        </div>
        <p class="hinweis-schild">Der Spielleiter schaltet das Steigern frei, wenn ihr eine Sitzung abgeschlossen habt.
        Bis dahin sammeln sich die Punkte einfach an.</p>
      </div>`;
  }

  const fp = c.fp || 0;

  return `
    <div class="karte karte-breit" id="bogen-fortschritt">
      <div class="karte-kopf">
        <h2>Fortschritt — freigeschaltet</h2>
        <span class="hinweis">Du kannst nur verbessern, was du im Spiel benutzt oder geübt hast. Ein Satz Begründung reicht dem Spielleiter.</span>
      </div>
      <div class="punkte-anzeige ${fp > 0 ? 'offen' : 'passt'}">
        <span class="zahl">${fp}</span><span class="leise">Fortschrittspunkte</span>
      </div>

      <div class="bogen-gitter gitter-drei">
        <div>
          <h3 class="unter" style="font-size:15px;margin-top:0">Attribute (max. 7)</h3>
          ${Object.entries(ATTRIBUTE).map(([k, bez]) => {
            const wert = c.attribute[k], kosten = kostenAttribut(wert);
            return `<div class="stufen-zeile">
              <span class="bez">${bez}</span>
              <span class="stand">${wert}</span>
              <span class="kosten">${wert >= 7 ? 'max' : kosten + ' FP'}</span>
              <button type="button" data-steigern="attribut:${k}:${kosten}" ${wert >= 7 || fp < kosten ? 'disabled' : ''}>+</button>
            </div>`;
          }).join('')}
        </div>

        <div>
          <h3 class="unter" style="font-size:15px;margin-top:0">Fertigkeiten (max. 5)</h3>
          ${Object.entries(FERTIGKEITEN).map(([k, bez]) => {
            const wert = c.fertigkeiten[k], kosten = kostenFertigkeit(wert);
            return `<div class="stufen-zeile">
              <span class="bez">${bez}</span>
              <span class="stand">${wert}</span>
              <span class="kosten">${wert >= 5 ? 'max' : kosten + ' FP'}</span>
              <button type="button" data-steigern="fertigkeit:${k}:${kosten}" ${wert >= 5 || fp < kosten ? 'disabled' : ''}>+</button>
            </div>`;
          }).join('')}
        </div>

        <div>
          <h3 class="unter" style="font-size:15px;margin-top:0">Sonstiges</h3>
          <div class="stufen-zeile">
            <span class="bez">+3 maximale Lebenspunkte</span>
            <span class="kosten">3 FP</span>
            <button type="button" data-steigern="lp::3" ${fp < 3 ? 'disabled' : ''}>+</button>
          </div>
          <div class="stufen-zeile">
            <span class="bez">+3 maximale Stabilität</span>
            <span class="kosten">3 FP</span>
            <button type="button" data-steigern="stab::3" ${fp < 3 ? 'disabled' : ''}>+</button>
          </div>
          <div class="stufen-zeile">
            <span class="bez">Neue Stärke</span>
            <span class="kosten">4 FP</span>
            <button type="button" data-steigern="staerke::4" ${fp < 4 ? 'disabled' : ''}>+</button>
          </div>
        </div>
      </div>
    </div>`;
}

function bindeSteigerung(behaelter, darfSteigern) {
  if (!darfSteigern) return;

  behaelter.querySelectorAll('[data-steigern]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const [art, schluessel, kostenText] = knopf.dataset.steigern.split(':');
      const kosten = parseInt(kostenText, 10);
      if ((meiner.fp || 0) < kosten) return;

      const aenderung = { fp: (meiner.fp || 0) - kosten };

      if (art === 'attribut') {
        meiner.attribute[schluessel]++;
        aenderung.attribute = meiner.attribute;
      } else if (art === 'fertigkeit') {
        meiner.fertigkeiten[schluessel]++;
        aenderung.fertigkeiten = meiner.fertigkeiten;
      } else if (art === 'lp') {
        meiner.bonusLp = (meiner.bonusLp || 0) + 3;
        aenderung.bonusLp = meiner.bonusLp;
      } else if (art === 'stab') {
        meiner.bonusStab = (meiner.bonusStab || 0) + 3;
        aenderung.bonusStab = meiner.bonusStab;
      } else if (art === 'staerke') {
        const text = prompt('Neue Stärke — was hat dein Charakter im Spiel gelernt?');
        if (!text || !text.trim()) return;
        meiner.staerken = [...meiner.staerken, text.trim()];
        aenderung.staerken = meiner.staerken;
      }

      meiner.fp = aenderung.fp;
      geaendert();
      zeichnen();
      status('gesteigert — nicht vergessen zu speichern');
    });
  });
}

/* ------------------------------------------------------------
   Zähler und Würfe
   ------------------------------------------------------------ */

function bindeZaehler(behaelter) {
  behaelter.querySelectorAll('[data-zaehler]').forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const [feld, schritt] = knopf.dataset.zaehler.split(':');
      const grenzen = {
        lp:   [0, maxLp(meiner)],
        stab: [0, maxStab(meiner)],
        sp:   [0, 3]
      }[feld];

      const neu = Math.max(grenzen[0], Math.min(grenzen[1], meiner[feld] + parseInt(schritt, 10)));
      meiner[feld] = neu;
      geaendert();
      zeichnen();
    });
  });
}

/* Nur Attribute lassen sich per Antippen würfeln — eindeutig,
   weil ein Attribut allein steht. Bei Fertigkeiten wäre das
   Attribut dazu situationsabhängig (siehe Regeln), ein fest
   verdrahteter Würfeln-Knopf würde also eher verwirren als
   helfen. Der Bogen bietet hier bewusst nur Orientierung. */
function bindeWuerfe(behaelter) {
  behaelter.querySelectorAll('[data-wurf]').forEach(el => {
    el.addEventListener('click', () => {
      const [, schluessel] = el.dataset.wurf.split(':');
      wuerfelnMit(meiner.attribute[schluessel], ATTRIBUTE[schluessel]);
    });
  });
}

/* ------------------------------------------------------------
   Speichern
   ------------------------------------------------------------ */

/* Die frühere Einzelfeld-Speicherung ist entfallen. Geschrieben
   wird nur noch über speichernAlles() oben — ausgelöst durch den
   Speichern-Knopf, die Zehn-Minuten-Sicherung oder eine klare
   Entscheidung wie „Fertig". */
