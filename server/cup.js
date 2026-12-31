import crypto from 'node:crypto';
import { quizSets } from './cup-quiz.js';
import { geoPlaces } from './cup-geo.js';
import { CLOCKS, MAX_CLOCK_SECONDS, isTimed, createClocks } from './cup-clock.js';

// Silvester Cup (D-133): Minigame-Show mit Teams, im Admin zuschaltbar und
// sonst unsichtbar. Teams, Spiele und Ergebnisse liegen in eigenen Tabellen
// der Bereichs-Datenbank; laufende Phasen (Frage offen, Time Stop läuft) nur
// im Speicher, die Uhren der Ergebnis-Spiele in der DB (cup-clock.js). Alles,
// was gewertet wird (Antworten, Versuche, Ergebnisse), steht sofort in der DB — ein Neustart verliert höchstens eine offene Frage.
//
// Nach außen geht ein einziger, für alle gleicher Stand (type 'cup'): die
// Frage erst, wenn sie auf dem TV steht, die Lösung erst bei der Auflösung,
// fremde Antworten nur als „eingeloggt".

export const CUP_VIEWS = ['off', 'teams', 'intro', 'game', 'board', 'final'];
export const KINDS = ['result', 'quiz', 'timestop', 'geo', 'music', 'guess'];
const SCORINGS = ['place', 'high', 'low'];
const QUIZ_SECONDS = 20;
const REVEAL_SECONDS = 8;     // Auflösung steht so lange, dann kommt die nächste Frage
const COUNTDOWN_SECONDS = 5;  // Anlauf vor der ersten Frage
const ALL_IN_MS = 1000;       // alle geantwortet: so lange bis zur Auflösung
const MAX_TEAMS = 6;
const MAX_GAMES = 20;
const DEFAULT_POINTS = [4, 3, 2, 1];

const DEFAULT_TEAMS = ['Korken', 'Konfetti', 'Kater', 'Wunderkerze'];
// [Name, Art, Wertung, Einheit, Bonus] — das Bonusspiel ist der Tiebreaker (D-151).
// Die Uhren (D-154) kommen über CLOCK_PLAN dazu.
const DEFAULT_GAMES = [
  ['Quiz', 'quiz', 'high', 'Punkte'],
  ['Geo Guesser', 'geo', 'high', 'Punkte'],
  ['Lieder raten / Baseline', 'music', 'high', 'Punkte'],
  ['Turmbau', 'result', 'high', 'cm'],
  ['Bierdeckel im Fass', 'guess', 'low', 'daneben'],
  ['Bier erraten', 'result', 'high', 'richtig'],
  ['Zeit Stoppen', 'timestop', 'low', 's'],
  ['Blind Bauen', 'result', 'place', ''],
  ['Brezel rausbrechen', 'result', 'place', '', 1],
];
// Bauen mit zwei verschiedenen Sets: Punkte für Platz 1, 2, 3 im eigenen Set
const SET_POINTS = '5,3,1';
const CLOCK_SECONDS = 15 * 60;
// Schätzspiel (D-164): Zeit zum Tippen, größte Zahl
const GUESS_SECONDS = 10 * 60;
const GUESS_GRACE_MS = 1500;   // Tipp in letzter Sekunde, der noch durchs WLAN muss
export const MAX_GUESS = 999_999;
// Name -> Uhr; der erste Treffer gilt
const CLOCK_PLAN = [[/turm/i, 'down'], [/brezel/i, 'watch'], [/renn/i, 'person'], [/bau/i, 'teams']];
// Startplan vor D-151 -> neuer Name; die Reihenfolge ist die neue
const OLD_PLAN = new Map([
  ['Quiz', 'Quiz'], ['Orte erraten', 'Geo Guesser'], ['Musikquiz', 'Lieder raten / Baseline'],
  ['Turmbau', 'Turmbau'], ['Autorennen', 'Lukas Rennspiel'], ['Biersorten', 'Bier erraten'],
  ['Time Stop', 'Zeit Stoppen'], ['Geschicklichkeit', 'Blind Bauen'], ['Brezel rausbrechen', 'Brezel rausbrechen'],
]);

const validText = (s, max) => typeof s === 'string' && s.trim().length >= 1 && s.trim().length <= max;
const isId = (n) => Number.isSafeInteger(n) && n > 0;

// Plätze mit Gleichstand (1, 1, 3): gleicher Wert, gleicher Platz
export function placesFrom(entries, dir) {
  const sorted = [...entries].sort((a, b) => (dir === 'low' ? a.value - b.value : b.value - a.value));
  let place = 0;
  let prev = null;
  return sorted.map((e, i) => {
    if (prev === null || e.value !== prev) place = i + 1;
    prev = e.value;
    return { ...e, place };
  });
}

export function createCup(area, { sqlite, dataDir }) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS cup_teams (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL,
      color INTEGER NOT NULL,
      pos   INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cup_members (
      player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
      team_id   INTEGER NOT NULL REFERENCES cup_teams(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS cup_games (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      pos      INTEGER NOT NULL,
      name     TEXT NOT NULL,
      kind     TEXT NOT NULL,
      scoring  TEXT NOT NULL DEFAULT 'place',
      unit     TEXT NOT NULL DEFAULT '',
      mult     INTEGER NOT NULL DEFAULT 1,
      done_at  INTEGER,
      quiz_set TEXT NOT NULL DEFAULT 'probe',
      quiz_pos INTEGER NOT NULL DEFAULT 0,
      bonus    INTEGER NOT NULL DEFAULT 0,
      clock    TEXT NOT NULL DEFAULT 'none',
      clock_s  INTEGER NOT NULL DEFAULT 900,
      clock_state TEXT NOT NULL DEFAULT '',
      sets     INTEGER NOT NULL DEFAULT 1,
      set_points TEXT NOT NULL DEFAULT '5,3,1',
      answer   INTEGER
    );
    CREATE TABLE IF NOT EXISTS cup_results (
      game_id INTEGER NOT NULL REFERENCES cup_games(id) ON DELETE CASCADE,
      team_id INTEGER NOT NULL REFERENCES cup_teams(id) ON DELETE CASCADE,
      place   INTEGER NOT NULL,
      value   REAL,
      PRIMARY KEY (game_id, team_id)
    );
    CREATE TABLE IF NOT EXISTS cup_quiz (
      game_id INTEGER NOT NULL REFERENCES cup_games(id) ON DELETE CASCADE,
      idx     INTEGER NOT NULL,
      team_id INTEGER NOT NULL REFERENCES cup_teams(id) ON DELETE CASCADE,
      answer  INTEGER NOT NULL,
      ms      INTEGER NOT NULL,
      points  INTEGER NOT NULL,
      PRIMARY KEY (game_id, idx, team_id)
    );
    CREATE TABLE IF NOT EXISTS cup_attempts (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id   INTEGER NOT NULL REFERENCES cup_games(id) ON DELETE CASCADE,
      team_id   INTEGER NOT NULL REFERENCES cup_teams(id) ON DELETE CASCADE,
      player_id TEXT NOT NULL,
      name      TEXT NOT NULL,
      target_ms INTEGER NOT NULL,
      ms        INTEGER NOT NULL
    );
    -- Laufende Einträge je Team vor der Wertung: Geo Guesser je Ort (Name des
    -- Bilds) der Platz (D-155), Musik unter '' die Punkte (D-156), Schätzen
    -- unter 'guess' der Tipp (D-164)
    CREATE TABLE IF NOT EXISTS cup_entries (
      game_id INTEGER NOT NULL REFERENCES cup_games(id) ON DELETE CASCADE,
      round   TEXT NOT NULL,
      team_id INTEGER NOT NULL REFERENCES cup_teams(id) ON DELETE CASCADE,
      value   INTEGER NOT NULL,
      PRIMARY KEY (game_id, round, team_id)
    );
  `);

  const cols = new Set(sqlite.prepare('PRAGMA table_info(cup_games)').all().map((c) => c.name));
  const legacyPlan = !cols.has('bonus');
  if (legacyPlan) sqlite.exec('ALTER TABLE cup_games ADD COLUMN bonus INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('clock')) {
    sqlite.exec(`
      ALTER TABLE cup_games ADD COLUMN clock TEXT NOT NULL DEFAULT 'none';
      ALTER TABLE cup_games ADD COLUMN clock_s INTEGER NOT NULL DEFAULT 900;
      ALTER TABLE cup_games ADD COLUMN clock_state TEXT NOT NULL DEFAULT '';`);
  }

  // Zwei Sets (D-160): grp = Set, in dem der Platz gilt, 0 = unter allen
  if (!cols.has('sets')) {
    sqlite.exec(`
      ALTER TABLE cup_games ADD COLUMN sets INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE cup_games ADD COLUMN set_points TEXT NOT NULL DEFAULT '5,3,1';`);
  }
  // Schätzspiel (D-164): die richtige Zahl, NULL = noch keine
  if (!cols.has('answer')) sqlite.exec('ALTER TABLE cup_games ADD COLUMN answer INTEGER');
  if (!sqlite.prepare('PRAGMA table_info(cup_results)').all().some((c) => c.name === 'grp')) {
    sqlite.exec('ALTER TABLE cup_results ADD COLUMN grp INTEGER NOT NULL DEFAULT 0');
  }

  const st = {
    teams: sqlite.prepare('SELECT id, name, color, pos FROM cup_teams ORDER BY pos, id'),
    team: sqlite.prepare('SELECT * FROM cup_teams WHERE id = ?'),
    addTeam: sqlite.prepare('INSERT INTO cup_teams (name, color, pos) VALUES (?, ?, ?)'),
    updTeam: sqlite.prepare('UPDATE cup_teams SET name = ?, color = ? WHERE id = ?'),
    delTeam: sqlite.prepare('DELETE FROM cup_teams WHERE id = ?'),
    members: sqlite.prepare(
      `SELECT m.player_id AS id, m.team_id AS teamId, p.name
       FROM cup_members m JOIN players p ON p.id = m.player_id
       ORDER BY p.name COLLATE NOCASE`),
    memberOf: sqlite.prepare('SELECT team_id FROM cup_members WHERE player_id = ?'),
    setMember: sqlite.prepare(
      'INSERT INTO cup_members (player_id, team_id) VALUES (?, ?) ON CONFLICT(player_id) DO UPDATE SET team_id = excluded.team_id'),
    delMember: sqlite.prepare('DELETE FROM cup_members WHERE player_id = ?'),
    games: sqlite.prepare('SELECT * FROM cup_games ORDER BY bonus, pos, id'),
    game: sqlite.prepare('SELECT * FROM cup_games WHERE id = ?'),
    addGame: sqlite.prepare('INSERT INTO cup_games (pos, name, kind, scoring, unit, bonus) VALUES (?, ?, ?, ?, ?, ?)'),
    updGame: sqlite.prepare('UPDATE cup_games SET name = ?, kind = ?, scoring = ?, unit = ?, mult = 1, quiz_set = ? WHERE id = ?'),
    delGame: sqlite.prepare('DELETE FROM cup_games WHERE id = ?'),
    geoGame: sqlite.prepare("UPDATE cup_games SET kind = 'geo' WHERE name = 'Geo Guesser' AND kind = 'result' AND bonus = 0 AND done_at IS NULL"),
    migrateGame: sqlite.prepare('UPDATE cup_games SET name = ?, pos = ? WHERE id = ?'),
    setBonus: sqlite.prepare('UPDATE cup_games SET bonus = 1 WHERE id = ?'),
    setClock: sqlite.prepare('UPDATE cup_games SET clock = ?, clock_s = ? WHERE id = ?'),
    // Uhren mit einer Zeit je Team werten nach Zeit, nicht nach Platz
    timeScoring: sqlite.prepare("UPDATE cup_games SET scoring = 'low', unit = 's' WHERE clock IN ('person', 'teams') AND scoring = 'place' AND done_at IS NULL"),
    // Geo Guesser und Musik sammeln Punkte
    pointScoring: sqlite.prepare("UPDATE cup_games SET scoring = 'high' WHERE kind IN ('geo', 'music') AND done_at IS NULL"),
    entries: sqlite.prepare('SELECT round, team_id AS teamId, value FROM cup_entries WHERE game_id = ?'),
    setEntry: sqlite.prepare('INSERT INTO cup_entries (game_id, round, team_id, value) VALUES (?, ?, ?, ?) ON CONFLICT(game_id, round, team_id) DO UPDATE SET value = excluded.value'),
    delEntry: sqlite.prepare('DELETE FROM cup_entries WHERE game_id = ? AND round = ? AND team_id = ?'),
    entriesClear: sqlite.prepare("DELETE FROM cup_entries WHERE game_id = ? AND round <> 'set'"),
    entriesDrop: sqlite.prepare('DELETE FROM cup_entries WHERE game_id = ?'),   // samt Set-Zuteilung
    setSets: sqlite.prepare('UPDATE cup_games SET sets = ?, set_points = ? WHERE id = ?'),
    setKind: sqlite.prepare('UPDATE cup_games SET kind = ?, unit = ? WHERE id = ?'),
    setPos: sqlite.prepare('UPDATE cup_games SET pos = ? WHERE id = ?'),
    // Zeitpunkt der ersten Wertung: Eine spätere Korrektur macht das Spiel
    // nicht zum zuletzt gespielten (D-145)
    setDone: sqlite.prepare('UPDATE cup_games SET done_at = COALESCE(done_at, ?) WHERE id = ?'),
    clearDone: sqlite.prepare('UPDATE cup_games SET done_at = NULL WHERE id = ?'),
    setAnswer: sqlite.prepare('UPDATE cup_games SET answer = ? WHERE id = ?'),
    toGuess: sqlite.prepare("UPDATE cup_games SET name = 'Bierdeckel im Fass', kind = 'guess', scoring = 'low', unit = 'daneben', clock = 'down', clock_s = ?, clock_state = '', quiz_pos = 0 WHERE id = ?"),
    setQuizSet: sqlite.prepare('UPDATE cup_games SET quiz_set = ? WHERE id = ?'),
    setQuizPos: sqlite.prepare('UPDATE cup_games SET quiz_pos = ? WHERE id = ?'),
    results: sqlite.prepare('SELECT game_id AS gameId, team_id AS teamId, place, value, grp AS "set" FROM cup_results'),
    addResult: sqlite.prepare('INSERT INTO cup_results (game_id, team_id, place, value, grp) VALUES (?, ?, ?, ?, ?)'),
    clearResults: sqlite.prepare('DELETE FROM cup_results WHERE game_id = ?'),
    quizAnswer: sqlite.prepare('INSERT OR IGNORE INTO cup_quiz (game_id, idx, team_id, answer, ms, points) VALUES (?, ?, ?, ?, ?, ?)'),
    quizRows: sqlite.prepare('SELECT idx, team_id AS teamId, answer, points FROM cup_quiz WHERE game_id = ? AND idx = ?'),
    quizScores: sqlite.prepare('SELECT team_id AS teamId, SUM(points) AS points FROM cup_quiz WHERE game_id = ? GROUP BY team_id'),
    quizDropIdx: sqlite.prepare('DELETE FROM cup_quiz WHERE game_id = ? AND idx = ?'),
    quizClear: sqlite.prepare('DELETE FROM cup_quiz WHERE game_id = ?'),
    attempts: sqlite.prepare(
      'SELECT id, team_id AS teamId, player_id AS playerId, name, target_ms AS target, ms FROM cup_attempts WHERE game_id = ? ORDER BY id'),
    addAttempt: sqlite.prepare('INSERT INTO cup_attempts (game_id, team_id, player_id, name, target_ms, ms) VALUES (?, ?, ?, ?, ?, ?)'),
    delAttempt: sqlite.prepare('DELETE FROM cup_attempts WHERE id = ? AND game_id = ?'),
    attemptsClear: sqlite.prepare('DELETE FROM cup_attempts WHERE game_id = ?'),
  };

  const db = area.db;
  const clocks = createClocks({
    sqlite,
    attempts: (gameId) => st.attempts.all(gameId),
    addAttempt: (gameId, p, ms) => Number(st.addAttempt.run(gameId, p.teamId, p.playerId, p.name, 0, ms).lastInsertRowid),
    teamsOf: playing,
    setsOf,
    // Alle festhalten, sonst rückten die noch nicht gewählten beim Umsetzen nach
    setTeam: (g, sets, teamId, set) => sqlite.transaction(() => {
      for (const [id, n] of Object.entries({ ...sets, [teamId]: set })) st.setEntry.run(g.id, 'set', Number(id), n);
    })(),
    findPerson,
  });
  const fixScoring = () => { st.timeScoring.run(); st.pointScoring.run(); };
  const hasClock = (g) => g.kind === 'guess' || (g.kind === 'result' && g.clock !== 'none');
  // Nur eine Uhr läuft: Spielwechsel und Ausschalten halten die anderen an
  const haltClocks = (except = null) => { for (const g of st.games.all()) if (g.id !== except) clocks.halt(g); };

  const isOn = () => db.getSetting('cup_on', '0') === '1';
  const spoilerOn = () => db.getSetting('cup_spoiler', '1') !== '0';   // Schalter im Admin, ohne Wahl an (D-166)
  const ladder = () => {
    const raw = db.getSetting('cup_points', DEFAULT_POINTS.join(','));
    const nums = raw.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0);
    return nums.length ? nums : DEFAULT_POINTS;
  };
  // Cup-Punkte einer Wertung: der Bonus gibt keine, beim Bauen mit zwei Sets
  // gelten die Punkte des Spiels, der letzte Wert für alle weiteren Plätze
  const setPointsOf = (g) => g.set_points.split(',').map(Number);
  function pointsFor(g, r, pts) {
    if (g.bonus) return 0;
    if (!r.set) return pts[r.place - 1] ?? 0;
    const own = setPointsOf(g);
    return own[r.place - 1] ?? own.at(-1);
  }
  const regularDone = () => {
    const games = st.games.all().filter((g) => !g.bonus);
    return games.length > 0 && games.every((g) => g.done_at);
  };
  // Gleichstand an der Spitze, sobald alle normalen Spiele gewertet sind:
  // Ids der Teams auf Platz 1, sonst leer. Dann kommt das Bonusspiel von
  // selbst, und nur diese Teams spielen es (D-151).
  function tiedTeams() {
    if (!regularDone()) return [];
    const pts = ladder();
    const games = new Map(st.games.all().map((g) => [g.id, g]));
    const totals = new Map(st.teams.all().map((t) => [t.id, 0]));
    for (const r of st.results.all()) {
      totals.set(r.teamId, totals.get(r.teamId) + pointsFor(games.get(r.gameId), r, pts));
    }
    const max = Math.max(...totals.values());
    const top = [...totals].filter(([, n]) => n === max).map(([id]) => id);
    return top.length > 1 ? top : [];
  }
  // Ohne Gleichstand fragt die Spielleitung nach dem letzten Spiel nach (D-163):
  // cup_bonus '' = offen, 'no' = nicht nötig, 'yes' = trotzdem, dann spielen alle
  function bonusTeams() {
    const tied = tiedTeams();
    if (tied.length || !regularDone() || db.getSetting('cup_bonus', '') !== 'yes') return tied;
    const ids = st.teams.all().map((t) => t.id);
    const staffed = teamsWithMembers();
    return ids.some((id) => staffed.has(id)) ? ids.filter((id) => staffed.has(id)) : ids;
  }
  // Das Bonusspiel gilt nur als gewertet, wenn jedes gleichauf liegende Team
  // ein Ergebnis hat (eine Korrektur kann den Gleichstand verschieben)
  const bonusDone = (g, tied) => {
    const has = new Set(st.results.all().filter((r) => r.gameId === g.id).map((r) => r.teamId));
    return !!g.done_at && tied.length > 0 && tied.every((id) => has.has(id));
  };

  // Aktuelles Spiel; ohne (gültige) Wahl das erste offene, damit die
  // Spielleitung immer bei einem Spiel startet
  const currentId = () => {
    const id = Number(db.getSetting('cup_current', '0')) || null;
    const tied = bonusTeams();
    const games = st.games.all().filter((g) => !g.bonus || tied.length);
    if (games.some((g) => g.id === id)) return id;
    return (games.find((g) => !g.done_at) ?? games[0])?.id ?? null;
  };

  // Erstes Einschalten: Teams und Spielplan als Vorlage, alles änderbar
  function seedIfEmpty() {
    if (!st.teams.all().length) DEFAULT_TEAMS.forEach((n, i) => st.addTeam.run(n, i + 1, i + 1));
    if (!st.games.all().length) {
      DEFAULT_GAMES.forEach(([n, kind, scoring, unit, bonus], i) => st.addGame.run(i + 1, n, kind, scoring, unit, bonus ?? 0));
      planClocks();
      planSets();
      for (const g of st.games.all()) if (g.kind === 'guess') st.setClock.run('down', GUESS_SECONDS, g.id);
      adoptQuizSet();
    }
  }

  // Ganzen Cup löschen (D-159): Teams, Zuteilung, Spielplan und Wertungen, wie
  // beim ersten Einschalten. Eigene Fragen und Orte liegen in Dateien und
  // bleiben. Vorher entsteht eine Sicherung; klappt die nicht, bleibt alles.
  function wipe() {
    area.backups?.now('vor-cup-reset');
    stopQuizTimer(); quiz = null; ts = null;
    sqlite.transaction(() => {
      // Neue Nummern: Sonst hielten offene Seiten alte Eingaben für die der
      // neuen Spiele
      const tables = ['cup_teams', 'cup_games'].map((t) => [t, sqlite.prepare(`SELECT COALESCE(MAX(id), 0) AS n FROM ${t}`).get().n]);
      for (const [t] of tables) sqlite.prepare(`DELETE FROM ${t}`).run();   // der Rest fällt mit weg
      seedIfEmpty();
      for (const [t, n] of tables) sqlite.prepare(`UPDATE ${t} SET id = id + ?`).run(n + 100);   // Abstand, sonst stoßen die Nummern beim Verschieben zusammen
      db.setSetting('cup_points', DEFAULT_POINTS.join(','));
      db.setSetting('cup_current', '');
      db.setSetting('cup_view', 'teams');
    })();
    broadcast();
  }

  // Eigene Fragen verdrängen die Probe (D-153): Ein Quiz, das noch auf dem
  // Probesatz steht oder dessen Satz weg ist, bekommt den ersten eigenen.
  // Angefangene und gewertete Quizspiele bleiben, wie sie sind.
  function adoptQuizSet() {
    const sets = quizSets(dataDir);
    const own = sets.find((s) => s.id !== 'probe' && s.questions.length);
    for (const g of st.games.all()) {
      if (g.kind !== 'quiz' || g.done_at || g.quiz_pos || quiz?.gameId === g.id) continue;
      const known = g.quiz_set !== 'probe' && sets.some((s) => s.id === g.quiz_set);
      if (!known) st.setQuizSet.run(own?.id ?? 'probe', g.id);
    }
  }

  // Um eine Änderung an Fragen und Orten herum (D-153): Ein laufender Geo
  // Guesser bleibt beim selben Bild, auch wenn sich die Reihenfolge ändert.
  // Ist der Ort weg, geht es an seiner Stelle mit dem nächsten weiter.
  function changeContent(write) {
    const was = geoPlaces(dataDir);
    const held = st.games.all().filter((g) => g.kind === 'geo' && !g.done_at && g.quiz_pos)
      .map((g) => ({ id: g.id, ...geoStep(g) })).filter((h) => h.step);
    write();
    const now = geoPlaces(dataDir);
    for (const h of held) {
      const idx = now.places.findIndex((p) => p.img === h.place.img);
      const step = now.probe !== was.probe ? 0 : idx < 0 ? h.idx * 3 : idx * 3 + (h.step - 1) % 3 + 1;
      if (now.probe !== was.probe) st.entriesClear.run(h.id);
      st.setQuizPos.run(step, h.id);
    }
    if (!quizSets(dataDir).broken) adoptQuizSet();
  }

  // Plan von vor D-151 (Datenbank oder Sicherung) einmalig umstellen: Der
  // unveränderte Startplan bekommt die neuen Namen und die neue Reihenfolge,
  // in jedem Plan wird die Brezel zum Bonusspiel. Gewertetes bleibt, wie es ist.
  function migratePlan() {
    const games = st.games.all();
    if (games.some((g) => g.bonus)) return;
    const old = [...OLD_PLAN.keys()];
    if (games.length === old.length && !games.some((g) => g.done_at || g.quiz_pos)
      && old.every((n) => games.some((g) => g.name === n))) {
      for (const g of games) st.migrateGame.run(OLD_PLAN.get(g.name), old.indexOf(g.name) + 1, g.id);
    }
    const pretzel = games.find((g) => /brezel/i.test(g.name) && g.kind === 'result' && !g.done_at);
    if (pretzel && games.length > 1) st.setBonus.run(pretzel.id);
  }
  if (legacyPlan) sqlite.transaction(migratePlan)();

  // Plan von vor D-152: „Geo Guesser“ zeigt jetzt Bilder und Weltkarte. Nur
  // einmal, damit eine spätere eigene Wahl im Plan stehen bleibt; der Merker
  // steht in den Einstellungen und kommt so auch mit der Sicherung.
  function migrateGeo() {
    if (db.getSetting('cup_geo_plan', '0') === '1') return;
    st.geoGame.run();
    db.setSetting('cup_geo_plan', '1');
  }
  migrateGeo();

  // Uhren nach dem Spielnamen (D-154): beim ersten Anlegen und einmalig in
  // Plänen und Sicherungen von vorher; im Plan änderbar
  function planClocks() {
    for (const g of st.games.all()) {
      const clock = g.kind === 'result' && g.clock === 'none' && CLOCK_PLAN.find(([re]) => re.test(g.name))?.[1];
      if (clock) st.setClock.run(clock, CLOCK_SECONDS, g.id);
    }
    fixScoring();
  }
  function migrateClocks() {
    if (db.getSetting('cup_clock_plan', '0') === '1') return;
    planClocks();
    db.setSetting('cup_clock_plan', '1');
  }
  migrateClocks();

  // Plan von vor D-156: Lieder raten bekommt die Live-Punkte
  function migrateMusic() {
    if (db.getSetting('cup_music_plan', '0') === '1') return;
    for (const g of st.games.all()) {
      if (g.kind === 'result' && !g.bonus && !g.done_at && g.clock === 'none' && /lied|musik|song/i.test(g.name)) st.setKind.run('music', g.unit || 'Punkte', g.id);
    }
    fixScoring();
    db.setSetting('cup_music_plan', '1');
  }
  migrateMusic();

  // Plan von vor D-160: Beim Bauen gibt es zwei Lego-Sets
  function planSets() {
    for (const g of st.games.all()) {
      if (g.clock === 'teams' && !g.bonus && !g.done_at && /bau/i.test(g.name)) st.setSets.run(2, g.set_points, g.id);
    }
  }
  function migrateSets() {
    if (db.getSetting('cup_sets_plan', '0') === '1') return;
    planSets();
    db.setSetting('cup_sets_plan', '1');
  }
  migrateSets();

  // Plan von vor D-164: Das Schätzspiel tritt an die Stelle des Rennspiels. Ein
  // schon gewertetes Rennen bleibt stehen, bis seine Wertung verworfen wird.
  function planGuess() {
    const races = st.games.all().filter((g) => g.kind === 'result' && !g.bonus && /renn/i.test(g.name));
    for (const g of races.filter((x) => !x.done_at)) {
      st.attemptsClear.run(g.id);
      st.entriesDrop.run(g.id);
      st.toGuess.run(GUESS_SECONDS, g.id);
    }
    return races.every((g) => !g.done_at);
  }
  function migrateGuess() {
    if (db.getSetting('cup_guess_plan', '0') === '1') return;
    if (planGuess()) db.setSetting('cup_guess_plan', '1');
  }
  migrateGuess();

  // --- Laufende Phasen (nur im Speicher) ----------------------------------
  // Das Quiz läuft nach dem Start von selbst: Anlauf, dann je Frage 20 s,
  // Auflösung 8 s, nächste Frage, nach der letzten wird gewertet. Die
  // Spielleitung spielt selbst mit und sieht die Fragen nicht.
  let quiz = null;   // { gameId, set, idx, phase: 'countdown'|'question'|'reveal', startedAt, endsAt, hold, timer }
  let ts = null;     // { gameId, phase: 'ready'|'running'|'stopped', playerId, name, teamId, target, startedAt, attemptId }

  // Angesagte Spiele bleiben offen, auch wenn der Fernseher zwischendurch den
  // Stand zeigt (D-166); neu verdeckt wird mit dem Schalter oder „Alle löschen“
  const announced = () => new Set(db.getSetting('cup_announced', '').split(',').filter(Boolean).map(Number));
  function noteAnnounced() {
    const id = isOn() && ['intro', 'game'].includes(db.getSetting('cup_view', 'teams')) ? currentId() : null;
    const seen = announced();
    if (id && !seen.has(id)) db.setSetting('cup_announced', [...seen, id].join(','));
  }
  const broadcast = () => { noteAnnounced(); area.broadcastCup?.(); area.backups?.changed(); };

  function stopQuizTimer() {
    if (quiz?.timer) clearTimeout(quiz.timer);
    if (quiz) quiz.timer = null;
  }
  function schedule(ms, fn) {
    stopQuizTimer();
    quiz.timer = setTimeout(fn, ms);
    quiz.timer.unref?.();
  }

  // Gewählter Satz, null wenn er fehlt (Datei weg oder kaputt) — dann startet
  // das Quiz nicht, statt still auf die Probefragen auszuweichen. Ein
  // laufendes Quiz behält den Satz, mit dem es gestartet ist (D-145).
  function quizSet(game) {
    if (quiz?.gameId === game.id && quiz.set) return quiz.set;
    return quizSets(dataDir).find((s) => s.id === game.quiz_set) ?? null;
  }
  const quizQuestion = (game, idx) => quizSet(game)?.questions[idx] ?? null;

  // Geo Guesser (D-152): Der Schritt steht in quiz_pos und damit in der DB —
  // auf dem Bildschirm kleben echte Sticker, ein Neustart muss an derselben
  // Stelle weitermachen. 0 = noch nicht gestartet, dann je Ort drei Schritte:
  // Bild, Karte, Auflösung.
  function geoStep(g) {
    const { dir, places } = geoPlaces(dataDir);
    const step = Math.min(g.quiz_pos, places.length * 3);
    if (!step) return { step, phase: 'idle', count: places.length };
    const idx = Math.floor((step - 1) / 3);
    return { step, phase: ['photo', 'map', 'solution'][(step - 1) % 3], idx, count: places.length, dir, place: places[idx] };
  }

  // Teams, die überhaupt antworten können (mit mindestens einem Handy)
  function teamsWithMembers() {
    return new Set(st.members.all().map((m) => m.teamId));
  }

  // Teams, die mitspielen: beim Bonus die aus bonusTeams(). Teams ohne Leute
  // zählen nicht, sonst wären nie alle gestoppt bzw. eingetragen.
  function playing(g) {
    const tied = g.bonus ? bonusTeams() : null;
    const ids = st.teams.all().map((t) => t.id).filter((id) => !tied || tied.includes(id));
    const staffed = teamsWithMembers();
    return ids.some((id) => staffed.has(id)) ? ids.filter((id) => staffed.has(id)) : ids;
  }

  // Schätzen (D-164): Der Schritt der Auflösung steht in quiz_pos: 0 = die Teams
  // tippen, 1 = die richtige Zahl, dann je Schritt ein Team, das am weitesten
  // daneben liegt zuerst. Gleich weit daneben kommt zusammen.
  function guessState(g) {
    const guesses = st.entries.all(g.id).filter((r) => r.round === 'guess');
    if (g.answer == null) return { guesses, step: 0, steps: 0, shown: [] };
    const ranked = placesFrom(guesses.map((r) => ({ teamId: r.teamId, guess: r.value, value: Math.abs(r.value - g.answer) })), 'low');
    const diffs = [...new Set(ranked.map((r) => r.value))].sort((a, b) => b - a);
    const steps = guesses.length ? 1 + diffs.length : 0;
    const step = Math.min(g.quiz_pos, steps);
    const open = new Set(diffs.slice(0, Math.max(0, step - 1)));
    return { guesses, step, steps, ranked, shown: ranked.filter((r) => open.has(r.value)) };
  }
  const guessRev = new Map();   // Team -> Zeitpunkt des letzten Tipps: Die Handys des Teams holen ihn dann neu

  function saveGuess(g, teamId, value) {
    if (!Number.isInteger(value) || value < 1 || value > MAX_GUESS) throw new Error('Bitte eine ganze Zahl ab 1 eingeben');
    if (g.done_at || g.quiz_pos) throw new Error('Schon aufgelöst');
    st.setEntry.run(g.id, 'guess', teamId, value);
    guessRev.set(teamId, Date.now());
    broadcast();
  }

  // Tipp vom Handy: jede Person im Team, bis die Zeit um ist oder aufgelöst wird
  function guess(playerId, value) {
    requireOn();
    const teamId = st.memberOf.get(playerId)?.team_id;
    if (!teamId) throw new Error('Du bist in keinem Team');
    const g = st.game.get(currentId());
    if (g?.kind !== 'guess') throw new Error('Gerade wird nicht geschätzt');
    const phase = clocks.live(g).phase;
    if (phase === 'idle') throw new Error('Das Spiel hat noch nicht angefangen');
    if (phase === 'over' && clocks.overFor(g) > GUESS_GRACE_MS) throw new Error('Die Zeit ist um');
    saveGuess(g, teamId, value);
    return value;
  }
  // Tipp des eigenen Teams, fremde bleiben geheim
  function ownGuess(playerId) {
    const g = isOn() ? st.game.get(currentId()) : null;
    const teamId = st.memberOf.get(playerId)?.team_id;
    if (g?.kind !== 'guess' || !teamId) return null;
    return st.entries.all(g.id).find((r) => r.round === 'guess' && r.teamId === teamId)?.value ?? null;
  }

  // Richtige Zahl, nur für die Spielleitung; null = noch keine
  function setAnswer(id, value) {
    const g = requireGame(id);
    if (g.kind !== 'guess') throw new Error('Das ist kein Schätzspiel');
    if (value !== null && !(Number.isInteger(value) && value >= 1 && value <= MAX_GUESS)) throw new Error('Richtige Zahl: ganze Zahl ab 1');
    if (g.done_at || g.quiz_pos) throw new Error('Schon aufgelöst');
    st.setAnswer.run(value, g.id);
    broadcast();
  }

  // Wer welches Set baut: { teamId: 1 | 2 }, null = alle dasselbe. Ohne Wahl die
  // erste Hälfte Set 1. Unter vier Teams wären das keine Gruppen.
  function setsOf(g) {
    if (g.kind !== 'result' || g.clock !== 'teams' || g.sets !== 2 || g.bonus) return null;
    const ids = playing(g);
    if (ids.length < 4) return null;
    const out = Object.fromEntries(st.entries.all(g.id).filter((r) => r.round === 'set' && ids.includes(r.teamId)).map((r) => [r.teamId, r.value]));
    for (const id of ids) out[id] ??= Object.values(out).filter((n) => n === 1).length < Math.ceil(ids.length / 2) ? 1 : 2;
    return out;
  }

  // Geo Guesser: Plätze am gezeigten Ort und Punkte aus allen Orten. Der
  // letzte Platz gibt einen Punkt, jeder Platz davor einen mehr.
  function geoRanks(g, place) {
    const teams = playing(g);
    const rows = st.entries.all(g.id);
    const points = Object.fromEntries(teams.map((id) => [id, 0]));
    for (const r of rows) if (r.teamId in points) points[r.teamId] += Math.max(0, teams.length + 1 - r.value);
    const ranks = Object.fromEntries(rows.filter((r) => r.round === place?.img).map((r) => [r.teamId, r.value]));
    return { teams, points, ranks };
  }
  // Aufgelöster Ort, bei dem noch ein Team fehlt
  function geoOpen(g) {
    const { phase, place } = geoStep(g);
    if (phase !== 'solution') return false;
    const { teams, ranks } = geoRanks(g, place);
    return !teams.every((id) => ranks[id]);
  }

  // Konto mit Team, das jetzt dran ist (Time Stop, Uhr je Person)
  function findPerson(playerId) {
    const p = typeof playerId === 'string' ? db.getPlayer(playerId) : null;
    if (!p) throw new Error('Konto nicht gefunden');
    const teamId = st.memberOf.get(p.id)?.team_id;
    if (!teamId) throw new Error('Person ist in keinem Team');
    return { playerId: p.id, name: p.name, teamId };
  }

  function quizEntries(g) {
    const scores = new Map(st.quizScores.all(g.id).map((r) => [r.teamId, r.points]));
    const playing = teamsWithMembers();
    return st.teams.all().filter((t) => playing.has(t.id) || scores.has(t.id))
      .map((t) => ({ teamId: t.id, value: scores.get(t.id) ?? 0 }));
  }

  // Quiz abschließen: Quizpunkte -> Platzierung
  function finishQuiz(g) {
    stopQuizTimer();
    quiz = null;
    const entries = quizEntries(g);
    if (!entries.length) return false;
    saveResults(g.id, placesFrom(entries, 'high'));
    db.setSetting('cup_view', 'game');
    return true;
  }

  function askNext() {
    const g = quiz && st.game.get(quiz.gameId);
    if (!g || g.done_at) { stopQuizTimer(); quiz = null; broadcast(); return; }
    if (!quizQuestion(g, g.quiz_pos)) { finishQuiz(g); broadcast(); return; }
    const now = Date.now();
    Object.assign(quiz, { idx: g.quiz_pos, phase: 'question', startedAt: now, endsAt: now + QUIZ_SECONDS * 1000, allIn: null });
    st.setQuizPos.run(g.quiz_pos + 1, g.id);
    schedule(QUIZ_SECONDS * 1000 + 300, revealQuiz);
    broadcast();
  }

  function revealQuiz() {
    if (!quiz || quiz.phase !== 'question') return;
    quiz.phase = 'reveal';
    quiz.endsAt = Date.now() + REVEAL_SECONDS * 1000;
    if (quiz.hold) stopQuizTimer();
    else schedule(REVEAL_SECONDS * 1000, askNext);
    broadcast();
  }

  // --- Stand für alle -----------------------------------------------------
  function snapshot() {
    if (!isOn()) return { type: 'cup', on: false, spoiler: spoilerOn() };
    const pts = ladder();
    const teams = st.teams.all();
    const members = st.members.all();
    const games = st.games.all();
    const results = st.results.all();
    const totals = new Map(teams.map((t) => [t.id, 0]));
    const tie = tiedTeams().length > 0;
    const tied = bonusTeams();
    const seen = announced();
    const allGames = games.map((g) => {
      const done = g.bonus ? bonusDone(g, tied) : !!g.done_at;
      // Das Bonusspiel gibt keine Punkte, es entscheidet nur den Gleichstand
      const rs = results.filter((r) => r.gameId === g.id && (!g.bonus || (done && tied.includes(r.teamId))))
        .map((r) => ({ ...r, points: pointsFor(g, r, pts) }))
        .sort((a, b) => a.place - b.place || a.set - b.set);
      if (done) rs.forEach((r) => totals.set(r.teamId, (totals.get(r.teamId) ?? 0) + r.points));
      return {
        id: g.id, pos: g.pos, name: g.name, kind: g.kind, scoring: g.scoring, unit: g.unit,
        done, doneAt: done ? g.done_at : null, quizSet: g.quiz_set, quizPos: g.quiz_pos, results: rs,
        clock: g.kind === 'result' ? g.clock : 'none', clockSeconds: g.clock_s, sets: g.sets, setPoints: setPointsOf(g),
        ...(seen.has(g.id) ? { announced: true } : {}),
        ...(g.kind === 'guess' ? { ready: g.answer != null } : {}),   // die Zahl selbst erst bei der Auflösung (liveFor)
        ...(g.bonus ? { bonus: true, teams: tied, tie } : {}),
      };
    });
    const gamesOut = allGames.filter((g) => !g.bonus || tied.length);
    const cur = gamesOut.find((g) => g.id === currentId()) ?? null;
    const sets = quizSets(dataDir);
    const geo = geoPlaces(dataDir);
    return {
      type: 'cup',
      on: true,
      spoiler: spoilerOn(),
      serverNow: Date.now(),
      view: db.getSetting('cup_view', 'teams'),
      points: pts,
      teams: teams.map((t) => ({
        ...t,
        members: members.filter((m) => m.teamId === t.id).map(({ id, name }) => ({ id, name })),
        total: totals.get(t.id) ?? 0,
      })),
      games: gamesOut,
      spare: allGames.filter((g) => !gamesOut.includes(g)),   // Bonusspiel, solange es keiner braucht (nur für den Plan)
      // Nur die Spielleitung zeigt das: offen, abgelehnt oder ohne Gleichstand verlangt
      bonusAsk: !tie && regularDone() && games.some((g) => g.bonus) ? db.getSetting('cup_bonus', '') || 'open' : null,
      current: cur?.id ?? null,
      quizSets: sets.map((s) => ({ id: s.id, name: s.name, count: s.questions.length, bad: s.bad ?? 0 })),
      quizBroken: sets.broken,
      geo: { count: geo.places.length, probe: geo.probe, bad: geo.bad, broken: geo.broken },
      live: cur ? liveFor(cur) : null,
    };
  }

  function liveFor(game) {
    if (game.kind === 'quiz') {
      const g = st.game.get(game.id);
      const set = quizSet(g);
      const scores = Object.fromEntries(st.quizScores.all(g.id).map((r) => [r.teamId, r.points]));
      const out = {
        kind: 'quiz', gameId: g.id, setName: set?.name ?? null, count: set?.questions.length ?? 0, asked: g.quiz_pos,
        seconds: QUIZ_SECONDS, revealSeconds: REVEAL_SECONDS, phase: 'idle', scores,
      };
      if (quiz && quiz.gameId === g.id && quiz.phase === 'countdown') {
        Object.assign(out, { phase: 'countdown', idx: quiz.idx, endsAt: quiz.endsAt });
      } else if (quiz && quiz.gameId === g.id) {
        const question = quizQuestion(g, quiz.idx);
        const rows = st.quizRows.all(g.id, quiz.idx);
        Object.assign(out, {
          phase: quiz.phase, idx: quiz.idx, q: question?.q ?? '', a: question?.a ?? [],
          endsAt: quiz.endsAt, hold: !!quiz.hold, locked: rows.map((r) => r.teamId), allIn: quiz.allIn ?? null,
        });
        if (quiz.phase === 'reveal') {
          out.ok = question?.ok ?? null;
          out.answers = Object.fromEntries(rows.map((r) => [r.teamId, { a: r.answer, points: r.points }]));
        }
      }
      return out;
    }
    if (game.kind === 'timestop') {
      const out = { kind: 'timestop', gameId: game.id, phase: 'idle', attempts: st.attempts.all(game.id) };
      if (ts && ts.gameId === game.id) {
        Object.assign(out, {
          phase: ts.phase, playerId: ts.playerId, name: ts.name, teamId: ts.teamId,
          target: ts.target, startedAt: ts.startedAt ?? null, attemptId: ts.attemptId ?? null,
        });
      }
      return out;
    }
    if (game.kind === 'geo') {
      // Name und Lage erst bei der Auflösung, das Bild holt sich der TV (geoImage)
      const g = st.game.get(game.id);
      const { step, phase, idx, count, dir, place } = geoStep(g);
      const out = { kind: 'geo', gameId: game.id, step, phase, idx, count, ...geoRanks(g, place) };
      // Kennung des Bilds: Sonst zeigt der TV nach einer Änderung an den Orten
      // unter derselben Nummer noch das alte aus seinem Speicher
      if (place) out.v = crypto.createHash('sha1').update(dir + place.img).digest('hex').slice(0, 8);
      if (phase === 'solution') Object.assign(out, { name: place.name, country: place.country, lat: place.lat, lon: place.lon });
      return out;
    }
    const g = st.game.get(game.id);
    if (g.kind === 'music') {
      const teams = playing(g);
      const points = Object.fromEntries(teams.map((id) => [id, 0]));
      for (const r of st.entries.all(g.id)) if (r.teamId in points) points[r.teamId] = r.value;
      return { kind: 'music', gameId: g.id, teams, points };
    }
    if (g.kind === 'guess') {
      // Wer getippt hat, sehen alle; Tipps und richtige Zahl kommen Schritt für Schritt
      const { guesses, step, steps, shown } = guessState(g);
      const { mode, seconds, phase, base, from } = clocks.live(g);
      return {
        kind: 'guess', gameId: g.id, mode, seconds, phase, base, from, step, steps,
        teams: [...new Set([...playing(g), ...guesses.map((r) => r.teamId)])],
        locked: Object.fromEntries(guesses.map((r) => [r.teamId, guessRev.get(r.teamId) ?? 1])),
        ...(step ? { answer: g.answer, shown } : {}),
      };
    }
    return hasClock(g) ? clocks.live(g) : { kind: 'result', gameId: g.id };
  }

  // Bild des Orts, der gerade dran ist, sonst null: Künftige Orte lassen sich
  // nicht vorab abrufen
  function geoImage(idx) {
    const g = isOn() ? st.game.get(currentId()) : null;
    if (g?.kind !== 'geo') return null;
    const cur = geoStep(g);
    return cur.place && cur.idx === idx ? { dir: cur.dir, file: cur.place.img } : null;
  }

  // --- Ergebnisse festschreiben ------------------------------------------
  const saveResults = sqlite.transaction((gameId, rows) => {
    const g = st.game.get(gameId);
    if (!g.bonus && !g.done_at) db.setSetting('cup_bonus', '');   // neu gewertet: neu fragen
    st.clearResults.run(gameId);
    for (const r of rows) st.addResult.run(gameId, r.teamId, r.place, r.value ?? null, r.set ?? 0);
    st.setDone.run(Date.now(), gameId);
  });

  function requireGame(id) {
    const g = isId(id) ? st.game.get(id) : null;
    if (!g) throw new Error('Spiel nicht gefunden');
    return g;
  }
  function requireTeam(id) {
    const t = isId(id) ? st.team.get(id) : null;
    if (!t) throw new Error('Team nicht gefunden');
    return t;
  }
  function requireAdmin(auth) {
    if (auth?.role !== 'admin') throw new Error('Nur für Admins erlaubt');
  }
  function requireOn() {
    if (!isOn()) throw new Error('Der Cup ist nicht aktiv');
  }
  // Jede Cup-Aktion: Stand an alle, aber kein Getränke-State (false)
  const done = () => { broadcast(); return false; };

  const handlers = {
    cupSetOn(auth, { on }) {
      requireAdmin(auth);
      if (typeof on !== 'boolean') throw new Error('on muss boolean sein');
      if (on) seedIfEmpty();
      else { stopQuizTimer(); quiz = null; ts = null; haltClocks(); }
      db.setSetting('cup_on', on ? '1' : '0');
      return done();
    },

    cupSetSpoiler(auth, { on }) {
      requireAdmin(auth);
      if (typeof on !== 'boolean') throw new Error('on muss boolean sein');
      if (on && !spoilerOn()) db.setSetting('cup_announced', '');
      db.setSetting('cup_spoiler', on ? '1' : '0');
      return done();
    },

    cupSetView(auth, { view }) {
      requireAdmin(auth); requireOn();
      if (!CUP_VIEWS.includes(view)) throw new Error('Unbekannte Ansicht');
      db.setSetting('cup_view', view);
      return done();
    },

    cupSetPoints(auth, { points }) {
      requireAdmin(auth); requireOn();
      if (!Array.isArray(points) || points.length < 1 || points.length > MAX_TEAMS
        || !points.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
        throw new Error('Punkte: 1 bis 6 ganze Zahlen von 0 bis 100');
      }
      db.setSetting('cup_points', points.join(','));
      return done();
    },

    cupTeamAdd(auth) {
      requireAdmin(auth); requireOn();
      const teams = st.teams.all();
      if (teams.length >= MAX_TEAMS) throw new Error(`Höchstens ${MAX_TEAMS} Teams`);
      const used = new Set(teams.map((t) => t.color));
      const color = [1, 2, 3, 4, 5, 6].find((c) => !used.has(c)) ?? 1;
      st.addTeam.run(`Team ${teams.length + 1}`, color, (teams.at(-1)?.pos ?? 0) + 1);
      return done();
    },

    cupTeamUpdate(auth, { id, name, color }) {
      requireAdmin(auth); requireOn();
      requireTeam(id);
      if (!validText(name, 16)) throw new Error('Teamname: 1–16 Zeichen');
      if (!Number.isInteger(color) || color < 1 || color > 6) throw new Error('Ungültige Farbe');
      st.updTeam.run(name.trim(), color, id);
      return done();
    },

    cupTeamDelete(auth, { id }) {
      requireAdmin(auth); requireOn();
      requireTeam(id);
      if (st.teams.all().length <= 2) throw new Error('Mindestens zwei Teams');
      st.delTeam.run(id);
      return done();
    },

    cupSetMember(auth, { playerId, teamId }) {
      requireAdmin(auth); requireOn();
      if (typeof playerId !== 'string' || !db.getPlayer(playerId)) throw new Error('Konto nicht gefunden');
      if (teamId === null) st.delMember.run(playerId);
      else { requireTeam(teamId); st.setMember.run(playerId, teamId); }
      return done();
    },

    cupGameAdd(auth, { name, kind }) {
      requireAdmin(auth); requireOn();
      if (!validText(name, 24)) throw new Error('Spielname: 1–24 Zeichen');
      if (!KINDS.includes(kind)) throw new Error('Unbekannte Spielart');
      const games = st.games.all();
      if (games.length >= MAX_GAMES) throw new Error(`Höchstens ${MAX_GAMES} Spiele`);
      st.addGame.run((games.at(-1)?.pos ?? 0) + 1, name.trim(), kind,
        kind === 'timestop' || kind === 'guess' ? 'low' : kind === 'result' ? 'place' : 'high',
        kind === 'timestop' ? 's' : kind === 'guess' ? 'daneben' : kind === 'geo' || kind === 'music' ? 'Punkte' : '', 0);
      if (kind === 'guess') st.setClock.run('down', GUESS_SECONDS, st.games.all().filter((g) => !g.bonus).at(-1).id);
      return done();
    },

    cupGameUpdate(auth, { id, name, kind, scoring, unit, quizSet, clock, clockSeconds, sets, setPoints }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(id);
      if (!validText(name, 24)) throw new Error('Spielname: 1–24 Zeichen');
      if (!KINDS.includes(kind)) throw new Error('Unbekannte Spielart');
      if (g.bonus && kind !== 'result') throw new Error('Das Bonusspiel wird per Ergebnis gewertet');
      if (!SCORINGS.includes(scoring)) throw new Error('Unbekannte Wertung');
      if (typeof unit !== 'string' || unit.trim().length > 10) throw new Error('Einheit: höchstens 10 Zeichen');
      const set = quizSet ?? g.quiz_set;
      if (!quizSets(dataDir).some((s) => s.id === set)) throw new Error('Fragensatz nicht gefunden');
      const toGuess = kind === 'guess' && g.kind !== 'guess';
      const clk = kind === 'guess' ? 'down' : kind === 'result' ? clock ?? g.clock : 'none';
      const clkS = toGuess ? GUESS_SECONDS : clockSeconds ?? g.clock_s;
      if (!CLOCKS.includes(clk)) throw new Error('Unbekannte Uhr');
      if (!Number.isInteger(clkS) || clkS < 10 || clkS > MAX_CLOCK_SECONDS) throw new Error('Timer: 10 Sekunden bis 180 Minuten');
      const nSets = sets ?? g.sets;
      const sPts = setPoints ?? g.set_points.split(',').map(Number);
      if (nSets !== 1 && nSets !== 2) throw new Error('1 oder 2 Sets');
      if (!Array.isArray(sPts) || !sPts.length || sPts.length > MAX_TEAMS || !sPts.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
        throw new Error('Punkte je Set: ganze Zahlen von 0 bis 100');
      }
      // Anderer Satz oder andere Art: nicht mitten im laufenden Quiz
      if (quiz?.gameId === id && (kind !== 'quiz' || set !== g.quiz_set)) {
        if (!quiz.hold) throw new Error('Das Quiz läuft schon');
        stopQuizTimer(); quiz = null;
      }
      // Art festgelegt: Nur Ergebnis-Spiele wählen, Time Stop wertet nach
      // Abweichung, die übrigen nach Punkten
      const sc = kind === 'result' ? scoring : kind === 'timestop' || kind === 'guess' ? 'low' : 'high';
      if (kind !== g.kind && !g.done_at) st.entriesDrop.run(id);
      st.updGame.run(name.trim(), kind, sc, unit.trim() || (toGuess ? 'daneben' : ''), set, id);
      st.setClock.run(clk, clkS, id);
      st.setSets.run(nSets, sPts.join(','), id);
      fixScoring();
      // Andere Uhr: von vorn, gestoppte Zeiten gehören zur alten
      if (clk !== g.clock || (kind !== g.kind && !g.done_at)) {
        clocks.clear(id);
        if (isTimed(g.clock) && !g.done_at) st.attemptsClear.run(id);
      }
      // quiz_pos heißt beim Geo Guesser und beim Schätzen etwas anderes als beim Quiz
      if (kind !== g.kind && [kind, g.kind].some((k) => k === 'geo' || k === 'guess')) st.setQuizPos.run(0, id);
      if (set !== g.quiz_set && !g.done_at) { st.setQuizPos.run(0, id); st.quizClear.run(id); }
      return done();
    },

    cupGameDelete(auth, { id }) {
      requireAdmin(auth); requireOn();
      requireGame(id);
      if (quiz?.gameId === id) { stopQuizTimer(); quiz = null; }
      if (ts?.gameId === id) ts = null;
      st.delGame.run(id);
      return done();
    },

    cupGameMove(auth, { id, dir }) {
      requireAdmin(auth); requireOn();
      requireGame(id);
      if (dir !== -1 && dir !== 1) throw new Error('Richtung: -1 oder 1');
      const games = st.games.all().filter((g) => !g.bonus);   // der Bonus steht immer am Ende
      const i = games.findIndex((g) => g.id === id);
      if (i < 0) return false;
      const j = i + dir;
      if (j < 0 || j >= games.length) return false;
      [games[i], games[j]] = [games[j], games[i]];
      sqlite.transaction(() => games.forEach((g, k) => st.setPos.run(k + 1, g.id)))();
      return done();
    },

    // Antwort auf die Nachfrage nach dem letzten Spiel (D-163)
    cupBonus(auth, { play }) {
      requireAdmin(auth); requireOn();
      if (typeof play !== 'boolean') throw new Error('Ja oder nein');
      const bonus = st.games.all().find((g) => g.bonus);
      if (!bonus || !regularDone()) throw new Error('Erst alle Spiele werten');
      if (tiedTeams().length) throw new Error('Bei Gleichstand gehört das Bonusspiel dazu');
      haltClocks();
      db.setSetting('cup_bonus', play ? 'yes' : 'no');
      if (play) {
        db.setSetting('cup_current', String(bonus.id));
        db.setSetting('cup_view', 'intro');
      } else if (currentId() !== Number(db.getSetting('cup_current', '0'))) {
        // Das Bonusspiel war schon dran: zurück zum letzten Spiel und zum Stand
        db.setSetting('cup_current', String(st.games.all().filter((g) => !g.bonus).at(-1).id));
        db.setSetting('cup_view', 'board');
      }
      return done();
    },

    cupSetCurrent(auth, { id }) {
      requireAdmin(auth); requireOn();
      if (requireGame(id).bonus && !bonusTeams().length) throw new Error('Kein Gleichstand an der Spitze');
      // Spielwechsel beendet, was im alten Spiel noch läuft
      if (quiz && quiz.gameId !== id) { stopQuizTimer(); quiz = null; }
      if (ts && ts.gameId !== id) ts = null;
      haltClocks(id);
      db.setSetting('cup_current', String(id));
      return done();
    },

    // Spiel außerhalb der App: Platzierung oder Messwerte eintragen
    cupResultSave(auth, { gameId, results }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (!Array.isArray(results) || results.length < 1) throw new Error('Kein Ergebnis');
      const seen = new Set();
      for (const r of results) {
        requireTeam(r?.teamId);
        if (seen.has(r.teamId)) throw new Error('Team doppelt');
        seen.add(r.teamId);
      }
      if (g.kind === 'geo' && !g.done_at && geoOpen(g)) throw new Error('Erst alle Teams eintragen');
      if (g.bonus) {
        const tied = bonusTeams();
        if (!tied.length) throw new Error('Kein Gleichstand an der Spitze');
        if (seen.size !== tied.length || !tied.every((id) => seen.has(id))) {
          throw new Error('Bonus: Ergebnis für alle Teams eintragen, die mitspielen');
        }
        if (!bonusDone(g, tied)) st.clearDone.run(g.id);   // überholte Wertung: zählt neu
      }
      let rows;
      if (g.scoring === 'place') {
        const n = results.length;
        if (!results.every((r) => Number.isInteger(r.place) && r.place >= 1 && r.place <= n)) throw new Error('Ungültige Platzierung');
        rows = results.map((r) => ({ teamId: r.teamId, place: r.place, value: null }));
      } else {
        if (!results.every((r) => typeof r.value === 'number' && Number.isFinite(r.value) && Math.abs(r.value) < 1e9)) {
          throw new Error('Ungültiger Wert');
        }
        rows = placesFrom(results.map((r) => ({ teamId: r.teamId, value: r.value })), g.scoring);
      }
      // Zwei Sets: Plätze nur unter denen, die dasselbe gebaut haben
      const sets = setsOf(g);
      if (sets) {
        rows = [1, 2].flatMap((n) => {
          const mine = rows.filter((r) => sets[r.teamId] === n);
          return (g.scoring === 'place' ? mine : placesFrom(mine, g.scoring)).map((r) => ({ ...r, set: n }));
        }).concat(rows.filter((r) => !sets[r.teamId]));
      }
      clocks.halt(g);
      saveResults(g.id, rows);
      db.setSetting('cup_current', String(g.id));
      db.setSetting('cup_view', 'game');
      return done();
    },

    // Quiz und Time Stop abschließen: Spielwertung -> Platzierung
    cupFinish(auth, { gameId }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      let entries;
      if (g.kind === 'quiz') {
        if (quiz?.gameId === g.id) { stopQuizTimer(); quiz = null; }
        entries = quizEntries(g);
      } else if (g.kind === 'timestop') {
        if (ts?.gameId === g.id) ts = null;
        const by = new Map();
        for (const a of st.attempts.all(g.id)) {
          const list = by.get(a.teamId) ?? [];
          list.push(Math.abs(a.ms - a.target));
          by.set(a.teamId, list);
        }
        // Mittel der Abweichungen in Sekunden — fair auch bei ungleich vielen Versuchen
        entries = [...by].map(([teamId, d]) => ({ teamId, value: Math.round(d.reduce((s, x) => s + x, 0) / d.length) / 1000 }));
      } else if (g.kind === 'guess') {
        const { step, steps, ranked } = guessState(g);
        if (!steps || step < steps) throw new Error('Erst alle Tipps auflösen');
        entries = ranked.map((r) => ({ teamId: r.teamId, value: r.value }));
      } else {
        throw new Error('Dieses Spiel wird über „Ergebnis eintragen" gewertet');
      }
      if (!entries.length) throw new Error('Noch kein Ergebnis');
      saveResults(g.id, placesFrom(entries, g.kind === 'timestop' || g.kind === 'guess' ? 'low' : 'high'));
      db.setSetting('cup_view', 'game');
      return done();
    },

    // Wertung eines Spiels verwerfen (nochmal spielen)
    cupGameReset(auth, { gameId }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (quiz?.gameId === g.id) { stopQuizTimer(); quiz = null; }
      if (ts?.gameId === g.id) ts = null;
      sqlite.transaction(() => {
        st.clearResults.run(g.id);
        st.quizClear.run(g.id);
        st.attemptsClear.run(g.id);
        clocks.clear(g.id);
        st.entriesClear.run(g.id);
        st.clearDone.run(g.id);
        st.setQuizPos.run(0, g.id);
        migrateGuess();
        fixScoring();
      })();
      return done();
    },

    // --- Quiz ---
    // Start und Weiter: Anlauf, dann läuft das Quiz bis zur letzten Frage
    cupQuizStart(auth) {
      requireAdmin(auth); requireOn();
      const g = requireGame(currentId());
      if (g.kind !== 'quiz') throw new Error('Aktuelles Spiel ist kein Quiz');
      if (g.done_at) throw new Error('Quiz ist schon gewertet');
      if (quiz && quiz.gameId !== g.id) { stopQuizTimer(); quiz = null; }
      if (quiz && !quiz.hold) throw new Error('Das Quiz läuft schon');
      if (quiz?.phase === 'question') { quiz.hold = false; return done(); }
      const set = quizSet(g);
      if (!set) throw new Error('Fragensatz fehlt');
      if (!set.questions.length) throw new Error('Keine Fragen im Satz');
      if (!set.questions[g.quiz_pos]) {
        if (!finishQuiz(g)) throw new Error('Keine Fragen im Satz');
        return done();
      }
      const now = Date.now();
      quiz = { gameId: g.id, set, idx: g.quiz_pos, phase: 'countdown', startedAt: now, endsAt: now + COUNTDOWN_SECONDS * 1000, hold: false };
      schedule(COUNTDOWN_SECONDS * 1000, askNext);
      db.setSetting('cup_view', 'game');
      return done();
    },

    // Pause: die laufende Frage geht noch zu Ende, danach bleibt die Auflösung stehen
    cupQuizPause(auth) {
      requireAdmin(auth); requireOn();
      if (!quiz || quiz.hold) throw new Error('Das Quiz läuft nicht');
      if (quiz.phase === 'countdown') { stopQuizTimer(); quiz = null; }
      else {
        quiz.hold = true;
        if (quiz.phase === 'reveal') stopQuizTimer();
      }
      return done();
    },

    // Frage verwerfen (bekannt, kaputt): zählt nicht, es geht mit der nächsten weiter
    cupQuizSkip(auth) {
      requireAdmin(auth); requireOn();
      if (quiz?.phase !== 'question') throw new Error('Gerade ist keine Frage offen');
      st.quizDropIdx.run(quiz.gameId, quiz.idx);
      if (quiz.hold) { stopQuizTimer(); quiz = null; broadcast(); }
      else askNext();
      return false;
    },

    cupQuizAnswer(auth, { a }) {
      requireOn();
      if (auth?.role !== 'player') throw new Error('Nur Spieler antworten');
      if (quiz?.phase !== 'question') throw new Error('Gerade ist keine Frage offen');
      if (!Number.isInteger(a) || a < 0 || a > 3) throw new Error('Ungültige Antwort');
      const teamId = st.memberOf.get(auth.sub)?.team_id;
      if (!teamId) throw new Error('Du bist in keinem Team');
      const now = Date.now();
      if (now > quiz.endsAt + 500) throw new Error('Zu spät');
      const g = st.game.get(quiz.gameId);
      const question = quizQuestion(g, quiz.idx);
      const left = Math.max(0, quiz.endsAt - now) / (QUIZ_SECONDS * 1000);
      const points = question && a === question.ok ? Math.round((500 + 500 * left) / 10) * 10 : 0;
      // Erste Antwort des Teams zählt, weitere Handys desselben Teams nicht
      const res = st.quizAnswer.run(g.id, quiz.idx, teamId, a, now - quiz.startedAt, points);
      if (!res.changes) throw new Error('Dein Team hat schon geantwortet');
      const answered = new Set(st.quizRows.all(g.id, quiz.idx).map((r) => r.teamId));
      // Alle Teams eingeloggt: in 1 s kommt die Auflösung. Die Anzeigen
      // springen nicht auf 1, sondern schließen den Ring vom Stand davor
      // (allIn: Restanteil und Zeitpunkt).
      if ([...teamsWithMembers()].every((t) => answered.has(t)) && quiz.endsAt - now > ALL_IN_MS) {
        quiz.allIn = { frac: (quiz.endsAt - now) / (QUIZ_SECONDS * 1000), at: now };
        quiz.endsAt = now + ALL_IN_MS;
        schedule(ALL_IN_MS, revealQuiz);
      }
      broadcast();
      return false;
    },

    // --- Geo Guesser ---
    // Ein Schritt vor oder zurück; `to` ist das Ziel, damit ein doppelter Tipp
    // nicht zwei Schritte macht und aus Versehen auflöst
    cupGeoStep(auth, { to }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(currentId());
      if (g.kind !== 'geo') throw new Error('Aktuelles Spiel ist kein Geo Guesser');
      if (g.done_at) throw new Error('Geo Guesser ist schon gewertet');
      const { step, count } = geoStep(g);
      if (!count) throw new Error('Orte fehlen');
      if (!Number.isInteger(to) || to < 1 || to > count * 3) throw new Error('Ungültiger Schritt');
      if (to !== step) {
        if (Math.abs(to - step) !== 1) throw new Error('Nur ein Schritt auf einmal');
        if (to > step && geoOpen(g)) throw new Error('Erst alle Teams eintragen');
        st.setQuizPos.run(to, g.id);
      }
      db.setSetting('cup_view', 'game');
      return done();
    },

    // Platz eines Teams am aufgelösten Ort, null nimmt es wieder raus. Jeder
    // Platz geht einmal: Wer dort stand, rückt auf den frei gewordenen (Tausch)
    // oder ist wieder offen. idx schützt vor einem Tipp nach dem Weiterschalten.
    cupGeoPlace(auth, { gameId, idx, teamId, place }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      const cur = g.kind === 'geo' ? geoStep(g) : null;
      if (g.id !== currentId() || cur?.phase !== 'solution' || cur.idx !== idx) throw new Error('Dieser Ort ist nicht aufgelöst');
      if (g.done_at) throw new Error('Geo Guesser ist schon gewertet');
      const { teams, ranks } = geoRanks(g, cur.place);
      if (!teams.includes(teamId)) throw new Error('Team nicht gefunden');
      if (place !== null && !(Number.isInteger(place) && place >= 1 && place <= teams.length)) throw new Error('Ungültiger Platz');
      const round = cur.place.img;
      const other = place && Object.keys(ranks).map(Number).find((id) => id !== teamId && ranks[id] === place);
      sqlite.transaction(() => {
        if (other && ranks[teamId]) st.setEntry.run(g.id, round, other, ranks[teamId]);
        else if (other) st.delEntry.run(g.id, round, other);
        if (place) st.setEntry.run(g.id, round, teamId, place);
        else st.delEntry.run(g.id, round, teamId);
      })();
      return done();
    },

    // --- Musik: Punkte live, der TV zeigt sie sofort ---
    cupMusicPoint(auth, { gameId, teamId, delta }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (g.kind !== 'music' || g.id !== currentId()) throw new Error('Das ist nicht das aktuelle Spiel');
      if (g.done_at) throw new Error('Spiel ist schon gewertet');
      if (!playing(g).includes(teamId)) throw new Error('Team nicht gefunden');
      if (delta !== 1 && delta !== -1) throw new Error('Punkte: +1 oder −1');
      const now = st.entries.all(g.id).find((r) => r.teamId === teamId)?.value ?? 0;
      st.setEntry.run(g.id, '', teamId, Math.min(999, Math.max(0, now + delta)));
      return done();
    },

    // --- Uhr ---
    // act: start, pause, reset; Rennen: call (playerId), stop; Teams: stop und
    // resume mit teamId. gameId schützt vor einem Tipp nach dem Spielwechsel.
    cupClock(auth, { gameId, ...msg }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (g.id !== currentId()) throw new Error('Das ist nicht das aktuelle Spiel');
      if (!hasClock(g)) throw new Error('Dieses Spiel hat keine Uhr');
      if (g.done_at && !(g.bonus && !bonusDone(g, tiedTeams()))) throw new Error('Spiel ist schon gewertet');
      if (g.kind === 'guess' && g.quiz_pos && msg.act !== 'reset') throw new Error('Schon aufgelöst');
      clocks.act(g, msg);
      if (g.kind === 'guess' && msg.act === 'reset') {   // von vorn, auch ohne die bisherigen Tipps
        st.entriesClear.run(g.id);
        st.setQuizPos.run(0, g.id);
      }
      if (msg.act === 'start' || msg.act === 'call') db.setSetting('cup_view', 'game');
      return done();
    },

    // --- Schätzen (D-164) ---
    // Tipp für ein Team eintragen, dessen Handy streikt; geht auch nach der Zeit
    cupGuessSet(auth, { gameId, teamId, value }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (g.kind !== 'guess' || g.id !== currentId()) throw new Error('Das ist nicht das aktuelle Spiel');
      if (!playing(g).includes(teamId)) throw new Error('Team nicht gefunden');
      saveGuess(g, teamId, value);
      return false;
    },

    cupGuessAnswer(auth, { gameId, value }) {
      requireAdmin(auth); requireOn();
      setAnswer(gameId, value);
      return false;
    },

    // Nächster Schritt der Auflösung; `to` ist das Ziel, damit ein doppelter
    // Tipp nicht zwei Teams auf einmal zeigt
    cupGuessStep(auth, { gameId, to }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(gameId);
      if (g.kind !== 'guess' || g.id !== currentId()) throw new Error('Das ist nicht das aktuelle Spiel');
      if (g.done_at) throw new Error('Spiel ist schon gewertet');
      if (g.answer == null) throw new Error('Die richtige Zahl fehlt');
      const { step, steps } = guessState(g);
      if (!steps) throw new Error('Noch kein Tipp');
      if (to === step) return false;
      if (to !== step + 1 || to > steps) throw new Error('Ungültiger Schritt');
      clocks.halt(g);
      st.setQuizPos.run(to, g.id);
      db.setSetting('cup_view', 'game');
      return done();
    },

    // --- Time Stop ---
    cupTsCall(auth, { playerId, target }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(currentId());
      if (g.kind !== 'timestop') throw new Error('Aktuelles Spiel ist kein Time Stop');
      if (g.done_at) throw new Error('Time Stop ist schon gewertet');
      if (ts?.phase === 'running') throw new Error('Es läuft gerade ein Versuch');
      const person = findPerson(playerId);
      if (!Number.isInteger(target) || target % 1000 || target < 1000 || target > 120000) throw new Error('Zielzeit: 1 bis 120 ganze Sekunden');
      ts = { gameId: g.id, phase: 'ready', ...person, target };
      db.setSetting('cup_view', 'game');
      return done();
    },

    cupTsCancel(auth) {
      requireAdmin(auth); requireOn();
      ts = null;
      return done();
    },

    cupTsStart(auth) {
      requireOn();
      if (auth?.role !== 'player' || ts?.playerId !== auth.sub) throw new Error('Du bist gerade nicht dran');
      if (ts.phase !== 'ready') throw new Error('Läuft schon');
      ts.phase = 'running';
      ts.startedAt = Date.now();
      return done();
    },

    // Die Dauer misst das Handy selbst (genauer als zwei Netzwege); weicht sie
    // mehr als 2 s von der Server-Messung ab, gilt die des Servers
    cupTsStop(auth, { ms }) {
      requireOn();
      if (auth?.role !== 'player' || ts?.playerId !== auth.sub) throw new Error('Du bist gerade nicht dran');
      if (ts.phase !== 'running') throw new Error('Läuft nicht');
      const server = Date.now() - ts.startedAt;
      const took = Number.isFinite(ms) && ms >= 0 && Math.abs(ms - server) < 2000 ? Math.round(ms) : server;
      const r = st.addAttempt.run(ts.gameId, ts.teamId, ts.playerId, ts.name, ts.target, took);
      ts.phase = 'stopped';
      ts.attemptId = Number(r.lastInsertRowid);
      return done();
    },

    cupTsDelete(auth, { id }) {
      requireAdmin(auth); requireOn();
      const g = requireGame(currentId());
      if (!isId(id)) throw new Error('Ungültiger Versuch');
      st.delAttempt.run(id, g.id);
      if (ts?.attemptId === id) ts = null;
      clocks.dropAttempt(g, id);
      return done();
    },

    // Alle Wertungen verwerfen, Teams und Spielplan bleiben
    cupResetAll(auth, { confirm }) {
      requireAdmin(auth); requireOn();
      if (confirm !== 'CUP') throw new Error('Zurücksetzen braucht confirm: "CUP"');
      stopQuizTimer(); quiz = null; ts = null;
      sqlite.transaction(() => {
        for (const g of st.games.all()) {
          st.clearResults.run(g.id);
          st.quizClear.run(g.id);
          st.attemptsClear.run(g.id);
          clocks.clear(g.id);
          st.entriesClear.run(g.id);
          st.clearDone.run(g.id);
          st.setQuizPos.run(0, g.id);
        }
        migrateGuess();
        fixScoring();
      })();
      db.setSetting('cup_view', 'teams');
      db.setSetting('cup_announced', '');
      return done();
    },
  };

  // --- Vollsicherung (D-145) ----------------------------------------------
  const BACKUP_COLS = {
    teams: ['cup_teams', ['id', 'name', 'color', 'pos']],
    members: ['cup_members', ['player_id', 'team_id']],
    games: ['cup_games', ['id', 'pos', 'name', 'kind', 'scoring', 'unit', 'done_at', 'quiz_set', 'quiz_pos', 'bonus', 'clock', 'clock_s', 'sets', 'set_points', 'answer']],
    results: ['cup_results', ['game_id', 'team_id', 'place', 'value', 'grp']],
    quiz: ['cup_quiz', ['game_id', 'idx', 'team_id', 'answer', 'ms', 'points']],
    attempts: ['cup_attempts', ['id', 'game_id', 'team_id', 'player_id', 'name', 'target_ms', 'ms']],
    entries: ['cup_entries', ['game_id', 'round', 'team_id', 'value']],
  };
  function exportData() {
    return Object.fromEntries(Object.entries(BACKUP_COLS)
      .map(([key, [table, cols]]) => [key, sqlite.prepare(`SELECT ${cols.join(', ')} FROM ${table}`).all()]));
  }

  function insertRows(key, rows) {
    const [table, cols] = BACKUP_COLS[key];
    const ins = sqlite.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
    for (const r of rows) ins.run(...cols.map((c) => r[c]));
  }
  // Spalten, die in älteren Dateien fehlen
  const withDefaults = (games) => games.map((g) => ({ ...g, bonus: g.bonus ?? 0, clock: g.clock ?? 'none', clock_s: g.clock_s ?? CLOCK_SECONDS, sets: g.sets ?? 1, set_points: g.set_points ?? SET_POINTS, answer: g.answer ?? null }));

  // Um das Einspielen der Konten herum: `importPlayers` ersetzt sie, dabei
  // fallen die Team-Zuteilungen weg. Mit Cup in der Sicherung gilt deren
  // Stand; ohne (ältere Datei) bleibt der Cup, wie er ist, samt Zuteilungen
  // der Konten, die es noch gibt. Alles in einer Transaktion.
  const restore = sqlite.transaction((data, importPlayers) => {
    const before = exportData();
    const settings = ['cup_on', 'cup_view', 'cup_points', 'cup_current', 'cup_geo_plan', 'cup_clock_plan', 'cup_music_plan', 'cup_sets_plan', 'cup_guess_plan', 'cup_bonus'].map((k) => [k, db.getSetting(k, null)]);
    const result = importPlayers();
    if (data) {
      for (const key of Object.keys(BACKUP_COLS).reverse()) sqlite.prepare(`DELETE FROM ${BACKUP_COLS[key][0]}`).run();
      // Sicherung von vor D-151: kennt kein Bonusspiel
      const legacy = data.games.some((g) => g.bonus === undefined);
      const rows = { ...data, entries: data.entries ?? [], games: withDefaults(data.games) };
      for (const key of Object.keys(BACKUP_COLS)) insertRows(key, rows[key]);
      if (legacy) migratePlan();
      migrateGeo();
      if (data.games.some((g) => g.clock === undefined)) planClocks();   // von vor D-154
      migrateClocks();
      migrateMusic();
      migrateSets();
      if (data.games.some((g) => g.answer === undefined)) planGuess();   // von vor D-164
      migrateGuess();
      fixScoring();
    } else {
      insertRows('members', before.members.filter((m) => db.getPlayer(m.player_id)));
      for (const [k, v] of settings) if (v !== null) db.setSetting(k, v);
    }
    stopQuizTimer(); quiz = null; ts = null;
    return result;
  });

  // Vorbereitung mitnehmen (D-161): Plan, Punkte, Teams und Zuteilung ohne
  // Wertungen; Leute nur, soweit sie in einem Team sind
  function exportSetup() {
    const { teams, members, games, entries } = exportData();
    return {
      points: ladder(),
      players: members.map((m) => { const p = db.getPlayer(m.player_id); return { id: p.id, name: p.name, pin_hash: p.pin_hash }; }),
      cup: {
        teams, members, games: games.map((g) => ({ ...g, done_at: null, quiz_pos: 0 })),
        results: [], quiz: [], attempts: [], entries: entries.filter((e) => e.round === 'set'),
      },
    };
  }

  // Gegenstück: ersetzt den Cup samt Wertungen. Vorhandene Konten bleiben, wie
  // sie sind; gleicher Name = dieselbe Person, wer fehlt, wird angelegt.
  // `writeFiles` läuft in derselben Transaktion: scheitert es, bleibt der Cup.
  function importSetup({ points, players, cup }, writeFiles) {
    sqlite.transaction(() => {
      if (cup.teams.length || cup.games.length) {
        const who = new Map();
        const used = new Set();
        const take = (p, id) => { who.set(p.id, id); used.add(id); };
        for (const p of players) { const own = db.getPlayerByName(p.name); if (own) take(p, own.id); }
        for (const p of players) if (!who.has(p.id) && db.getPlayer(p.id) && !used.has(p.id)) take(p, p.id);
        for (const p of players) {
          if (who.has(p.id)) continue;
          const id = db.getPlayer(p.id) ? crypto.randomUUID() : p.id;
          sqlite.prepare('INSERT INTO players (id, name, pin_hash) VALUES (?, ?, ?)').run(id, p.name, p.pin_hash);
          take(p, id);
        }
        // Neue Nummern wie beim Löschen (D-159)
        const from = Object.fromEntries(['cup_teams', 'cup_games'].map((t) => {
          const n = sqlite.prepare(`SELECT COALESCE(MAX(id), 0) AS n FROM ${t}`).get().n;
          sqlite.prepare(`DELETE FROM ${t}`).run();   // der Rest fällt mit weg
          return [t, n];
        }));
        const team = (id) => from.cup_teams + 1 + cup.teams.findIndex((x) => x.id === id);
        const game = (id) => from.cup_games + 1 + cup.games.findIndex((x) => x.id === id);
        insertRows('teams', cup.teams.map((x) => ({ ...x, id: team(x.id) })));
        insertRows('games', withDefaults(cup.games).map((g) => ({ ...g, id: game(g.id), done_at: null, quiz_pos: 0 })));
        insertRows('members', cup.members.map((m) => ({ player_id: who.get(m.player_id), team_id: team(m.team_id) })));
        insertRows('entries', cup.entries.filter((e) => e.round === 'set').map((e) => ({ ...e, game_id: game(e.game_id), team_id: team(e.team_id) })));
        db.setSetting('cup_points', points.join(','));
        db.setSetting('cup_current', '');
        db.setSetting('cup_view', 'teams');
        if (cup.games.some((g) => g.answer === undefined)) planGuess();   // Datei von vor D-164
        fixScoring();
      }
      writeFiles();
    })();
    stopQuizTimer(); quiz = null; ts = null;
  }

  // Reihenfolge für „Spiele einrichten“ (D-163), auch bei ausgeschaltetem Cup.
  // Der Bonus steht immer am Ende und zählt nicht mit.
  function plan() {
    seedIfEmpty();
    return st.games.all().map((g) => ({ id: g.id, name: g.name, kind: g.kind, done: !!g.done_at, bonus: !!g.bonus, ...(g.kind === 'guess' ? { answer: g.answer, open: !g.quiz_pos } : {}) }));
  }
  // false: Die Liste passt nicht mehr zum Plan
  function setOrder(ids) {
    const have = st.games.all().filter((g) => !g.bonus).map((g) => g.id);
    if (!Array.isArray(ids) || ids.length !== have.length || new Set(ids).size !== ids.length || !ids.every((id) => have.includes(id))) return false;
    sqlite.transaction(() => ids.forEach((id, i) => st.setPos.run(i + 1, id)))();
    broadcast();
    return true;
  }

  // Sätze, die ein Quiz im Plan benutzt
  const quizUsed = () => [...new Set(st.games.all().filter((g) => g.kind === 'quiz').map((g) => g.quiz_set))];

  return { handlers, snapshot, isOn, spoilerOn, dataDir, geoImage, quizUsed, changeContent, wipe, exportData, restore, exportSetup, importSetup, plan, setOrder, guess, ownGuess, setAnswer };
}
