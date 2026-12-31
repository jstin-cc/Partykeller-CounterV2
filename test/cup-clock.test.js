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
    Turmbau: ['down', 'high'], 'Blind Bauen': ['teams', 'low'], 'Brezel rausbrechen': ['watch', 'place'],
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
  ctx.cup('cupGameAdd', { name: 'Seifenkisten', kind: 'result' });
  const own = ctx.snap().games.find((x) => x.name === 'Seifenkisten');
  ctx.cup('cupGameUpdate', { ...own, clock: 'person', scoring: 'low', unit: 's' });
  const { g, act } = open(ctx, 'Seifenkisten');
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

test('Uhr: nur Admins, nur im aktuellen Spiel, Spielwechsel hält sie an', async (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const { g, act } = open(ctx, 'Turmbau');
  assert.throws(() => ctx.cup('cupClock', { gameId: g.id, act: 'start' }, { role: 'player' }), /Admins/);
  act('start');
  assert.throws(() => ctx.cup('cupClock', { gameId: g.id + 1, act: 'start' }), /aktuelle/);
  assert.throws(() => act('explodieren'), /Unbekannte/);
  await wait(10);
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

test('Bauen mit zwei Sets: eigene Uhr, eigener 1. bis 3. Platz, jedes Team bekommt Punkte', async (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  for (let i = 0; i < 2; i++) {
    ctx.cup('cupTeamAdd');
    ctx.cup('cupSetMember', { playerId: ctx.db.createPlayer(`Extra ${i}`, '').id, teamId: ctx.snap().teams.at(-1).id });
  }
  const { g, act } = open(ctx, 'Blind Bauen');
  const [a, b, c, d, e, f] = ctx.snap().teams.map((x) => x.id);
  assert.deepEqual(ctx.snap().live.teams, [a, b, c]);
  // Tausch a <-> f; die anderen bleiben, wo sie sind
  act('assign', { teamId: a, set: 2 });
  assert.deepEqual(act('assign', { teamId: f, set: 1 }).sets, { [a]: 2, [b]: 1, [c]: 1, [d]: 2, [e]: 2, [f]: 1 });
  const build = async (order) => { act('start'); for (const id of order) { await wait(12); act('stop', { teamId: id }); } };
  act('start');
  assert.throws(() => act('set', { set: 2 }), /läuft/);
  assert.throws(() => act('stop', { teamId: a }), /Team/);   // baut das andere Set
  act('reset');
  await build([f, b, c]);
  const first = ctx.snap().live.times;
  assert.throws(() => act('assign', { teamId: f, set: 2 }), /schon eine Zeit/);
  assert.deepEqual([act('set', { set: 2 }).phase, ctx.snap().live.base, ctx.snap().live.teams], ['idle', 0, [a, d, e]]);
  await build([e, a, d]);
  assert.equal(act('set', { set: 1 }).phase, 'stopped');
  act('set', { set: 2 });
  act('reset');   // nur Set 2
  assert.deepEqual(ctx.snap().live.times, first);
  await build([e, a, d]);
  const { times } = ctx.snap().live;
  ctx.cup('cupResultSave', { gameId: g.id, results: [a, b, c, d, e, f].map((id) => ({ teamId: id, value: times[id] / 1000 })) });
  const got = () => Object.fromEntries(ctx.snap().games.find((x) => x.id === g.id).results.map((r) => [r.teamId, [r.set, r.place, r.points]]));
  const want = { [f]: [1, 1, 5], [b]: [1, 2, 3], [c]: [1, 3, 1], [e]: [2, 1, 5], [a]: [2, 2, 3], [d]: [2, 3, 1] };
  assert.deepEqual(got(), want);
  assert.equal(ctx.snap().teams.find((x) => x.id === f).total, 5);
  // Sicherung und Neustart
  const saved = parseBackup(JSON.parse(JSON.stringify(ctx.area.exportBackup()))).cup;
  ctx.cup('cupResetAll', { confirm: 'CUP' });
  assert.deepEqual(ctx.snap().live.teams, [b, c, f]);   // Zuteilung bleibt
  ctx.area.cup.restore(saved, () => {});
  assert.deepEqual(got(), want);
  const upd = (more) => ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'result', scoring: 'low', unit: 's', ...more });
  upd({ setPoints: [6, 4] });   // letzter Wert gilt für alle weiteren Plätze
  assert.deepEqual(got()[c], [1, 3, 4]);
  assert.throws(() => upd({ setPoints: [1.5] }), /Punkte/);
  assert.throws(() => upd({ sets: 3 }), /Sets/);
});
