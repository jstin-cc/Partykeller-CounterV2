import test from 'node:test';
import assert from 'node:assert/strict';
import { createCup } from '../server/cup.js';
import { parseBackup } from '../server/backup.js';
import { fmtDur, parseDur, fmtValue } from '../public/js/cup-ui.js';
import { testArea, startCup, wait } from './helpers.js';

const reopen = (ctx) => createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir });
// Spiel nach Namen aufrufen; act() schickt einen Tipp auf die Uhr
function open(ctx, name) {
  const g = ctx.snap().games.find((x) => x.name === name);
  ctx.cup('cupSetCurrent', { id: g.id });
  const act = (what, more = {}) => { ctx.cup('cupClock', { gameId: g.id, act: what, ...more }); return ctx.snap().live; };
  return { g, act };
}

test('Startplan: jedes Zeitspiel hat seine Uhr', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const clocks = Object.fromEntries([...ctx.snap().games, ...ctx.snap().spare].filter((g) => g.clock !== 'none').map((g) => [g.name, [g.clock, g.scoring]]));
  assert.deepEqual(clocks, {
    Turmbau: ['down', 'high'], 'Lukas Rennspiel': ['person', 'low'], 'Blind Bauen': ['teams', 'low'], 'Brezel rausbrechen': ['watch', 'place'],
  });
  assert.equal(ctx.snap().games.find((g) => g.name === 'Turmbau').clockSeconds, 900);
});

test('Timer: läuft über einen Neustart weiter, Pause hält ihn an, dann ist die Zeit um', async (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const { g, act } = open(ctx, 'Turmbau');
  assert.equal(act('start').phase, 'running');
  const from = ctx.snap().live.from;
  assert.equal(act('start').from, from);   // doppelter Tipp
  assert.equal(reopen(ctx).snapshot().live.from, from);
  await wait(30);
  const paused = act('pause');
  assert.equal(paused.phase, 'paused');
  assert.ok(paused.base >= 25 && paused.base < 2000);
  await wait(20);
  assert.equal(act('pause').base, paused.base);
  act('start');
  // 15 Minuten später
  ctx.db.sqlite.prepare('UPDATE cup_games SET clock_state = ? WHERE id = ?').run(JSON.stringify({ base: 0, from: Date.now() - 900_001 }), g.id);
  assert.equal(ctx.snap().live.phase, 'over');
  assert.throws(() => act('start'), /Zeit ist um/);
  assert.equal(act('reset').phase, 'idle');
});

test('Rennen: gewählte Person bekommt die Zeit, die Zeiten eines Teams zählen zusammen', (t) => {
  const ctx = testArea(t);
  const { teams, players } = startCup(ctx);
  const { g, act } = open(ctx, 'Lukas Rennspiel');
  assert.throws(() => act('start'), /wer spielt/);
  const race = (i, ms) => {
    act('call', { playerId: players[i].id });
    act('start');
    const s = JSON.parse(ctx.db.sqlite.prepare('SELECT clock_state AS s FROM cup_games WHERE id = ?').get(g.id).s);
    ctx.db.sqlite.prepare('UPDATE cup_games SET clock_state = ? WHERE id = ?').run(JSON.stringify({ ...s, base: ms, from: Date.now() }), g.id);
    return act('stop');
  };
  const L = race(0, 60_000);
  assert.deepEqual([L.phase, L.name, L.attempts.length], ['stopped', 'Gast 1', 1]);
  race(0, 50_000);
  race(1, 40_000);
  // zweite Person im ersten Team: alle Fahrten zusammen
  ctx.cup('cupSetMember', { playerId: players[2].id, teamId: teams[0].id });
  const { times, attempts } = race(2, 70_000);
  assert.equal(times[teams[0].id], [attempts[0], attempts[1], attempts[3]].reduce((x, a) => x + Math.round(a.ms / 10) * 10, 0));
  assert.ok(Math.abs(times[teams[0].id] - 180_000) < 1000 && Math.abs(times[teams[1].id] - 40_000) < 500);
  act('call', { playerId: players[1].id });
  act('start');
  assert.throws(() => act('call', { playerId: players[0].id }), /läuft gerade/);
  assert.equal(act('reset').attempts.length, 4);   // Abbruch zählt nicht
  ctx.cup('cupTsDelete', { id: attempts[2].id });
  assert.equal(ctx.snap().live.times[teams[1].id], undefined);
});

test('Bauen: gemeinsamer Start, Teams einzeln stoppen, Stopp zurücknehmen', async (t) => {
  const ctx = testArea(t);
  const { teams, players } = startCup(ctx);
  ctx.cup('cupSetMember', { playerId: players[3].id, teamId: null });   // viertes Team leer: baut nicht mit
  const { g, act } = open(ctx, 'Blind Bauen');
  const [a, b, c, d] = teams.map((x) => x.id);
  assert.deepEqual(act('start').teams, [a, b, c]);
  await wait(20);
  const first = act('stop', { teamId: b });
  assert.equal(first.phase, 'running');
  await wait(20);
  assert.equal(act('stop', { teamId: b }).times[b], first.times[b]);   // doppelter Tipp
  assert.throws(() => act('stop', { teamId: d }), /Team/);
  assert.ok(act('stop', { teamId: a }).times[a] > first.times[b]);
  const all = act('stop', { teamId: c });
  assert.equal(all.phase, 'stopped');
  assert.equal(act('resume', { teamId: c }).phase, 'running');
  await wait(20);
  assert.ok(act('stop', { teamId: c }).times[c] > all.times[c]);
  ctx.cup('cupResultSave', { gameId: g.id, results: [a, b, c].map((id) => ({ teamId: id, value: ctx.snap().live.times[id] / 1000 })) });
  assert.equal(ctx.snap().games.find((x) => x.id === g.id).results[0].teamId, b);
  assert.throws(() => act('start'), /gewertet/);
  ctx.cup('cupGameReset', { gameId: g.id });
  assert.deepEqual([ctx.snap().live.phase, ctx.snap().live.times], ['idle', {}]);
});

test('Uhr: nur Admins, nur im aktuellen Spiel, Spielwechsel hält sie an', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const { g, act } = open(ctx, 'Turmbau');
  assert.throws(() => ctx.cup('cupClock', { gameId: g.id, act: 'start' }, { role: 'player' }), /Admins/);
  act('start');
  assert.throws(() => ctx.cup('cupClock', { gameId: g.id + 1, act: 'start' }), /aktuelle/);
  assert.throws(() => act('explodieren'), /Unbekannte/);
  open(ctx, 'Blind Bauen');
  assert.equal(open(ctx, 'Turmbau').g && ctx.snap().live.phase, 'paused');
  const quiz = open(ctx, 'Quiz');
  assert.throws(() => quiz.act('start'), /keine Uhr/);
});

test('Uhren im bestehenden Plan und in alten Sicherungen, Minuten einstellbar', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const clocks = (snap) => snap.games.map((g) => g.clock);
  const want = clocks(ctx.snap());
  const data = parseBackup(JSON.parse(JSON.stringify(ctx.area.exportBackup()))).cup;
  for (const g of data.games) { delete g.clock; delete g.clock_s; if (/Renn|Bau/.test(g.name)) Object.assign(g, { scoring: 'place', unit: '' }); }
  ctx.area.cup.restore(data, () => {});
  assert.deepEqual(clocks(ctx.snap()), want);
  // Datenbank von vor D-154
  for (const c of ['clock', 'clock_s', 'clock_state']) ctx.db.sqlite.exec(`ALTER TABLE cup_games DROP COLUMN ${c}`);
  ctx.db.sqlite.exec("DELETE FROM settings WHERE key = 'cup_clock_plan'");
  const snap = reopen(ctx).snapshot();
  assert.deepEqual(clocks(snap), want);
  assert.equal(snap.games.find((g) => g.clock === 'teams').scoring, 'low');
  const g = ctx.snap().games.find((x) => x.name === 'Turmbau');
  const upd = (more) => ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'result', scoring: 'high', unit: 'cm', ...more });
  upd({ clockSeconds: 600 });
  assert.equal(ctx.snap().games.find((x) => x.id === g.id).clockSeconds, 600);
  assert.throws(() => upd({ clockSeconds: 0 }), /Timer/);
  assert.throws(() => upd({ clock: 'sanduhr' }), /Uhr/);
  upd({ clock: 'none' });
  assert.equal(clocks(reopen(ctx).snapshot())[3], 'none');   // eigene Wahl bleibt
});

test('Zeiten anzeigen und eintippen', () => {
  assert.equal(fmtDur(83_456), '1:23,46');
  assert.equal(fmtDur(59_999), '1:00,00');
  assert.deepEqual(['1:23,45', '83,45', '83.45', ' 5 '].map(parseDur), [83.45, 83.45, 83.45, 5]);
  assert.ok(Number.isNaN(parseDur('1:2:3')) && Number.isNaN(parseDur('abc')));
  assert.equal(fmtValue({ kind: 'result', scoring: 'low', clock: 'teams', unit: 's' }, 83.45), '1:23,45');
});
