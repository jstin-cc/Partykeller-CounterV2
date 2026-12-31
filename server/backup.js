import { validName, validFactTitle, validFactText } from './validate.js';
import { KINDS, MAX_GUESS } from './cup.js';
import { CLOCKS, MAX_CLOCK_SECONDS } from './cup-clock.js';

// Vollsicherung eines Bereichs (D-034): alles, was nötig ist, um den Bereich
// nach einem Laptop-/SD-Karten-Tausch identisch weiterlaufen zu lassen —
// Konten samt PIN-Hash, das komplette Getränke-Log, die Einstellungen
// (TV-Modus, Abend-Namen, QR-Adresse, Takte), die eigenen Fun-Facts und der
// Silvester Cup (D-145; fehlt in älteren Dateien).
// NICHT enthalten ist die .env: nur mit demselben TOKEN_SECRET bleiben auch die
// Logins auf den Handys gültig (D-006), Passwörter gehören ohnehin nicht in
// eine Datei, die im Chat oder auf einem USB-Stick landet.

export const BACKUP_FORMAT = 'partykeller-counter-backup';
export const BACKUP_VERSION = 1;

// Eine Sicherung kommt zwar vom Admin, wird aber praktisch ungeprüft in die DB
// geschrieben. Deshalb harte Obergrenzen gegen kaputte oder absurd große
// Dateien — großzügig über allem, was ein echter Keller je erreicht.
const LIMITS = { players: 1000, drinkLog: 300000, settings: 2000, facts: 200 };

const DRINKS = ['beer', 'shot', 'mix'];
// PIN-Hash-Format aus auth.js: 's1:<salt-hex>:<hash-hex>'; leer = Konto ohne PIN
const PIN_HASH = /^s1:[0-9a-f]+:[0-9a-f]+$/;

function fail(msg) {
  throw new Error(msg);
}

function list(data, key) {
  const rows = data[key];
  if (!Array.isArray(rows)) fail(`Sicherung unvollständig: „${key}" fehlt`);
  if (rows.length > LIMITS[key]) fail(`Zu viele Einträge in „${key}" (max. ${LIMITS[key]})`);
  return rows;
}

function str(value, max, label) {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) {
    fail(`Sicherung beschädigt: ${label}`);
  }
  return value;
}

// AUTOINCREMENT-IDs werden mit übernommen, damit ein wiederhergestellter Stand
// wirklich identisch ist. Fehlt die ID, vergibt SQLite eine neue.
function rowId(value, label) {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value <= 0) fail(`Sicherung beschädigt: ${label}`);
  return value;
}

function count(value, label) {
  if (!Number.isInteger(value) || value < 0 || value > 1_000_000) {
    fail(`Sicherung beschädigt: ${label}`);
  }
  return value;
}

// Prüft eine hochgeladene Sicherung vollständig durch und gibt sie in genau der
// Form zurück, in der db.importBackup() sie einspielt. Wirft mit einer für den
// Admin lesbaren Meldung, sobald irgendetwas nicht passt — lieber gar nicht
// einspielen als halb.
export function parseBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('Datei ist keine Sicherung');
  if (data.format !== BACKUP_FORMAT) fail('Datei ist keine Sicherung dieser App');
  if (data.version !== BACKUP_VERSION) {
    fail(`Sicherungs-Version ${data.version} wird nicht unterstützt (erwartet: ${BACKUP_VERSION})`);
  }

  const ids = new Set();
  const names = new Set();
  const players = list(data, 'players').map((p) => {
    if (!p || typeof p !== 'object') fail('Sicherung beschädigt: Nutzer-Eintrag');
    const id = str(p.id, 64, 'Nutzer-ID');
    if (!validName(p.name)) fail(`Ungültiger Name in der Sicherung: „${p.name}"`);
    const name = p.name.trim();
    if (ids.has(id)) fail(`Nutzer-ID doppelt in der Sicherung: ${id}`);
    // players.name ist UNIQUE COLLATE NOCASE — doppelte Namen würden erst beim
    // Schreiben auffallen, hier gibt es dafür eine verständliche Meldung.
    if (names.has(name.toLowerCase())) fail(`Name doppelt in der Sicherung: „${name}"`);
    ids.add(id);
    names.add(name.toLowerCase());
    const pinHash = typeof p.pin_hash === 'string' ? p.pin_hash : fail('Sicherung beschädigt: PIN');
    if (pinHash !== '' && !PIN_HASH.test(pinHash)) fail(`PIN-Hash unbrauchbar bei „${name}"`);
    return {
      id,
      name,
      pin_hash: pinHash,
      beers: count(p.beers, 'Bier-Zähler'),
      shots: count(p.shots, 'Shot-Zähler'),
      mixes: count(p.mixes, 'Mischen-Zähler'),
      hidden: p.hidden ? 1 : 0,
      created_at: str(p.created_at, 40, 'Anlegedatum'),
    };
  });

  const drinkLog = list(data, 'drinkLog').map((e) => {
    if (!e || typeof e !== 'object') fail('Sicherung beschädigt: Log-Eintrag');
    if (!ids.has(e.player_id)) fail('Log-Eintrag ohne passenden Nutzer in der Sicherung');
    if (!DRINKS.includes(e.drink)) fail(`Unbekanntes Getränk in der Sicherung: „${e.drink}"`);
    if (!Number.isInteger(e.ts) || e.ts <= 0) fail('Sicherung beschädigt: Zeitstempel');
    return { id: rowId(e.id, 'Log-ID'), player_id: e.player_id, drink: e.drink, ts: e.ts };
  });

  const keys = new Set();
  const settings = list(data, 'settings').map((s) => {
    if (!s || typeof s !== 'object') fail('Sicherung beschädigt: Einstellung');
    const key = str(s.key, 80, 'Einstellungs-Schlüssel');
    if (keys.has(key)) fail(`Einstellung doppelt in der Sicherung: ${key}`);
    keys.add(key);
    if (typeof s.value !== 'string' || s.value.length > 500) fail(`Einstellung unbrauchbar: ${key}`);
    return { key, value: s.value };
  });

  const facts = list(data, 'facts').map((f) => {
    if (!f || typeof f !== 'object') fail('Sicherung beschädigt: Fun-Fact');
    if (!validFactTitle(f.title) || !validFactText(f.text)) fail('Fun-Fact in der Sicherung ist zu lang oder leer');
    return {
      id: rowId(f.id, 'Fun-Fact-ID'),
      title: f.title.trim(),
      text: f.text.trim(),
      created_at: str(f.created_at, 40, 'Fun-Fact-Datum'),
    };
  });

  return { players, drinkLog, settings, facts, cup: data.cup === undefined ? null : parseCup(data.cup, ids) };
}

// Silvester Cup (D-145): Teams, Zuteilung, Spielplan, Wertungen, Quiz-
// Antworten und Time-Stop-Versuche; Verweise müssen in der Datei aufgehen
const CUP_LIMITS = { teams: 6, members: 1000, games: 20, results: 200, quiz: 5000, attempts: 5000, entries: 5000 };
function parseCup(cup, playerIds) {
  const bad = (what) => fail(`Sicherung beschädigt: Cup (${what})`);
  if (!cup || typeof cup !== 'object') bad('Aufbau');
  const rows = (key) => {
    if (!Array.isArray(cup[key]) || cup[key].length > CUP_LIMITS[key]) bad(key);
    return cup[key].map((r) => (r && typeof r === 'object' ? r : bad(key)));
  };
  const int = (v, min, max, what) => (Number.isSafeInteger(v) && v >= min && v <= max ? v : bad(what));
  const text = (v, max, what) => (typeof v === 'string' && v.length <= max ? v : bad(what));
  const id = (v, what) => int(v, 1, Number.MAX_SAFE_INTEGER, what);
  const ref = (set, v, what) => (set.has(v) ? v : bad(what));
  const MAX_MS = 24 * 3600_000;

  const teams = rows('teams').map((t) => ({
    id: id(t.id, 'Team'), name: text(t.name, 16, 'Teamname'), color: int(t.color, 1, 6, 'Teamfarbe'), pos: int(t.pos, 0, 1000, 'Team'),
  }));
  const teamIds = new Set(teams.map((t) => t.id));
  const members = rows('members').map((m) => ({
    player_id: ref(playerIds, m.player_id, 'Zuteilung'), team_id: ref(teamIds, m.team_id, 'Zuteilung'),
  }));
  const games = rows('games').map((g) => ({
    id: id(g.id, 'Spiel'),
    pos: int(g.pos, 0, 1000, 'Spiel'),
    name: text(g.name, 24, 'Spielname'),
    kind: KINDS.includes(g.kind) ? g.kind : bad('Spielart'),
    scoring: ['place', 'high', 'low'].includes(g.scoring) ? g.scoring : bad('Wertung'),
    unit: text(g.unit, 10, 'Einheit'),
    done_at: g.done_at === null ? null : id(g.done_at, 'Zeitpunkt'),
    quiz_set: text(g.quiz_set, 20, 'Fragensatz'),
    quiz_pos: int(g.quiz_pos, 0, 10000, 'Quiz'),
    // fehlt in Sicherungen von vor D-151 (dann stellt cup.restore den Plan um)
    bonus: g.bonus === undefined ? undefined : int(g.bonus, 0, 1, 'Bonus'),
    // fehlt in Sicherungen von vor D-154
    clock: g.clock === undefined || CLOCKS.includes(g.clock) ? g.clock : bad('Uhr'),
    clock_s: g.clock_s === undefined ? undefined : int(g.clock_s, 1, MAX_CLOCK_SECONDS, 'Uhr'),
    // fehlt in Sicherungen von vor D-160
    sets: g.sets === undefined ? undefined : int(g.sets, 1, 2, 'Sets'),
    set_points: g.set_points === undefined || /^\d{1,3}(,\d{1,3}){0,5}$/.test(g.set_points) ? g.set_points : bad('Sets'),
    // fehlt in Sicherungen von vor D-164
    answer: g.answer === undefined || g.answer === null ? g.answer : int(g.answer, 1, MAX_GUESS, 'Richtige Zahl'),
  }));
  const gameIds = new Set(games.map((g) => g.id));
  return {
    teams,
    members,
    games,
    results: rows('results').map((r) => ({
      game_id: ref(gameIds, r.game_id, 'Wertung'),
      team_id: ref(teamIds, r.team_id, 'Wertung'),
      place: int(r.place, 1, 6, 'Platz'),
      value: r.value === null || Number.isFinite(r.value) ? r.value : bad('Wert'),
      grp: r.grp === undefined ? 0 : int(r.grp, 0, 2, 'Sets'),
    })),
    quiz: rows('quiz').map((q) => ({
      game_id: ref(gameIds, q.game_id, 'Quiz'),
      idx: int(q.idx, 0, 10000, 'Quiz'),
      team_id: ref(teamIds, q.team_id, 'Quiz'),
      answer: int(q.answer, 0, 3, 'Quiz'),
      ms: int(q.ms, 0, MAX_MS, 'Quiz'),
      points: int(q.points, 0, 1000, 'Quiz'),
    })),
    attempts: rows('attempts').map((a) => ({
      id: id(a.id, 'Versuch'),
      game_id: ref(gameIds, a.game_id, 'Versuch'),
      team_id: ref(teamIds, a.team_id, 'Versuch'),
      player_id: text(a.player_id, 64, 'Versuch'),
      name: text(a.name, 24, 'Versuch'),
      target_ms: int(a.target_ms, 0, MAX_MS, 'Versuch'),
      ms: int(a.ms, 0, MAX_MS, 'Versuch'),
    })),
    // fehlt in Sicherungen von vor D-155
    entries: (cup.entries === undefined ? [] : rows('entries')).map((e) => ({
      game_id: ref(gameIds, e.game_id, 'Eintrag'),
      round: text(e.round, 255, 'Eintrag'),
      team_id: ref(teamIds, e.team_id, 'Eintrag'),
      value: int(e.value, 0, MAX_GUESS, 'Eintrag'),
    })),
  };
}
