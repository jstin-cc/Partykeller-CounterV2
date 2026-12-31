import test from 'node:test';
import assert from 'node:assert/strict';
import { createCup } from '../server/cup.js';
import { parseBackup } from '../server/backup.js';
import { buildPack, applyPack } from '../server/cup-pack.js';
import { testArea, startCup } from './helpers.js';

const ANSWER = 54321;   // Übungszahl
const reopen = (ctx) => createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir });
const wire = (x) => JSON.parse(JSON.stringify(x));
const guessGame = (ctx) => ctx.snap().games.find((g) => g.kind === 'guess');

function open(t, answer = ANSWER) {
  const ctx = testArea(t);
  const s = startCup(ctx);
  const g = guessGame(ctx);
  if (answer) ctx.area.cup.setAnswer(g.id, answer);
  ctx.cup('cupSetCurrent', { id: g.id });
  return {
    ...ctx, ...s, g,
    act: (what) => ctx.cup('cupClock', { gameId: g.id, act: what }),
    tip: (i, value) => ctx.area.cup.guess(s.players[i].id, value),
    step: (to) => { ctx.cup('cupGuessStep', { gameId: g.id, to }); return ctx.snap().live; },
    late: (ms) => ctx.db.sqlite.prepare('UPDATE cup_games SET clock_state = ? WHERE id = ?').run(JSON.stringify({ base: 0, from: Date.now() - ms }), g.id),
  };
}

test('Schätzen steht statt des Rennspiels im Startplan, 10 Minuten', (t) => {
  const { snap } = open(t);
  const names = snap().games.map((g) => g.name);
  assert.equal(names[4], 'Bierdeckel im Fass');
  assert.ok(!names.some((n) => /renn/i.test(n)));
  const g = snap().games[4];
  assert.deepEqual([g.scoring, g.clockSeconds, g.ready, snap().live.phase], ['low', 600, true, 'idle']);
});

test('Tippen: nur im eigenen Team, nur solange die Zeit läuft, änderbar', (t) => {
  const c = open(t);
  assert.throws(() => c.tip(0, 50), /noch nicht angefangen/);
  c.act('start');
  for (const bad of [0, -3, 1.5, '40', null, undefined, 1_000_000]) assert.throws(() => c.tip(0, bad), /ganze Zahl/);
  const guest = c.db.createPlayer('Ohne Team', '');
  assert.throws(() => c.area.cup.guess(guest.id, 5), /keinem Team/);
  c.tip(0, 40000);
  c.tip(0, 41000);
  assert.equal(c.area.cup.ownGuess(c.players[0].id), 41000);
  assert.equal(c.area.cup.ownGuess(c.players[1].id), null);
  assert.equal(c.area.cup.ownGuess(guest.id), null);
  c.act('pause');
  c.tip(1, 7);
  c.late(600_500);   // gerade abgelaufen: der letzte Tipp darf noch ankommen
  c.tip(2, 8);
  c.late(603_000);
  assert.throws(() => c.tip(3, 9), /Zeit ist um/);
  // Handy streikt: die Spielleitung trägt nach
  c.cup('cupGuessSet', { gameId: c.g.id, teamId: c.teams[3].id, value: 9 });
  assert.equal(Object.keys(c.snap().live.locked).length, 4);
  for (const [type, msg] of [['cupGuessSet', { teamId: c.teams[3].id, value: 9 }], ['cupGuessAnswer', { value: 9 }], ['cupGuessStep', { to: 1 }]]) {
    assert.throws(() => c.cup(type, { gameId: c.g.id, ...msg }, { role: 'player', sub: c.players[0].id }), /Admins/);
  }
});

test('Geheim bis zur Auflösung, dann vom schlechtesten zum besten Tipp', (t) => {
  const c = open(t);
  c.act('start');
  c.tip(0, 54000);   // 321 daneben
  c.tip(1, 60123);   // 5802
  c.tip(2, 54642);   // 321, gleich weit
  const quiet = JSON.stringify(c.snap());
  for (const n of [ANSWER, 54000, 60123, 54642, 5802, 321]) assert.ok(!quiet.includes(String(n)), String(n));
  assert.throws(() => c.step(2), /Schritt/);
  let L = c.step(1);
  assert.deepEqual([L.answer, L.shown.length, L.steps, L.from], [ANSWER, 0, 3, null]);
  assert.ok(!JSON.stringify(c.snap()).includes('60123'));
  assert.throws(() => c.tip(3, 5), /aufgelöst|noch nicht angefangen/);
  assert.throws(() => c.act('start'), /aufgelöst/);
  assert.throws(() => c.area.cup.setAnswer(c.g.id, 1), /aufgelöst/);
  L = c.step(2);
  assert.deepEqual(L.shown.map((r) => [r.teamId, r.guess, r.value, r.place]), [[c.teams[1].id, 60123, 5802, 3]]);
  assert.deepEqual(c.step(2).shown.length, 1);   // doppelter Tipp
  assert.throws(() => c.cup('cupFinish', { gameId: c.g.id }), /Erst alle/);
  assert.equal(reopen(c).snapshot().live.step, 2);   // Neustart mitten in der Auflösung
  L = c.step(3);
  assert.deepEqual(L.shown.map((r) => r.place).sort(), [1, 1, 3]);
  assert.throws(() => c.step(4), /Schritt/);
  c.cup('cupFinish', { gameId: c.g.id });
  const done = guessGame(c);
  assert.deepEqual(done.results.map((r) => [r.place, r.value, r.points]), [[1, 321, 4], [1, 321, 4], [3, 5802, 2]]);
  c.cup('cupGameReset', { gameId: c.g.id });
  assert.deepEqual([c.snap().live.phase, c.snap().live.locked, guessGame(c).ready], ['idle', {}, true]);
});

test('Ohne richtige Zahl keine Auflösung; „Von vorn“ löscht die Tipps, die Zahl bleibt', (t) => {
  const c = open(t, null);
  assert.equal(guessGame(c).ready, false);
  c.act('start');
  c.tip(0, 5);
  assert.throws(() => c.step(1), /richtige Zahl fehlt/);
  for (const bad of [0, 2.5, '7', 1_000_000]) assert.throws(() => c.cup('cupGuessAnswer', { gameId: c.g.id, value: bad }), /ganze Zahl/);
  assert.throws(() => c.area.cup.setAnswer(c.games[0].id, 5), /kein Schätzspiel/);
  c.cup('cupGuessAnswer', { gameId: c.g.id, value: 5 });
  assert.equal(c.step(1).answer, 5);
  c.act('reset');
  const L = c.snap().live;
  assert.deepEqual([L.phase, L.step, L.locked, L.answer], ['idle', 0, {}, undefined]);
  assert.equal(c.area.cup.plan().find((g) => g.kind === 'guess').answer, 5);
  assert.throws(() => c.step(1), /Noch kein Tipp/);
});

// Stand von vor D-164: ein Rennspiel an der Stelle, ohne Spalte und Merker
function legacy(c) {
  c.db.sqlite.prepare("UPDATE cup_games SET name = 'Lukas Rennspiel', kind = 'result', scoring = 'low', unit = 's', clock = 'person', clock_s = 900 WHERE id = ?").run(c.g.id);
  c.db.sqlite.prepare('INSERT INTO cup_attempts (game_id, team_id, player_id, name, target_ms, ms) VALUES (?, ?, ?, ?, 0, 5000)').run(c.g.id, c.teams[0].id, c.players[0].id, 'Gast 1');
  c.db.sqlite.exec("DELETE FROM settings WHERE key = 'cup_guess_plan'");
}
const looks = (s) => { const g = s.games[4]; return [g.name, g.kind, g.scoring, g.unit, g.clockSeconds, g.ready]; };
const WANT = ['Bierdeckel im Fass', 'guess', 'low', 'daneben', 600, false];

test('Bestehender Plan: das Rennspiel wird einmal ersetzt, ein gewertetes erst nach dem Verwerfen', (t) => {
  const c = open(t, null);
  legacy(c);
  c.db.sqlite.exec('ALTER TABLE cup_games DROP COLUMN answer');
  const next = reopen(c);
  assert.deepEqual(looks(next.snapshot()), WANT);
  assert.equal(c.db.sqlite.prepare('SELECT COUNT(*) AS n FROM cup_attempts').get().n, 0);

  const d = open(t, null);
  legacy(d);
  d.cup('cupResultSave', { gameId: d.g.id, results: d.teams.map((x, i) => ({ teamId: x.id, value: i + 1 })) });
  const again = reopen(d);
  assert.equal(again.snapshot().games[4].name, 'Lukas Rennspiel');
  assert.equal(again.snapshot().games[4].results.length, 4);
  again.handlers.cupGameReset({ role: 'admin' }, { gameId: d.g.id });
  assert.deepEqual(looks(again.snapshot()), WANT);
  // Ein später selbst angelegtes Rennen bleibt
  again.handlers.cupGameAdd({ role: 'admin' }, { name: 'Sackrennen', kind: 'result' });
  assert.ok(reopen(d).snapshot().games.some((g) => g.name === 'Sackrennen' && g.kind === 'result'));
});

test('Sicherung und Mitnehmen: Zahl und Tipps kommen mit, alte Dateien werden umgestellt', (t) => {
  const c = open(t);
  c.act('start');
  c.tip(0, 50000);
  const backup = parseBackup(wire(c.area.exportBackup()));
  const pack = wire(buildPack(c.area));
  c.act('reset');
  c.area.cup.setAnswer(c.g.id, 1);
  c.area.cup.restore(backup.cup, () => {});
  assert.deepEqual([c.area.cup.plan()[4].answer, c.area.cup.ownGuess(c.players[0].id)], [ANSWER, 50000]);

  const to = testArea(t);
  applyPack(to.area, [to.area], pack);
  assert.equal(to.area.cup.plan()[4].answer, ANSWER);
  assert.deepEqual(to.db.sqlite.prepare('SELECT * FROM cup_entries').all(), []);

  // Dateien von gestern, noch mit dem Rennspiel
  legacy(c);
  const oldPack = wire(buildPack(c.area));
  const oldBackup = wire(c.area.exportBackup());
  for (const g of [...oldPack.cup.games, ...oldBackup.cup.games]) delete g.answer;
  const pc = testArea(t);
  applyPack(pc.area, [pc.area], oldPack);
  pc.cup('cupSetOn', { on: true });
  assert.deepEqual(looks(pc.snap()), WANT);
  c.area.cup.restore(parseBackup(oldBackup).cup, () => {});
  assert.deepEqual(looks(c.snap()), WANT);
});

test('Spielart umstellen: Schätzen bekommt seine Vorgaben', (t) => {
  const c = open(t);
  c.cup('cupGameAdd', { name: 'Nüsse im Glas', kind: 'guess' });
  const g = c.snap().games.at(-1);
  assert.deepEqual([g.scoring, g.unit, g.clockSeconds, g.ready], ['low', 'daneben', 600, false]);
  const turm = c.snap().games.find((x) => x.name === 'Turmbau');
  c.cup('cupGameUpdate', { ...turm, kind: 'guess', unit: '' });
  const now = c.snap().games.find((x) => x.id === turm.id);
  assert.deepEqual([now.kind, now.scoring, now.unit, now.clockSeconds], ['guess', 'low', 'daneben', 600]);
  c.cup('cupGameUpdate', { ...now, clockSeconds: 300 });
  assert.equal(c.snap().games.find((x) => x.id === turm.id).clockSeconds, 300);
});
