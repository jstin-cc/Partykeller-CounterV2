import test from 'node:test';
import assert from 'node:assert/strict';
import { readDraft, previewResult, startChecks, beforeStart } from '../public/js/cup-check.js';
import { testArea, startCup } from './helpers.js';

const results = (g) => g.results.map((r) => [r.teamId, r.place, r.value, r.points]);
const preview = (p) => p.rows.map((r) => [r.teamId, r.place, r.value, r.points]);

test('Vorschau und Wertung des Servers sind gleich, auch bei Gleichstand', (t) => {
  const ctx = testArea(t);
  const { teams } = startCup(ctx);
  const games = () => ctx.snap().games;
  const cases = [
    ['place', [2, 1, 2, 4]],
    ['high', ['12,5', '80', '12,5', '3']],
    ['low', ['12,5', '80', '12,5', '3']],
  ];
  for (const [scoring, values] of cases) {
    const g0 = games().find((g) => g.kind === 'result');
    ctx.cup('cupGameUpdate', { id: g0.id, name: g0.name, kind: 'result', scoring, unit: '', quizSet: 'probe' });
    const g = games().find((x) => x.id === g0.id);
    const draft = new Map(teams.map((x, i) => [x.id, values[i]]));
    const p = previewResult(ctx.snap(), g, draft);
    ctx.cup('cupResultSave', { gameId: g.id, results: readDraft(ctx.snap(), g, draft).entries });
    const byTeam = (rows) => [...rows].sort((a, b) => a[0] - b[0]);
    assert.deepEqual(byTeam(preview(p)), byTeam(results(games().find((x) => x.id === g.id))), scoring);
    assert.deepEqual(p.missing, []);
    ctx.cup('cupGameReset', { gameId: g.id });
  }
});

test('Time Stop und Quiz: Vorschau wie die Wertung', (t) => {
  const ctx = testArea(t);
  const { teams, players } = startCup(ctx);
  for (const kind of ['timestop', 'quiz']) {
    const g = ctx.snap().games.find((x) => x.kind === kind);
    ctx.cup('cupSetCurrent', { id: g.id });
    if (kind === 'timestop') {
      const add = ctx.db.sqlite.prepare('INSERT INTO cup_attempts (game_id, team_id, player_id, name, target_ms, ms) VALUES (?, ?, ?, ?, ?, ?)');
      [[0, 10400], [1, 9000], [0, 9500], [2, 10033]].forEach(([i, ms]) => add.run(g.id, teams[i].id, players[i].id, players[i].name, 10000, ms));
    }
    const p = previewResult(ctx.snap(), g, new Map());
    assert.deepEqual(p.missing, kind === 'timestop' ? [teams[3].id] : []);
    ctx.cup('cupFinish', { gameId: g.id });
    assert.deepEqual(preview(p), results(ctx.snap().games.find((x) => x.id === g.id)));
  }
});

test('Vergessene Plätze und Zahlendreher in der Eingabe fallen auf', (t) => {
  const ctx = testArea(t);
  const { teams } = startCup(ctx);
  const snap = ctx.snap();
  const read = (scoring, values) => readDraft(snap, { scoring }, new Map(values.map((v, i) => [teams[i].id, v])));
  assert.equal(read('place', [2, 3]).error, 'Platz 1 fehlt');
  assert.equal(read('place', [1, 3]).error, 'Platz 2 fehlt');
  assert.equal(read('place', [1, 1, 3]).entries.length, 3);
  assert.match(read('high', ['12', '1o']).error, /Konfetti/);
  assert.match(read('high', ['', ' ']).error, /nichts/);
  assert.deepEqual(previewResult(snap, { id: 1, kind: 'result', scoring: 'high' }, new Map([[teams[0].id, '5']])).missing,
    teams.slice(1).map((x) => x.id));
});

test('Startcheck meldet Fernseher, Teams und Fragen', (t) => {
  const ctx = testArea(t);
  ctx.cup('cupSetOn', { on: true });
  const p = ctx.db.createPlayer('Flo', '');
  const level = (cup, players) => Object.fromEntries(startChecks(cup, players, 'host/tv').map((c) => [c.key.replace(/\d+/, ''), c.level]));
  const players = [{ id: p.id, name: 'Flo', hidden: false }];
  assert.deepEqual(level(ctx.snap(), players), { tv: 'bad', teams: 'bad', quiz: 'bad' });

  const snap = ctx.snap();
  snap.tv = 1;
  snap.teams.forEach((x, i) => { x.members = [{ id: `m${i}`, name: `M${i}` }]; });
  snap.quizSets.push({ id: 'f0', name: 'A', count: 15, bad: 0 });
  snap.games.find((g) => g.kind === 'quiz').quizSet = 'f0';
  assert.deepEqual(level(snap, players), { tv: 'ok', teams: 'warn', quiz: 'ok' });
  assert.deepEqual(level(snap, [{ ...players[0], hidden: true }]), { tv: 'ok', teams: 'ok', quiz: 'ok' });
});

test('Startcheck verschwindet mit dem ersten Spiel', (t) => {
  const ctx = testArea(t);
  const { games, rank } = startCup(ctx);
  assert.equal(beforeStart(ctx.snap()), true);
  ctx.cup('cupSetView', { view: 'intro' });
  assert.equal(beforeStart(ctx.snap()), false);
  rank(games[0], [0, 1, 2, 3]);
  ctx.cup('cupSetView', { view: 'board' });
  assert.equal(beforeStart(ctx.snap()), false);
});
