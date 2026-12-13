/* ============================================================
   DER EINE WURF — Hauptablauf
   ============================================================

   Zuständig für:
     - Anmeldung und Registrierung
     - Auswahl der Runde (Gruppe)
     - Rolle bestimmen (Spielleiter oder Spieler)
     - Zonen umschalten
     - Würfelleiste
     - gemeinsam genutzte Hilfsfunktionen

   Die drei Bereiche selbst liegen in eigenen Dateien:
     charakter.js   Zone „Mein Charakter“
     geteilt.js     Zone „Gemeinsam“
     sl.js          Zone „Spielleitung“
   ============================================================ */

import { Auth, Gruppen, Werkstatt, Einladungen, Charaktere } from './speicher.js';
import { REGELN } from './daten/regeln.js';
import { regelUebersichtHtml, karteHtml } from './daten/regeln-render.js';
import { hausregelnAlsRegeln, hausregelKnopfZeichnen, hausregelFormularZeigen, hausregelLoeschen } from './hausregeln.js';
import { starteCharakter, beendeCharakter, starteWerkstatt, neuerWerkstattCharakter } from './charakter.js';
import { starteGeteilt, beendeGeteilt, geteiltZeigen } from './geteilt.js';
import { verweisQuelleSetzen, rueckverweiseHtml } from './daten/verweise.js';
import { starteSL, beendeSL } from './sl.js';
import { starteSpieltisch, beendeSpieltisch } from './spieltisch.js';
import { starteSuche, beendeSuche } from './suche.js';
import { starteNachschlagen, beendeNachschlagen } from './nachschlagen.js';

/* ============================================================
   HILFSFUNKTIONEN — werden auch von den anderen Modulen benutzt
   ============================================================ */

export const $  = (id) => document.getElementById(id);
export const $$ = (sel, wurzel = document) => Array.from(wurzel.querySelectorAll(sel));

/** Maskiert Text vor der Ausgabe per innerHTML */
export function sicher(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const zufall  = (liste) => liste[Math.floor(Math.random() * liste.length)];
export const wuerfel = (seiten) => Math.floor(Math.random() * seiten) + 1;

/** Verzögert wiederholte Aufrufe — beim Tippen soll nicht bei
    jedem Buchstaben in die Datenbank geschrieben werden.
    1500 ms ist ein guter Kompromiss: lang genug, dass ein
    normaler Satz einen einzigen Schreibvorgang erzeugt, kurz
    genug, dass nichts verlorengeht. Zusätzlich speichern die
    Module beim Verlassen des Feldes sofort. */
export function verzoegert(fn, ms = 1500) {
  let zeiger;
  return (...args) => { clearTimeout(zeiger); zeiger = setTimeout(() => fn(...args), ms); };
}

/** Kurze Rückmeldung oben rechts */
let statusZeiger;
export function status(text) {
  const el = $('kopf-status');
  if (!el) return;
  el.textContent = text;
  clearTimeout(statusZeiger);
  statusZeiger = setTimeout(() => { el.textContent = ''; }, 2500);
}

/**
 * Tippt der Nutzer gerade in ein Feld?
 *
 * Wird gebraucht, weil Firestore nach jedem Schreibvorgang die
 * Änderung zurückmeldet. Würden wir daraufhin neu zeichnen,
 * flöge das Eingabefeld mitten im Tippen aus dem Dokument —
 * Cursor weg, Text weg. Deshalb prüfen alle Ansichtsmodule
 * vor dem Neuzeichnen diese Funktion und holen es später nach.
 */
export function nutzerTippt() {
  const el = document.activeElement;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}

/** Datum eines Firestore-Zeitstempels als tt.mm. hh:mm */
export function zeitpunkt(stempel) {
  if (!stempel?.toDate) return '';
  return stempel.toDate().toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  });
}

/* ============================================================
   ÄNDERUNGSPUFFER
   ============================================================

   Es wird NICHTS automatisch geschrieben. Die Ansichtsmodule
   ändern ihre Daten zunächst nur im Arbeitsspeicher und melden
   hier an, dass etwas offen ist. Erst der Speichern-Knopf
   schreibt in die Datenbank.

   Das hat zwei Vorteile:
     - Eine ganze Bearbeitung erzeugt EINEN Schreibvorgang
       statt einem pro Tastendruck.
     - Man sieht jederzeit, ob noch etwas offen ist.

   Als Netz gegen Vergesslichkeit läuft eine Sicherung nach
   zehn Minuten. Die ist ausdrücklich nur die Notbremse, nicht
   der Normalfall.
   ============================================================ */

const offeneSpeicherungen = new Map();   // bereich -> async Funktion
let notfallZeiger = null;
const NOTFALL_MINUTEN = 10;

/**
 * Ein Modul meldet: Ich habe etwas geändert, das noch nicht
 * geschrieben ist. Die Funktion wird beim Speichern aufgerufen.
 * Meldet dasselbe Modul erneut, ersetzt die neue Funktion die
 * alte — es bleibt bei einem Schreibvorgang.
 */
export function merkeAenderung(bereich, speicherFunktion) {
  offeneSpeicherungen.set(bereich, speicherFunktion);
  speicherleisteZeichnen();

  if (!notfallZeiger) {
    notfallZeiger = setTimeout(() => {
      if (offeneSpeicherungen.size) alleSpeichern(true);
    }, NOTFALL_MINUTEN * 60 * 1000);
  }
}

/** Gibt es offene Änderungen — insgesamt oder für ein Modul? */
export function hatOffeneAenderungen(bereich) {
  return bereich ? offeneSpeicherungen.has(bereich) : offeneSpeicherungen.size > 0;
}

/** Verwirft die offenen Änderungen eines Moduls ohne zu schreiben */
export function verwirfAenderung(bereich) {
  offeneSpeicherungen.delete(bereich);
  speicherleisteZeichnen();
}

/**
 * Schreibt alles Offene in die Datenbank.
 * @param {boolean} automatisch  true bei der Zehn-Minuten-Sicherung
 */
export async function alleSpeichern(automatisch = false) {
  if (!offeneSpeicherungen.size) return;

  const funktionen = [...offeneSpeicherungen.values()];
  offeneSpeicherungen.clear();
  clearTimeout(notfallZeiger);
  notfallZeiger = null;

  let fehlgeschlagen = 0;
  for (const fn of funktionen) {
    try { await fn(); } catch (fehler) { console.error('Speichern fehlgeschlagen:', fehler); fehlgeschlagen++; }
  }

  speicherleisteZeichnen(fehlgeschlagen
    ? 'Nicht alles konnte gespeichert werden'
    : (automatisch ? 'Automatisch gesichert' : 'Gespeichert'));

  // Die Module dürfen sich jetzt wieder neu zeichnen
  document.dispatchEvent(new CustomEvent('gespeichert'));
}

/** Zeigt oder versteckt die Leiste unten */
function speicherleisteZeichnen(bestaetigung = null) {
  const leiste = $('speicherleiste');
  if (!leiste) return;

  if (bestaetigung) {
    leiste.hidden = false;
    leiste.classList.add('fertig');
    $('speicher-text').textContent = bestaetigung;
    $('btn-speichern').hidden = true;
    $('btn-verwerfen').hidden = true;
    setTimeout(() => { if (!offeneSpeicherungen.size) leiste.hidden = true; }, 2000);
    return;
  }

  leiste.classList.remove('fertig');
  $('btn-speichern').hidden = false;
  $('btn-verwerfen').hidden = false;
  leiste.hidden = offeneSpeicherungen.size === 0;

  const anzahl = offeneSpeicherungen.size;
  $('speicher-text').textContent = anzahl === 1
    ? 'Ungespeicherte Änderungen'
    : `Ungespeicherte Änderungen in ${anzahl} Bereichen`;
}

function speicherleisteAufbauen() {
  $('btn-speichern').addEventListener('click', () => alleSpeichern());

  $('btn-verwerfen').addEventListener('click', () => {
    if (!confirm('Alle ungespeicherten Änderungen verwerfen?')) return;
    offeneSpeicherungen.clear();
    clearTimeout(notfallZeiger);
    notfallZeiger = null;
    speicherleisteZeichnen();
    // Die Module holen sich den Stand aus der Datenbank zurück
    document.dispatchEvent(new CustomEvent('verworfen'));
  });

  // Warnen, wenn die Seite mit offenen Änderungen verlassen wird
  window.addEventListener('beforeunload', (ereignis) => {
    if (!offeneSpeicherungen.size) return;
    ereignis.preventDefault();
    ereignis.returnValue = '';
  });
}

/* ============================================================
   ZUSTAND DER SITZUNG
   ============================================================
   Wird von den anderen Modulen gelesen. Bewusst ein Objekt und
   keine einzelnen Exporte, damit Änderungen überall ankommen.
   ============================================================ */

export const sitzung = {
  nutzer: null,     // Firebase-Nutzer
  gruppe: null,     // { id, name, slUid, mitglieder, freigaben, ... }
  istSL: false,     // verhält sich die Oberfläche gerade wie die SL?
  echteSL: false,   // IST man die SL dieser Runde (auch in der Spielersicht)
  vorschau: null,   // Spielersicht der SL: { uid, name } oder null
                    // uid null heißt „Allgemein“ (ohne eigene Figur)
  werkstatt: false  // true, solange ein Charakter OHNE Runde offen ist
};

/** Alle laufenden Firestore-Abos, damit wir sie beim Wechsel schließen können */
let abos = [];
export function merkeAbo(beenden) { abos.push(beenden); }
function alleAbosBeenden() { abos.forEach(f => { try { f(); } catch (e) {} }); abos = []; }

/* ============================================================
   SCHIRME UMSCHALTEN
   ============================================================ */

function zeigeSchirm(id) {
  ['schirm-laden', 'schirm-anmelden', 'schirm-gruppen', 'schirm-app']
    .forEach(s => { $(s).hidden = (s !== id); });
}

/* ============================================================
   ANMELDUNG
   ============================================================ */

let modusRegistrieren = false;

function anmeldungAufbauen() {

  $('link-wechsel').addEventListener('click', (e) => {
    e.preventDefault();
    modusRegistrieren = !modusRegistrieren;

    $('feld-name').hidden = !modusRegistrieren;
    $('btn-anmelden').textContent = modusRegistrieren ? 'Konto anlegen' : 'Anmelden';
    $('link-wechsel').textContent = modusRegistrieren
      ? 'Ich habe schon einen Zugang'
      : 'Noch kein Zugang? Konto anlegen';
    $('anmelde-unterzeile').textContent = modusRegistrieren
      ? 'Lege dir einen Zugang an. Deine E-Mail braucht der Spielleiter für die Einladung.'
      : 'Melde dich an, um weiterzuspielen.';
    $('ein-passwort').autocomplete = modusRegistrieren ? 'new-password' : 'current-password';
    fehlerZeigen('');
  });

  $('btn-anmelden').addEventListener('click', async () => {
    const email    = $('ein-email').value.trim();
    const passwort = $('ein-passwort').value;
    const name     = $('ein-name').value.trim();

    if (!email || !passwort) return fehlerZeigen('E-Mail und Passwort ausfüllen.');
    if (modusRegistrieren && !name) return fehlerZeigen('Bitte einen Namen angeben.');
    if (modusRegistrieren && passwort.length < 6) return fehlerZeigen('Das Passwort braucht mindestens 6 Zeichen.');

    $('btn-anmelden').disabled = true;
    fehlerZeigen('');

    try {
      if (modusRegistrieren) await Auth.registrieren(email, passwort, name);
      else                   await Auth.anmelden(email, passwort);
      // Weiter geht es über den Beobachter unten
    } catch (fehler) {
      fehlerZeigen(fehlerText(fehler.code));
    } finally {
      $('btn-anmelden').disabled = false;
    }
  });

  // Mit Eingabetaste absenden
  ['ein-email', 'ein-passwort', 'ein-name'].forEach(id => {
    $(id).addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-anmelden').click(); });
  });

  $('link-passwort').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('ein-email').value.trim();
    if (!email) return fehlerZeigen('Trag zuerst deine E-Mail ein.');
    try {
      await Auth.passwortZuruecksetzen(email);
      fehlerZeigen('Wir haben dir eine E-Mail zum Zurücksetzen geschickt.');
    } catch (fehler) {
      fehlerZeigen(fehlerText(fehler.code));
    }
  });
}

function fehlerZeigen(text) {
  const el = $('anmelde-fehler');
  el.textContent = text;
  el.hidden = !text;
}

/** Firebase-Fehlercodes in verständliches Deutsch übersetzen */
function fehlerText(code) {
  const texte = {
    'auth/invalid-email':        'Diese E-Mail-Adresse sieht nicht richtig aus.',
    'auth/user-not-found':       'Zu dieser E-Mail gibt es keinen Zugang.',
    'auth/wrong-password':       'Passwort stimmt nicht.',
    'auth/invalid-credential':   'E-Mail oder Passwort stimmt nicht.',
    'auth/email-already-in-use': 'Zu dieser E-Mail gibt es schon einen Zugang. Melde dich an.',
    'auth/weak-password':        'Das Passwort ist zu kurz (mindestens 6 Zeichen).',
    'auth/too-many-requests':    'Zu viele Versuche. Warte einen Moment.',
    'auth/network-request-failed':'Keine Verbindung. Netz prüfen.'
  };
  return texte[code] || 'Das hat nicht geklappt. (' + code + ')';
}

/* ============================================================
   KONTO — Name, E-Mail, Passwort
   ============================================================
   Gehört zum Zugang, nicht zum Charakter. Die Firebase-Aufrufe
   stecken in Auth (speicher.js), hier nur Fenster und Meldungen.
   ============================================================ */

function kontoMeldung(text, istFehler = false) {
  $('konto-meldung').hidden = istFehler || !text;
  $('konto-fehler').hidden = !istFehler || !text;
  $(istFehler ? 'konto-fehler' : 'konto-meldung').textContent = text;
}

/** Wie fehlerText, aber im Konto-Fenster geht es immer um das
    AKTUELLE Passwort, nicht um E-Mail und Passwort beim Anmelden. */
function kontoFehlerText(code) {
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Das aktuelle Passwort stimmt nicht.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Bitte einmal ab- und wieder anmelden, dann klappt es.';
  }
  return fehlerText(code);
}

function kontoOeffnen() {
  const n = sitzung.nutzer;
  if (!n) return;
  $('konto-info').textContent = `Angemeldet als ${n.email}`;
  $('konto-name').value = n.displayName || '';
  $('konto-email').value = '';
  ['konto-email-passwort', 'konto-pw-alt', 'konto-pw-neu'].forEach(id => { $(id).value = ''; });
  kontoMeldung('');
  $('konto-dialog').showModal();
}

/** Führt eine Konto-Aktion aus und sperrt dabei ihren Knopf,
    damit ein doppeltes Tippen nichts doppelt abschickt. */
async function kontoAktion(knopfId, arbeit) {
  const knopf = $(knopfId);
  knopf.disabled = true;
  kontoMeldung('');
  try {
    await arbeit();
  } catch (fehler) {
    console.error(fehler);
    kontoMeldung(kontoFehlerText(fehler.code), true);
  } finally {
    knopf.disabled = false;
  }
}

function kontoAufbauen() {
  $('btn-konto').addEventListener('click', kontoOeffnen);
  $('link-konto-gruppen').addEventListener('click', (e) => { e.preventDefault(); kontoOeffnen(); });
  $('konto-schliessen').addEventListener('click', (e) => { e.preventDefault(); $('konto-dialog').close(); });

  $('konto-name-speichern').addEventListener('click', () => kontoAktion('konto-name-speichern', async () => {
    const name = $('konto-name').value.trim();
    if (!name) return kontoMeldung('Bitte einen Namen eingeben.', true);
    const fehlgeschlagen = await Auth.nameAendern(name);
    if (fehlgeschlagen.length) {
      kontoMeldung(`Name gespeichert, aber in diesen Runden noch nicht übernommen: ${fehlgeschlagen.join(', ')}. Die Spielleitung muss die aktuellen Sicherheitsregeln einspielen.`, true);
    } else {
      kontoMeldung('Name gespeichert.');
    }
  }));

  $('konto-email-speichern').addEventListener('click', () => kontoAktion('konto-email-speichern', async () => {
    const neu = $('konto-email').value.trim().toLowerCase();
    const pw = $('konto-email-passwort').value;
    if (!neu || !pw) return kontoMeldung('Bitte neue E-Mail und aktuelles Passwort eingeben.', true);
    if (neu === sitzung.nutzer.email) return kontoMeldung('Das ist schon deine E-Mail-Adresse.', true);
    await Auth.emailAendern(neu, pw);
    $('konto-email-passwort').value = '';
    kontoMeldung(`Bestätigungsmail an ${neu} verschickt. Erst nach dem Klick auf den Link darin gilt die neue Adresse. Bis dahin meldest du dich mit der alten an. Auch im Spam-Ordner nachsehen.`);
  }));

  $('konto-pw-speichern').addEventListener('click', () => kontoAktion('konto-pw-speichern', async () => {
    const alt = $('konto-pw-alt').value;
    const neu = $('konto-pw-neu').value;
    if (!alt || !neu) return kontoMeldung('Bitte aktuelles und neues Passwort eingeben.', true);
    await Auth.passwortAendern(alt, neu);
    $('konto-pw-alt').value = '';
    $('konto-pw-neu').value = '';
    kontoMeldung('Passwort geändert.');
  }));
}

/* ============================================================
   GRUPPENWAHL
   ============================================================ */

async function gruppenSchirmAufbauen() {
  const liste = $('gruppen-liste');
  liste.innerHTML = '<p class="leise">Lade …</p>';

  let meine = [], einladungen = [];
  try {
    meine = await Gruppen.meine();
    einladungen = await Gruppen.einladungen();
  } catch (fehler) {
    liste.innerHTML = '<p class="fehler">Runden konnten nicht geladen werden.</p>';
    console.error(fehler);
    return;
  }

  // --- Meine Runden ---
  if (!meine.length) {
    liste.innerHTML = '<p class="leise">Du bist noch in keiner Runde.</p>';
  } else {
    liste.innerHTML = '';
    meine.forEach(g => {
      const knopf = document.createElement('button');
      knopf.type = 'button';
      knopf.className = 'knopf';
      knopf.style.cssText = 'width:100%;margin-bottom:8px;text-align:left;justify-content:flex-start';
      knopf.innerHTML = `${sicher(g.name)} <span class="leise" style="font-size:13px">
        · ${g.slUid === sitzung.nutzer.uid ? 'du leitest' : 'Spieler'}</span>`;
      knopf.addEventListener('click', () => gruppeOeffnen(g.id));
      liste.appendChild(knopf);
    });
  }

  // --- Einladung per Link ---
  // Ist man schon Mitglied, braucht es keinen Knopf: einfach rein.
  const link = await offeneLinkEinladung();
  if (link && meine.some(g => g.id === link.gid)) {
    linkEinladungVergessen();
    gruppeOeffnen(link.gid);
    return;
  }

  // --- Einladungen ---
  $('einladungen-block').hidden = !einladungen.length && !link;
  const eLi = $('einladungen-liste');
  eLi.innerHTML = '';

  if (link) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'knopf knopf-haupt';
    knopf.style.cssText = 'width:100%;margin-bottom:8px';
    knopf.textContent = `„${link.name || 'Runde'}“ beitreten`;
    knopf.addEventListener('click', async () => {
      knopf.disabled = true;
      try {
        await Gruppen.beitretenPerLink(link.gid, link.code,
          sitzung.nutzer.displayName || sitzung.nutzer.email);
        linkEinladungVergessen();
        gruppeOeffnen(link.gid);
      } catch (fehler) {
        console.error(fehler);
        alert('Beitritt hat nicht geklappt. Vielleicht wurde der Link inzwischen erneuert. Frag die Spielleitung nach dem aktuellen Link.');
        knopf.disabled = false;
      }
    });
    eLi.appendChild(knopf);
  }
  einladungen.forEach(g => {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'knopf knopf-haupt';
    knopf.style.cssText = 'width:100%;margin-bottom:8px';
    knopf.textContent = `„${g.name}“ beitreten`;
    knopf.addEventListener('click', async () => {
      knopf.disabled = true;
      await Gruppen.beitreten(g.id, sitzung.nutzer.displayName || sitzung.nutzer.email);
      gruppeOeffnen(g.id);
    });
    eLi.appendChild(knopf);
  });

  werkstattListeZeichnen();
}

/* ------------------------------------------------------------
   Werkstatt-Liste auf der Rundenwahl
   ------------------------------------------------------------ */

async function werkstattListeZeichnen() {
  const ziel = $('werkstatt-liste');
  ziel.innerHTML = '';
  let vorlagen = [];
  try {
    vorlagen = await Werkstatt.alle(sitzung.nutzer.uid);
  } catch (fehler) {
    // Meist: firestore.rules noch nicht neu eingespielt. Dann
    // lieber ehrlich sagen als eine leere Liste vorzutäuschen.
    console.warn('Werkstatt nicht lesbar:', fehler);
    ziel.innerHTML = '<p class="fehler">Die Werkstatt konnte nicht geladen werden.</p>';
    return;
  }
  if (!vorlagen.length) return;

  ziel.innerHTML = `
    <ul class="liste" style="margin-bottom:10px">
      ${vorlagen.map(v => `
        <li>
          <span style="flex:1;min-width:0"><b>${sicher(v.name || 'Ohne Namen')}</b><br>
            <span class="leise" style="font-size:13px">${v.fertig ? 'fertig' : 'noch im Bau'}</span></span>
          <button type="button" class="knopf-klein" data-werkstatt-oeffnen="${sicher(v.id)}">Öffnen</button>
          <button type="button" class="loeschen" data-werkstatt-weg="${sicher(v.id)}" title="Löschen">×</button>
        </li>`).join('')}
    </ul>`;

  ziel.querySelectorAll('[data-werkstatt-oeffnen]').forEach(k =>
    k.addEventListener('click', () => werkstattOeffnen(k.dataset.werkstattOeffnen)));

  // Achtung: data-werkstatt-weg landet als dataset.werkstattWeg
  ziel.querySelectorAll('[data-werkstatt-weg]').forEach(k =>
    k.addEventListener('click', async () => {
      const v = vorlagen.find(x => x.id === k.dataset.werkstattWeg);
      if (!confirm(`„${v?.name || 'Ohne Namen'}“ endgültig aus der Werkstatt löschen? Kopien in Runden bleiben erhalten.`)) return;
      await Werkstatt.loeschen(sitzung.nutzer.uid, k.dataset.werkstattWeg);
      werkstattListeZeichnen();
    }));
}

/**
 * Öffnet die App ohne Runde, nur mit „Mein Charakter“ und
 * „Regeln“. Gemeinsam und Spielleitung brauchen eine Runde und
 * bleiben ausgeblendet.
 */
function werkstattOeffnen(charakterId) {
  alleAbosBeenden();
  beendeCharakter(); beendeGeteilt(); beendeSL(); beendeSpieltisch(); beendeSuche(); beendeNachschlagen();

  sitzung.gruppe = null;
  sitzung.istSL = false;
  sitzung.werkstatt = true;

  sitzung.vorschau = null;
  sitzung.echteSL = false;
  $('vorschau-leiste').hidden = true;
  $('btn-spielersicht').hidden = true;
  $('kopf-info').textContent = 'Werkstatt · ohne Runde';
  $('zone-knopf-sl').hidden = true;
  $('zone-knopf-tisch').hidden = true;
  $('zone-knopf-spieler').hidden = false;
  ansageZeigen(null);
  $('zone-knopf-geteilt').hidden = true;
  zoneWaehlen('zone-spieler');
  regelnZeichnen($('regel-suche')?.value || '');
  hausregelBereichZeichnen();

  zeigeSchirm('schirm-app');
  starteWerkstatt(charakterId);
}

function gruppenSchirmKnoepfe() {
  $('btn-gruppe-anlegen').addEventListener('click', async () => {
    const name = $('neue-gruppe-name').value.trim();
    if (!name) return alert('Bitte einen Namen für die Runde angeben.');

    $('btn-gruppe-anlegen').disabled = true;
    try {
      const gid = await Gruppen.anlegen(name, sitzung.nutzer.displayName || sitzung.nutzer.email);
      gruppeOeffnen(gid);
    } catch (fehler) {
      alert('Die Runde konnte nicht angelegt werden.');
      console.error(fehler);
    } finally {
      $('btn-gruppe-anlegen').disabled = false;
    }
  });

  $('link-abmelden-gruppen').addEventListener('click', (e) => { e.preventDefault(); Auth.abmelden(); });

  $('btn-werkstatt-neu').addEventListener('click', async () => {
    $('btn-werkstatt-neu').disabled = true;
    try {
      const id = await neuerWerkstattCharakter();
      werkstattOeffnen(id);
    } catch (fehler) {
      console.error(fehler);
      alert('Der Charakter konnte nicht angelegt werden. (Sind die Firestore-Regeln aktuell eingespielt?)');
    } finally {
      $('btn-werkstatt-neu').disabled = false;
    }
  });
}

/* ============================================================
   EINE RUNDE ÖFFNEN
   ============================================================ */

function gruppeOeffnen(gid) {
  alleAbosBeenden();
  localStorage.setItem('dew:letzteGruppe', gid);

  // Auf die Gruppe hören: Wenn der Spielleiter eine Freigabe
  // umlegt, merken das alle Geräte sofort.
  merkeAbo(Gruppen.abonnieren(gid, (gruppe) => {
    if (!gruppe) {
      // Beim Start (noch keine Runde geladen) still zur Auswahl
      // zurückfallen — z. B. wenn die gemerkte Runde gelöscht
      // wurde. Erst wenn wir schon drin waren, ist eine Meldung
      // angebracht.
      if (sitzung.gruppe) alert('Diese Runde ist nicht mehr erreichbar.');
      zurZurGruppenwahl();
      return;
    }

    const ersterAufruf = !sitzung.gruppe;
    sitzung.gruppe = gruppe;
    sitzung.werkstatt = false;
    $('zone-knopf-geteilt').hidden = false;
    sitzung.echteSL = gruppe.slUid === sitzung.nutzer.uid;
    if (!sitzung.echteSL) sitzung.vorschau = null;
    // In der Spielersicht verhält sich alles wie bei Spielenden
    sitzung.istSL = sitzung.echteSL && !sitzung.vorschau;

    rolleAnzeigen();
    ansageZeigen(gruppe.ansage);

    // Die Zone "Regeln" blendet Spielleitungswissen für Spieler
    // aus (siehe regelnZeichnen) — bei jedem Rollenwechsel neu
    // zeichnen, nicht nur beim allerersten Öffnen der Runde.
    regelnZeichnen($('regel-suche')?.value || '');
    hausregelBereichZeichnen();

    if (ersterAufruf) {
      zoneWaehlen(sitzung.istSL ? 'zone-buch' : 'zone-spieler');
      zeigeSchirm('schirm-app');
      if (sitzung.istSL) {
        starteSpieltisch(gid);
        starteSL(gid);
        starteSuche(gid); starteNachschlagen(gid);
      } else {
        starteCharakter(gid);
      }
      starteGeteilt(gid);
    } else {
      // Freigaben können sich geändert haben
      document.dispatchEvent(new CustomEvent('gruppe-geaendert'));
    }
  }));
}

/** Kopfzeile, Zonenknöpfe und Spielersicht-Leiste passend zur
    Rolle. Läuft bei jeder Änderung am Gruppendokument und beim
    Umschalten der Spielersicht. */
function rolleAnzeigen() {
  const g = sitzung.gruppe;
  if (!g) return;
  $('kopf-info').textContent = sitzung.vorschau
    ? `${g.name} · Spielersicht`
    : `${g.name} · ${sitzung.istSL ? 'Spielleitung' : (g.mitglieder?.[sitzung.nutzer.uid]?.name || 'Spieler')}`;
  $('zone-knopf-sl').hidden = !sitzung.istSL;
  /* Die SL spielt in ihrer Runde keinen eigenen Charakter. Statt
     „Mein Charakter“ bekommt sie den Spieltisch mit NSC, Gruppe
     und Spickzettel (spieltisch.js). */
  $('zone-knopf-tisch').hidden = !sitzung.istSL;
  // „Nachschlagen“ (nachschlagen.js): Startansicht der SL am Tisch
  $('zone-knopf-buch').hidden = !sitzung.istSL;
  $('zone-knopf-spieler').hidden = sitzung.istSL;
  $('btn-spielersicht').hidden = !sitzung.echteSL || !!sitzung.vorschau;
  $('vorschau-leiste').hidden = !sitzung.vorschau;
  if (sitzung.vorschau) $('vorschau-name').textContent = sitzung.vorschau.name;
}

/* ============================================================
   SPIELERSICHT DER SL
   ============================================================
   Damit die SL testen kann, was die Spielenden sehen. Technisch
   bleibt sie die SL (Firebase lässt sie weiter alles lesen), die
   Oberfläche benimmt sich aber wie bei Spielenden: istSL = false,
   die Module starten neu wie für Spieler. Was eine Spielerin NICHT
   lesen dürfte, filtern die Module in der Vorschau selbst heraus
   (fremdes Wissen nach Herkunft, Spielleitungswissen in den
   Regeln). Spieltisch und Spielleitung laufen gar nicht.

   Mit Figur: „Mein Charakter“ zeigt deren Bogen und Notizbuch
   (nur lesen), das Weltbuch deren Wissen. „Allgemein“: kein Bogen,
   kein Wissen, also das, was alle sehen.

   Änderungen am Bogen werden in der Vorschau WIRKLICH gespeichert
   (die SL darf Charaktere ändern). Einträge in „Gemeinsam“ und das
   Notizbuch sind gesperrt, sie würden sonst unter dem Namen der SL
   bzw. gar nicht gespeichert.
   ============================================================ */

/** Fragt bei offenen Änderungen nach, bevor alles neu startet */
async function offenesKlaeren() {
  if (!hatOffeneAenderungen()) return true;
  if (confirm('Es gibt ungespeicherte Änderungen. Vorher speichern?')) {
    await alleSpeichern();
    return true;
  }
  offeneSpeicherungen.clear();
  speicherleisteZeichnen();
  return true;
}

async function vorschauStarten(uid, name) {
  if (!sitzung.echteSL || !sitzung.gruppe) return;
  await offenesKlaeren();
  const gid = sitzung.gruppe.id;
  beendeCharakter(); beendeGeteilt(); beendeSL(); beendeSpieltisch(); beendeSuche(); beendeNachschlagen();
  sitzung.vorschau = { uid, name };
  sitzung.istSL = false;
  rolleAnzeigen();
  regelnZeichnen($('regel-suche')?.value || '');
  hausregelBereichZeichnen();
  starteCharakter(gid);
  starteGeteilt(gid);
  zoneWaehlen('zone-spieler');
  status(`Spielersicht: ${name}`);
}

async function vorschauBeenden() {
  if (!sitzung.vorschau || !sitzung.gruppe) return;
  await offenesKlaeren();
  const gid = sitzung.gruppe.id;
  beendeCharakter(); beendeGeteilt();
  sitzung.vorschau = null;
  sitzung.istSL = sitzung.echteSL;
  rolleAnzeigen();
  regelnZeichnen($('regel-suche')?.value || '');
  hausregelBereichZeichnen();
  starteSpieltisch(gid);
  starteSL(gid);
  starteSuche(gid); starteNachschlagen(gid);
  starteGeteilt(gid);
  zoneWaehlen('zone-buch');
  status('Zurück in der Spielleitung');
}

/** Auswahl: „Allgemein“ oder eine Figur am Tisch. Die Namen der
    Figuren kommen einmalig aus den Charakteren der Runde. */
function vorschauAuswahlOeffnen() {
  const g = sitzung.gruppe;
  if (!g) return;
  const ziel = $('vorschau-auswahl');
  const zeichnenMit = (figuren) => {
    const spieler = Object.entries(g.mitglieder || {})
      .filter(([uid, m]) => uid !== g.slUid && m.rolle !== 'sl')
      .map(([uid, m]) => ({ uid, person: m.name || 'Unbekannt', figur: figuren.find(f => f.besitzer === uid)?.name || '' }))
      .sort((a, b) => (a.figur || a.person).localeCompare(b.figur || b.person, 'de'));
    ziel.innerHTML = `
      <button type="button" class="vorschau-wahl" data-vorschau-uid="">
        <b>Allgemein</b><span>Was alle Spielenden sehen, ohne eigene Figur</span></button>
      ${spieler.map(s => `
      <button type="button" class="vorschau-wahl" data-vorschau-uid="${sicher(s.uid)}" data-vorschau-name="${sicher(s.figur || s.person)}">
        <b>${sicher(s.figur || 'Noch ohne Charakter')}</b><span>gespielt von ${sicher(s.person)}</span></button>`).join('')}
      ${spieler.length ? '' : '<p class="leise">Noch keine Spielenden in der Runde.</p>'}`;
    // Achtung: data-vorschau-uid landet als dataset.vorschauUid
    ziel.querySelectorAll('[data-vorschau-uid]').forEach(k => k.addEventListener('click', () => {
      $('vorschau-dialog').close();
      const uid = k.dataset.vorschauUid || null;
      vorschauStarten(uid, uid ? (k.dataset.vorschauName || 'Figur') : 'Allgemein');
    }));
  };
  zeichnenMit([]);
  // Einmal lesen und das Abo gleich wieder schließen
  let ende = null;
  ende = Charaktere.abonnieren(g.id, (liste) => {
    zeichnenMit(liste);
    setTimeout(() => ende && ende(), 0);
  });
  $('vorschau-dialog').showModal();
}

function vorschauAufbauen() {
  $('btn-spielersicht').addEventListener('click', vorschauAuswahlOeffnen);
  $('vorschau-wechseln').addEventListener('click', vorschauAuswahlOeffnen);
  $('vorschau-ende').addEventListener('click', vorschauBeenden);
  $('vorschau-schliessen').addEventListener('click', (e) => { e.preventDefault(); $('vorschau-dialog').close(); });
}

async function zurZurGruppenwahl() {
  // Offenes zuerst wegschreiben, sonst geht es verloren
  if (hatOffeneAenderungen() && confirm('Es gibt ungespeicherte Änderungen. Vorher speichern?')) {
    await alleSpeichern();
  } else {
    offeneSpeicherungen.clear();
    speicherleisteZeichnen();
  }

  alleAbosBeenden();
  beendeCharakter(); beendeGeteilt(); beendeSL(); beendeSpieltisch(); beendeSuche(); beendeNachschlagen();
  sitzung.gruppe = null;
  sitzung.istSL = false;
  sitzung.echteSL = false;
  sitzung.vorschau = null;
  $('vorschau-leiste').hidden = true;
  sitzung.werkstatt = false;
  localStorage.removeItem('dew:letzteGruppe');
  zeigeSchirm('schirm-gruppen');
  gruppenSchirmAufbauen();
}

/* ============================================================
   ZONEN
   ============================================================ */

/** Schaltet auf eine Zone um (auch von außen, z. B. beim Öffnen
    der Werkstatt, damit man nicht in einer ausgeblendeten Zone
    der vorigen Runde hängenbleibt). */
function zoneWaehlen(zone) {
  $$('.zone-knopf').forEach(k => k.classList.toggle('aktiv', k.dataset.zone === zone));
  $$('.ansicht').forEach(a => a.classList.toggle('aktiv', a.id === zone));
  window.scrollTo({ top: 0 });
}

function zonenAufbauen() {
  $$('.zone-knopf').forEach(knopf => {
    knopf.addEventListener('click', () => zoneWaehlen(knopf.dataset.zone));
  });

  $('btn-abmelden').addEventListener('click', () => {
    $('konto-dialog').close();
    Auth.abmelden();
  });
  // Der Hinweis zeigt nur die Überschrift; der ganze Eintrag
  // steht in „Gemeinsam“ (Chronik).
  $('ansage-ansehen').addEventListener('click', () => zoneWaehlen('zone-geteilt'));
  $('ansage-zu').addEventListener('click', () => {
    const a = sitzung.gruppe?.ansage;
    if (a) { try { localStorage.setItem(ANSAGE_SCHLUESSEL, String(a.zeit)); } catch (e) {} }
    $('ansage').hidden = true;
  });
  $('btn-gruppe-wechseln').addEventListener('click', zurZurGruppenwahl);
}

/* ------------------------------------------------------------
   Ansage der Spielleitung
   ------------------------------------------------------------
   Steht im Gruppendokument (Gruppen.ansageSetzen). Wer sie mit ×
   wegklickt, sieht DIESE Ansage auf diesem Gerät nicht wieder;
   eine neue (andere Zeit) erscheint trotzdem. */
const ANSAGE_SCHLUESSEL = 'dew:ansageGesehen';

function ansageZeigen(ansage) {
  const kasten = $('ansage');
  if (!kasten) return;
  let gesehen = null;
  try { gesehen = localStorage.getItem(ANSAGE_SCHLUESSEL); } catch (e) {}
  if (!ansage?.text || String(ansage.zeit) === gesehen) { kasten.hidden = true; return; }
  $('ansage-text-anzeige').textContent = ansage.text;   // textContent: kein HTML
  const neu = kasten.hidden || kasten.dataset.zeit !== String(ansage.zeit);
  kasten.dataset.zeit = String(ansage.zeit);
  kasten.hidden = false;
  // Kurz aufleuchten lassen, wenn sie NEU ist, damit man sie
  // am Tisch bemerkt, ohne dass ein Ton nötig ist.
  if (neu) { kasten.classList.remove('neu'); void kasten.offsetWidth; kasten.classList.add('neu'); }
}

/* ============================================================
   REGELN
   ============================================================ */

/* Welche Kapitel aufgeklappt sind, überlebt das Neuzeichnen.
   regelnZeichnen läuft bei JEDER Änderung am Gruppendokument
   (Hinweis der SL, neue Hausregel …); ohne das klappte einem das
   gerade gelesene Kapitel unter den Fingern zu. */
const offeneKapitel = new Set();

let letzteRegelQuelle = '';

function regelnZeichnen(filter = '') {
  // Einträge mit "nurSL" verraten Spielleitungswissen (wie man
  // improvisiert, wie Hinweise gelegt werden, …) — für Spieler
  // wäre das ein Spoiler auf die eigenen Tricks des Spielleiters.
  // Die Spielleitung selbst sieht hier bewusst mehr als Spieler.
  // Die Hausregeln der Runde hängen hinten an und landen dadurch
  // in ihrem Kapitel hinter den festen Regeln.
  const haus = hausregelnAlsRegeln(sitzung.gruppe);
  const sichtbar = [...REGELN.filter(r => !r.nurSL || sitzung.istSL), ...haus];
  const optionen = { hausregelKnoepfe: sitzung.istSL };

  const liste = $('regel-liste');
  liste.innerHTML = hausregelSammlungHtml(haus, optionen) + regelUebersichtHtml(sichtbar, filter, optionen);

  // Regeln als Verweisziele anmelden (für „Verweis einfügen“), die
  // Hausregeln zusätzlich mit Text (sie können selbst verweisen).
  // Nur bei echter Änderung, denn regelnZeichnen läuft auch bei
  // jedem Tastendruck in der Suche.
  const quelle = JSON.stringify([sitzung.istSL, haus.map(h => [h.titel, h.kurz])]);
  if (quelle !== letzteRegelQuelle) {
    letzteRegelQuelle = quelle;
    verweisQuelleSetzen('regeln', REGELN.filter(r => !r.nurSL || sitzung.istSL).map(r => ({ art: 'regel', titel: r.titel })));
    verweisQuelleSetzen('hausregeln', haus.map(h => ({ art: 'regel', titel: h.titel, text: h.kurz })));
  }

  // „Erwähnt in“ unter jede Regel, auf die etwas verweist
  // (Weltbuch, Orte, Journal, andere Hausregeln …)
  liste.querySelectorAll('article.regel-karte[data-regel-titel]').forEach(karte => {
    const html = rueckverweiseHtml('regel', karte.dataset.regelTitel);
    if (html) karte.insertAdjacentHTML('beforeend', html);
  });

  liste.querySelectorAll('.klapp-kapitel').forEach(d => {
    if (offeneKapitel.has(d.dataset.kapitel)) d.open = true;
    d.addEventListener('toggle', () => {
      if (d.open) offeneKapitel.add(d.dataset.kapitel); else offeneKapitel.delete(d.dataset.kapitel);
    });
  });
  const sammlung = liste.querySelector('.hausregel-sammlung');
  if (sammlung && offeneKapitel.has('__haus')) sammlung.open = true;
  sammlung?.addEventListener('toggle', () => {
    if (sammlung.open) offeneKapitel.add('__haus'); else offeneKapitel.delete('__haus');
  });

  // Achtung: data-hausregel-aendern landet als dataset.hausregelAendern
  liste.querySelectorAll('[data-hausregel-aendern]').forEach(k => k.addEventListener('click', () => {
    const h = (sitzung.gruppe?.hausregeln || []).find(x => x.id === k.dataset.hausregelAendern);
    if (!h) return;
    hausregelFormularZeigen($('hausregel-sl'), h);
    $('hausregel-sl').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  liste.querySelectorAll('[data-hausregel-weg]').forEach(k =>
    k.addEventListener('click', () => hausregelLoeschen(k.dataset.hausregelWeg)));

  const alleAuf = !!liste.querySelector('.klapp-kapitel');
  $('regel-alle-auf').hidden = !alleAuf;
  $('regel-alle-zu').hidden = !alleAuf;
}

/** Alle Hausregeln der Runde gesammelt oben, zusätzlich zu ihrem
    Platz im Kapitel: So sieht man auf einen Blick, was in DIESER
    Runde anders ist als im Regelwerk. */
function hausregelSammlungHtml(haus, optionen) {
  if (!haus.length) return '';
  return `
    <details class="karte hausregel-sammlung">
      <summary><span class="hausregel-marke">Hausregeln</span>
        <b>Was in dieser Runde gilt</b><span class="klapp-zahl">${haus.length}</span></summary>
      ${haus.map(h => `<div class="hausregel-zeile"><span class="hausregel-kapitel">${sicher(h.gruppe)}</span>
        ${karteHtml(h, optionen)}</div>`).join('')}
    </details>`;
}

/** Den Baukasten für die SL einblenden (nur in einer Runde). */
function hausregelBereichZeichnen() {
  const bereich = $('hausregel-sl');
  if (!bereich) return;
  if (!sitzung.istSL || !sitzung.gruppe) { bereich.innerHTML = ''; return; }
  if (!bereich.querySelector('.hausregel-formular')) hausregelKnopfZeichnen(bereich);
}

/* Schnellwahl über der Regelliste: die Fragen, die am Tisch am
   häufigsten kommen. Ein Tipp schreibt den Suchbegriff ins Feld,
   so sieht man auch, warum genau diese Regeln gezeigt werden. */
const REGEL_SCHNELLWAHL = [
  ['Würfeln', 'Grundregel'],
  ['Ergebnisse', 'Vier Ergebnisse'],
  ['Vorteil', 'Vorteil und Nachteil'],
  ['Schicksal', 'Schicksalspunkte'],
  ['Kampf', 'Kampfrunde'],
  ['Angriffe', 'Angriffsmöglichkeiten'],
  ['Lebenspunkte', 'Lebenspunkte'],
  ['Heilung', 'Heilung'],
  ['Stabilität', 'Stabilität und Schreckmomente'],
  ['Steigern', 'Besser werden']
];

/** Springt zu einer Regel: Kapitel und Regel aufklappen, hin-
    scrollen, kurz aufleuchten. Gibt es den Titel nicht (mehr),
    steht er im Suchfeld. */
function regelZeigen(titel) {
  zoneWaehlen('zone-regeln');
  $('regel-suche').value = '';
  regelnZeichnen('');
  const ziel = $$('#regel-liste details.klapp-regel').find(d =>
    d.dataset.regelTitel.trim().toLowerCase() === String(titel).trim().toLowerCase());
  if (!ziel) {
    $('regel-suche').value = titel;
    regelnZeichnen(titel);
    return;
  }
  const kapitel = ziel.closest('.klapp-kapitel');
  if (kapitel) { kapitel.open = true; offeneKapitel.add(kapitel.dataset.kapitel); }
  ziel.open = true;
  ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  ziel.classList.remove('aufleuchten'); void ziel.offsetWidth; ziel.classList.add('aufleuchten');
}

function regelnAufbauen() {
  regelnZeichnen();

  // Ein Tipp auf einen Verweis-Knopf irgendwo (daten/verweise.js)
  document.addEventListener('verweis-oeffnen', (ev) => {
    const { art, ziel } = ev.detail;
    if (art === 'regel') { regelZeigen(ziel); return; }
    if (!sitzung.gruppe) { status('Verweise auf Einträge gibt es nur in einer Runde.'); return; }
    zoneWaehlen('zone-geteilt');
    if (!geteiltZeigen(art, ziel)) status(`„${ziel}“ nicht gefunden, die Suche zeigt Ähnliches.`);
  });

  // Neue Einträge in „Gemeinsam“ können neue Rückverweise an
  // Regeln bedeuten
  document.addEventListener('verweise-geaendert', (ev) => {
    if (ev.detail?.name === 'geteilt') regelnZeichnen($('regel-suche')?.value || '');
  });

  // Alle Kapitel auf- oder zuklappen (z. B. um am PC zu blättern)
  $('regel-alle-auf').addEventListener('click', () => {
    $$('#regel-liste .klapp-kapitel').forEach(d => { d.open = true; });
  });
  $('regel-alle-zu').addEventListener('click', () => {
    $$('#regel-liste details').forEach(d => { d.open = false; });
  });

  // Der Spieltisch schickt „hausregel-neu“, wenn die SL dort auf
  // „Hausregel aufschreiben“ tippt: Das Formular lebt hier.
  document.addEventListener('hausregel-neu', () => {
    zoneWaehlen('zone-regeln');
    hausregelFormularZeigen($('hausregel-sl'));
    $('hausregel-sl').scrollIntoView({ block: 'start' });
  });
  // Der Beute-Generator (beute.js) steht auch unter Spielleitung →
  // Tabellen. „Für alle festhalten“ füllt das Formular auf dem
  // Spieltisch vor, also dorthin wechseln.
  document.addEventListener('beute-festhalten', () => zoneWaehlen('zone-tisch'));
  // Module wechseln die Zone über dieses Ereignis (nachschlagen.js, sl.js)
  document.addEventListener('zone-zeigen', e => zoneWaehlen(e.detail));
  $('regel-suche').addEventListener('input', e => regelnZeichnen(e.target.value));

  const leiste = $('regel-schnell');
  leiste.innerHTML = REGEL_SCHNELLWAHL.map(([kurz, begriff]) =>
    `<button type="button" class="untertab" data-regel-begriff="${sicher(begriff)}">${sicher(kurz)}</button>`).join('')
    + '<button type="button" class="untertab" data-regel-begriff="">Alle</button>';
  // Achtung: data-regel-begriff landet als dataset.regelBegriff
  leiste.querySelectorAll('[data-regel-begriff]').forEach(k => k.addEventListener('click', () => {
    $('regel-suche').value = k.dataset.regelBegriff;
    regelnZeichnen(k.dataset.regelBegriff);
    leiste.querySelectorAll('.untertab').forEach(x => x.classList.toggle('aktiv', x === k && !!k.dataset.regelBegriff));
  }));
}

/* ============================================================
   WÜRFELLEISTE
   ============================================================ */

let wuerfelModus = 'normal';

/* ------------------------------------------------------------
   Würfeln in der App — standardmäßig AUS
   ------------------------------------------------------------
   Die meisten Runden würfeln mit echten Würfeln am Tisch und
   nutzen das Programm nur, um den Bonus abzulesen. Deshalb ist
   die Würfelleiste standardmäßig eingeklappt, und der
   Charakterbogen zeigt statt Würfeln-Knöpfen nur den Bonus an.
   Wer in der App würfeln will, klappt es über den Schalter auf —
   die Einstellung merkt sich das Gerät (nicht die Runde). */
const WUERFELN_SCHLUESSEL = 'dew:wuerfelnInApp';

export function wuerfelnAktiv() {
  return localStorage.getItem(WUERFELN_SCHLUESSEL) === 'ja';
}

function wuerfelnUmschalten(aktiv) {
  try { localStorage.setItem(WUERFELN_SCHLUESSEL, aktiv ? 'ja' : 'nein'); } catch (e) {}
  $('wuerfel-koerper').hidden = !aktiv;
  // Der Charakterbogen zeigt Würfeln-Knöpfe nur, wenn diese
  // Einstellung an ist — neu zeichnen lassen.
  document.dispatchEvent(new CustomEvent('wuerfeln-umgeschaltet', { detail: { aktiv } }));
}

function wuerfelSchalterAufbauen() {
  const kontrolle = $('schalter-wuerfeln');
  const aktiv = wuerfelnAktiv();
  kontrolle.checked = aktiv;
  $('wuerfel-koerper').hidden = !aktiv;
  kontrolle.addEventListener('change', () => wuerfelnUmschalten(kontrolle.checked));
}

/** Wirft einen W20 nach dem gewählten Modus */
export function w20(modus = wuerfelModus) {
  if (modus === 'normal') { const w = wuerfel(20); return { wuerfe: [w], roh: w }; }
  const a = wuerfel(20), b = wuerfel(20);
  return { wuerfe: [a, b], roh: modus === 'vorteil' ? Math.max(a, b) : Math.min(a, b) };
}

/** Die vier Ergebnisse aus dem Regelheft */
export function auswerten(ergebnis, sg, roh) {
  if (roh === 20) return { text: 'Natürliche 20 — Erfolg und etwas Unerwartetes', klasse: 'erfolg' };
  if (roh === 1)  return { text: 'Natürliche 1 — Misserfolg mit Komplikation', klasse: 'misserfolg' };
  const d = ergebnis - sg;
  if (d >= 5)  return { text: `Erfolg mit Bonus (+${d})`, klasse: 'erfolg' };
  if (d >= 0)  return { text: `Erfolg (+${d})`, klasse: 'erfolg' };
  if (d >= -4) return { text: `ERFOLG MIT PREIS (${d})`, klasse: 'preis' };
  return { text: `Misserfolg mit Komplikation (${d})`, klasse: 'misserfolg' };
}

/**
 * Setzt Bonus und SG von außen und würfelt sofort.
 * Wird vom Charakterbogen benutzt: Tippen auf eine Fertigkeit
 * trägt den passenden Bonus ein und würfelt.
 */
export function wuerfelnMit(bonus, beschriftung = '') {
  $('wuerfel-bonus').value = bonus;
  wuerfelnAusfuehren(beschriftung);
}

function wuerfelnAusfuehren(beschriftung = '') {
  const bonus = parseInt($('wuerfel-bonus').value, 10) || 0;
  const sg    = parseInt($('wuerfel-sg').value, 10) || 15;

  const { wuerfe, roh } = w20();
  const ergebnis = roh + bonus;
  const urteil = auswerten(ergebnis, sg, roh);

  $('wuerfel-ergebnis').querySelector('.wuerfel-zahl').textContent = ergebnis;
  const textEl = $('wuerfel-ergebnis').querySelector('.wuerfel-text');
  textEl.textContent = (beschriftung ? beschriftung + ' — ' : '') + urteil.text;
  textEl.className = 'wuerfel-text ' + urteil.klasse;

  document.dispatchEvent(new CustomEvent('gewuerfelt', {
    detail: { wuerfe, bonus, sg, ergebnis, urteil, beschriftung }
  }));
}

function wuerfelleisteAufbauen() {
  $('btn-wuerfeln').addEventListener('click', () => wuerfelnAusfuehren());
  $$('#wuerfel-modus button').forEach(btn => {
    btn.addEventListener('click', () => {
      wuerfelModus = btn.dataset.modus;
      $$('#wuerfel-modus button').forEach(b => b.classList.toggle('aktiv', b === btn));
    });
  });
}

/* ============================================================
   START
   ============================================================ */

anmeldungAufbauen();
speicherleisteAufbauen();
gruppenSchirmKnoepfe();
zonenAufbauen();
kontoAufbauen();
vorschauAufbauen();
regelnAufbauen();
wuerfelleisteAufbauen();
wuerfelSchalterAufbauen();

Auth.beobachten(async (nutzer) => {
  sitzung.nutzer = nutzer;

  // Das Passwortfeld leeren, sobald die Anmeldung durch ist.
  // Bleibt es gefüllt im Dokument stehen, hält der Browser die
  // folgende Ansichtsänderung für ein abgeschicktes Formular
  // und fragt, ob er das Passwort speichern soll.
  if (nutzer) {
    $('ein-passwort').value = '';
    $('ein-name').value = '';
    // Wurde die E-Mail im Konto-Fenster geändert und bestätigt,
    // steht im Nutzerdokument noch die alte. Nebenbei angleichen.
    Auth.emailAbgleichen().catch(f => console.warn('E-Mail-Abgleich:', f.code));
  }

  if (!nutzer) {
    alleAbosBeenden();
    beendeCharakter(); beendeGeteilt(); beendeSL(); beendeSpieltisch(); beendeSuche(); beendeNachschlagen();
    sitzung.gruppe = null;
    zeigeSchirm('schirm-anmelden');
    return;
  }

  // Angemeldet — direkt in die zuletzt benutzte Runde springen.
  // Ausnahme: Es wartet eine Einladung per Link. Dann zur
  // Rundenwahl, dort steht der Beitreten-Knopf ganz oben.
  const letzte = localStorage.getItem('dew:letzteGruppe');
  if (letzte && !localStorage.getItem(LINK_SCHLUESSEL)) {
    gruppeOeffnen(letzte);
    // Falls die Runde nicht mehr erreichbar ist, fängt das der
    // Rückruf in gruppeOeffnen ab.
  } else {
    zeigeSchirm('schirm-gruppen');
    gruppenSchirmAufbauen();
  }
});

/* ============================================================
   EINLADUNG PER LINK
   ============================================================
   spiel.html?einladung=CODE

   Der Code wird beim Laden sofort gemerkt (localStorage) und aus
   der Adresszeile entfernt. So überlebt er Anmeldung UND
   Registrierung, auch wenn dabei die Seite neu lädt, und landet
   nicht versehentlich in einem Lesezeichen. Eingelöst wird er auf
   der Rundenwahl (gruppenSchirmAufbauen), mit einem Knopf, damit
   niemand ungefragt in einer Runde landet.
   ============================================================ */

const LINK_SCHLUESSEL = 'dew:einladungsCode';

function einladungAusLinkMerken() {
  const adresse = new URL(location.href);
  const code = adresse.searchParams.get('einladung');
  if (!code) return;
  try { localStorage.setItem(LINK_SCHLUESSEL, code.trim()); } catch (e) {}
  adresse.searchParams.delete('einladung');
  history.replaceState(null, '', adresse.pathname + adresse.search + adresse.hash);
}

function linkEinladungVergessen() {
  try { localStorage.removeItem(LINK_SCHLUESSEL); } catch (e) {}
}

/** Die wartende Link-Einladung (gid, name, code) oder null. Ein
    ungültiger Code wird einmal gemeldet und dann vergessen. */
async function offeneLinkEinladung() {
  let code = null;
  try { code = localStorage.getItem(LINK_SCHLUESSEL); } catch (e) {}
  if (!code) return null;

  const einladung = await Einladungen.lesen(code);
  if (!einladung) {
    linkEinladungVergessen();
    alert('Dieser Einladungslink gilt nicht mehr. Frag die Spielleitung nach dem aktuellen Link.');
    return null;
  }
  return einladung;
}

einladungAusLinkMerken();
try {
  $('anmelde-einladung').hidden = !localStorage.getItem(LINK_SCHLUESSEL);
} catch (e) {}

/* Dienst für den Offline-Betrieb */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
