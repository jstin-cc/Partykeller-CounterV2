import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { placesFrom } from '../server/cup.js';
import { quizSets } from '../server/cup-quiz.js';
import { standings, lastDone } from '../public/js/cup-ui.js';
import { testArea, startCup } from './helpers.js';

test('Gleicher Wert gibt gleichen Platz (1, 1, 3)', () => {
  const rows = placesFrom([{ teamId: 1, value: 5 }, { teamId: 2, value: 9 }, { teamId: 3, value: 9 }], 'high');
  assert.deepEqual(rows.map((r) => [r.teamId, r.place]), [[2, 1], [3, 1], [1, 3]]);
  assert.equal(placesFrom([{ teamId: 1, value: 5 }, { teamId: 2, value: 9 }], 'low')[0].teamId, 1);
});

test('Punkte je Platz summieren sich über die Spiele', (t) => {
  const ctx = testArea(t);
  const { games, rank } = startCup(ctx);
  rank(games[0], [0, 1, 2, 3]);
  rank(games[1], [1, 0, 2, 3]);
  assert.deepEqual(ctx.snap().teams.map((x) => x.total), [7, 7, 4, 2]);
  assert.deepEqual(standings(ctx.snap()).map((x) => x.place), [1, 1, 3, 4]);
});

test('Eine Korrektur macht das Spiel nicht zum zuletzt gespielten', async (t) => {
  const ctx = testArea(t);
  const { games, rank } = startCup(ctx);
  rank(games[0], [0, 1, 2, 3]);
  await new Promise((r) => setTimeout(r, 5));
  rank(games[1], [0, 1, 2, 3]);
  await new Promise((r) => setTimeout(r, 5));
  rank(games[0], [3, 2, 1, 0]);
  assert.equal(lastDone(ctx.snap()).id, games[1].id);
  assert.equal(ctx.snap().games.find((g) => g.id === games[0].id).results[0].teamId, ctx.snap().teams[3].id);
  // Verworfen und neu gespielt zählt dagegen als neu
  ctx.cup('cupGameReset', { gameId: games[0].id });
  await new Promise((r) => setTimeout(r, 5));
  rank(games[0], [0, 1, 2, 3]);
  assert.equal(lastDone(ctx.snap()).id, games[0].id);
});

const Q = (n) => ({ q: `Testfrage ${n}?`, a: ['a', 'b', 'c', 'd'], ok: 0 });

test('Fragensätze: fehlerhafte Fragen gezählt, kaputte Datei gemeldet', (t) => {
  const { dir } = testArea(t);
  const file = path.join(dir, 'cup-quiz.json');
  assert.equal(quizSets(dir).broken, false);
  fs.writeFileSync(file, JSON.stringify({ sets: [{ name: 'A', questions: [Q(1), { q: 'ohne Antworten' }, Q(2)] }] }));
  const sets = quizSets(dir);
  assert.equal(sets[1].questions.length, 2);
  assert.equal(sets[1].bad, 1);
  assert.equal(sets.broken, false);
  fs.writeFileSync(file, '{ kaputt');
  assert.equal(quizSets(dir).broken, true);
});

test('Fehlt der gewählte Fragensatz, startet das Quiz nicht mit Probefragen', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const file = path.join(ctx.dir, 'cup-quiz.json');
  fs.writeFileSync(file, JSON.stringify({ sets: [{ name: 'A', questions: [Q(1)] }] }));
  const g = ctx.snap().games.find((x) => x.kind === 'quiz');
  ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'quiz', scoring: 'high', unit: '', quizSet: 'f0' });
  ctx.cup('cupSetCurrent', { id: g.id });
  fs.rmSync(file);
  assert.equal(ctx.snap().live.setName, null);
  assert.throws(() => ctx.cup('cupQuizStart'), /Fragensatz fehlt/);
});

test('Ein laufendes Quiz behält seinen Satz, wenn die Datei verschwindet', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const file = path.join(ctx.dir, 'cup-quiz.json');
  fs.writeFileSync(file, JSON.stringify({ sets: [{ name: 'A', questions: [Q(1)] }] }));
  const g = ctx.snap().games.find((x) => x.kind === 'quiz');
  ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'quiz', scoring: 'high', unit: '', quizSet: 'f0' });
  ctx.cup('cupSetCurrent', { id: g.id });
  ctx.cup('cupQuizStart');
  fs.rmSync(file);
  assert.equal(ctx.snap().live.setName, 'A');
  assert.equal(ctx.snap().live.count, 1);
  ctx.cup('cupQuizPause');
});
