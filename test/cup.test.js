import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createCup, placesFrom } from '../server/cup.js';
import { quizSets } from '../server/cup-quiz.js';
import { geoPlaces } from '../server/cup-geo.js';
import { parseBackup } from '../server/backup.js';
import { project, WORLD_W, WORLD_H } from '../public/js/cup-world.js';
import { standings, lastDone } from '../public/js/cup-ui.js';
import { testArea, startCup, rankPlace } from './helpers.js';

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

// Alle acht Spiele werten: Team 1 und 2 im Wechsel vorn
function playAll(ctx, orders) {
  ctx.snap().games.filter((g) => !g.bonus).forEach((g, i) => {
    const ids = ctx.snap().teams.map((x) => x.id);
    ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'result', scoring: 'place', unit: '', clock: 'none' });
    ctx.cup('cupResultSave', { gameId: g.id, results: orders(i).map((t, k) => ({ teamId: ids[t], place: k + 1 })) });
  });
}
const place = (ctx) => standings(ctx.snap()).map((x) => [x.pos, x.place]);

test('Bonus bleibt ohne Gleichstand an der Spitze unsichtbar', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  assert.equal(ctx.snap().games.length, 8);
  const bonus = ctx.snap().spare[0];
  assert.equal(bonus.name, 'Brezel rausbrechen');
  // Gleichstand nur um Platz 2
  playAll(ctx, (i) => (i % 2 ? [0, 1, 2, 3] : [0, 2, 1, 3]));
  assert.equal(ctx.snap().games.length, 8);
  assert.throws(() => ctx.cup('cupSetCurrent', { id: bonus.id }), /Kein Gleichstand/);
  assert.throws(() => ctx.cup('cupResultSave', { gameId: bonus.id, results: [] }), /Kein/);
});

test('Bonus entscheidet den Gleichstand, ohne Punkte zu geben', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  playAll(ctx, (i) => (i % 2 ? [0, 1, 2, 3] : [1, 0, 2, 3]));
  const bonus = ctx.snap().games.at(-1);
  const [a, b, c] = ctx.snap().teams.map((x) => x.id);
  assert.equal(bonus.bonus, true);
  assert.deepEqual(bonus.teams, [a, b]);
  const before = ctx.snap().teams.map((x) => x.total);
  const save = (rows) => ctx.cup('cupResultSave', { gameId: bonus.id, results: rows.map((id, k) => ({ teamId: id, place: k + 1 })) });
  assert.throws(() => save([b]), /alle Teams/);
  assert.throws(() => save([b, a, c]), /alle Teams/);
  save([b, a]);
  assert.deepEqual(ctx.snap().teams.map((x) => x.total), before);
  assert.deepEqual(place(ctx), [[2, 1], [1, 2], [3, 3], [4, 4]]);
  assert.equal(lastDone(ctx.snap()).id, bonus.id);
  // Eine Korrektur löst den Gleichstand auf: Bonus verschwindet wieder
  const g = ctx.snap().games[0];
  ctx.cup('cupResultSave', { gameId: g.id, results: [a, b, c].map((id, k) => ({ teamId: id, place: k + 1 })) });
  assert.equal(ctx.snap().games.length, 8);
  assert.equal(standings(ctx.snap())[0].id, a);
});

test('Alter Startplan wird umgestellt, auch aus einer alten Sicherung', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const old = ['Quiz', 'Orte erraten', 'Turmbau', 'Musikquiz', 'Autorennen', 'Time Stop', 'Geschicklichkeit', 'Brezel rausbrechen', 'Biersorten'];
  const names = () => [...ctx.snap().games, ...ctx.snap().spare].map((g) => g.name);
  const want = names();
  const data = ctx.area.cup.exportData();
  data.games = old.map((name, i) => ({ id: i + 1, pos: i + 1, name, kind: 'result', scoring: 'place', unit: '', done_at: null, quiz_set: 'probe', quiz_pos: 0 }));
  ctx.area.cup.restore(data, () => {});
  assert.deepEqual(names(), want);
  // Datenbank von vor D-151: Spalte fehlt
  ctx.db.sqlite.exec('ALTER TABLE cup_games DROP COLUMN bonus');
  old.forEach((n, i) => ctx.db.sqlite.prepare("UPDATE cup_games SET name = ?, pos = ?, kind = 'result' WHERE id = ?").run(n, i + 1, i + 1));
  ctx.db.sqlite.exec("DELETE FROM settings WHERE key LIKE 'cup%plan'");
  const cup = createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir });
  assert.deepEqual([...cup.snapshot().games, ...cup.snapshot().spare].map((g) => g.name), want);
});

// Geo Guesser mit zwei brauchbaren Orten als aktuelles Spiel
function geoGame(ctx) {
  startCup(ctx);
  const dir = path.join(ctx.dir, 'cup-geo');
  fs.mkdirSync(dir);
  for (const f of ['1.jpg', '2.jpg']) fs.writeFileSync(path.join(dir, f), 'x');
  const places = [
    { img: '1.jpg', name: 'Machu Picchu', country: 'Peru', pos: '-13.1631, -72.5450' },
    { img: 'fehlt.jpg', name: 'Ohne Bild', pos: '1, 1' },
    { img: '../1.jpg', name: 'Pfad', pos: '1, 1' },
    { img: '1.jpg', name: 'Ohne Lage', pos: 'Peru' },
    { img: '1.jpg', name: 'Südpol', pos: '-90, 0' },
    { img: '2.jpg', name: 'Uluru', pos: '-25.34,131.03' },
  ];
  fs.writeFileSync(path.join(dir, 'orte.json'), `\uFEFF${JSON.stringify({ places })}`);
  const g = ctx.snap().games.find((x) => x.kind === 'geo');
  ctx.cup('cupSetCurrent', { id: g.id });
  return g;
}

test('Geo Guesser: Bild, Karte, Auflösung, Lösung erst am Schluss', (t) => {
  const ctx = testArea(t);
  const g = geoGame(ctx);
  assert.deepEqual(ctx.snap().geo, { count: 2, probe: false, bad: 4, broken: false });
  assert.equal(ctx.snap().live.phase, 'idle');
  assert.equal(ctx.area.cup.geoImage(0), null);
  const step = (to) => { ctx.cup('cupGeoStep', { to }); return ctx.snap().live; };
  assert.throws(() => step(3), /ein Schritt/);
  assert.equal(step(1).phase, 'photo');
  assert.equal(ctx.snap().view, 'game');
  assert.equal(step(1).step, 1);   // doppelter Tipp schaltet nicht weiter
  assert.equal(ctx.area.cup.geoImage(0).file, '1.jpg');
  assert.equal(ctx.area.cup.geoImage(1), null);
  assert.equal(step(2).phase, 'map');
  assert.doesNotMatch(JSON.stringify(ctx.snap()), /Machu|13\.16/);
  // Neustart mitten in der Karte: gleiche Stelle
  const again = createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir });
  assert.equal(again.snapshot().live.phase, 'map');
  const solved = step(3);
  assert.deepEqual([solved.name, solved.country, solved.lat, solved.lon], ['Machu Picchu', 'Peru', -13.1631, -72.545]);
  rankPlace(ctx);
  assert.equal(step(4).idx, 1);
  step(5); step(6);
  assert.throws(() => step(7), /Ungültiger Schritt/);
  assert.throws(() => ctx.cup('cupGeoStep', { to: 5 }, { role: 'player' }), /Admins/);
  rankPlace(ctx);
  // Werten wie ein Ergebnis-Spiel, Verwerfen beginnt von vorn
  ctx.cup('cupResultSave', { gameId: g.id, results: ctx.snap().teams.map((x, i) => ({ teamId: x.id, value: i })) });
  assert.equal(ctx.snap().games.find((x) => x.id === g.id).results[0].teamId, ctx.snap().teams[3].id);
  assert.throws(() => step(5), /gewertet/);
  parseBackup(JSON.parse(JSON.stringify(ctx.area.exportBackup())));
  ctx.cup('cupGameReset', { gameId: g.id });
  assert.equal(ctx.snap().live.phase, 'idle');
});

test('Geo Guesser: erst jedes Team eintragen, dann weiter; Punkte aus allen Orten', (t) => {
  const ctx = testArea(t);
  const g = geoGame(ctx);
  const [a, b, c, d] = ctx.snap().teams.map((x) => x.id);
  ctx.cup('cupSetMember', { playerId: ctx.snap().teams[3].members[0].id, teamId: null });   // leeres Team zählt nicht
  const step = (to) => { ctx.cup('cupGeoStep', { to }); return ctx.snap().live; };
  const put = (teamId, place, idx = 0) => { ctx.cup('cupGeoPlace', { gameId: g.id, idx, teamId, place }); return ctx.snap().live.ranks; };
  step(1); step(2);
  assert.throws(() => put(a, 1), /nicht aufgelöst/);
  step(3);
  assert.throws(() => step(4), /alle Teams/);
  put(a, 1); put(b, 2);
  assert.throws(() => step(4), /alle Teams/);
  assert.deepEqual(put(b, 1), { [a]: 2, [b]: 1 });   // Tausch
  assert.deepEqual(put(c, 1), { [a]: 2, [c]: 1 });   // vergebener Platz: b ist wieder offen
  assert.deepEqual(put(a, null), { [c]: 1 });
  assert.throws(() => put(d, 1), /Team/);
  assert.throws(() => put(a, 4), /Platz/);
  assert.throws(() => ctx.cup('cupGeoPlace', { gameId: g.id, idx: 0, teamId: a, place: 2 }, { role: 'player' }), /Admins/);
  put(a, 2); put(b, 3);
  assert.equal(step(2).phase, 'map');   // zurück geht immer
  step(3); step(4); step(5); step(6);
  assert.throws(() => put(a, 1), /nicht aufgelöst/);
  assert.throws(() => ctx.cup('cupResultSave', { gameId: g.id, results: [{ teamId: a, value: 1 }] }), /alle Teams/);
  put(a, 1, 1); put(b, 2, 1); put(c, 3, 1);
  assert.deepEqual(ctx.snap().live.points, { [a]: 5, [b]: 3, [c]: 4 });
  const saved = parseBackup(JSON.parse(JSON.stringify(ctx.area.exportBackup()))).cup;
  assert.equal(saved.entries.length, 6);
  ctx.cup('cupGameReset', { gameId: g.id });
  assert.deepEqual(Object.values(ctx.snap().live.points), [0, 0, 0]);
  ctx.area.cup.restore(saved, () => {});
  assert.deepEqual(ctx.snap().live.points, { [a]: 5, [b]: 3, [c]: 4 });
});

test('Lieder raten: Punkte live, alter Plan wird einmal umgestellt', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const g = ctx.snap().games.find((x) => x.kind === 'music');
  assert.deepEqual([g.name, g.scoring, g.unit], ['Lieder raten / Baseline', 'high', 'Punkte']);
  const [a, b] = ctx.snap().teams.map((x) => x.id);
  const point = (teamId, delta) => { ctx.cup('cupMusicPoint', { gameId: g.id, teamId, delta }); return ctx.snap().live.points[teamId]; };
  assert.throws(() => point(a, 1), /aktuelle/);
  ctx.cup('cupSetCurrent', { id: g.id });
  assert.equal(point(a, -1), 0);
  point(a, 1);
  assert.equal(point(a, 1), 2);
  assert.equal(point(b, 1), 1);
  assert.throws(() => point(a, 50), /Punkte/);
  assert.throws(() => ctx.cup('cupMusicPoint', { gameId: g.id, teamId: a, delta: 1 }, { role: 'player' }), /Admins/);
  const reopen = () => createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir }).snapshot().games.find((x) => x.id === g.id);
  assert.equal(createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir }).snapshot().live.points[a], 2);
  ctx.db.sqlite.exec("UPDATE cup_games SET kind = 'result', scoring = 'place' WHERE kind = 'music'");
  assert.equal(reopen().kind, 'result');   // eigene Wahl bleibt
  ctx.db.sqlite.exec("DELETE FROM settings WHERE key = 'cup_music_plan'");
  assert.deepEqual([reopen().kind, reopen().scoring], ['music', 'high']);
});

test('Geo Guesser: ohne Datei Probebilder, kaputte Datei ohne Ausweichen', (t) => {
  const { dir } = testArea(t);
  const probe = geoPlaces(dir);
  assert.equal(probe.probe, true);
  for (const p of probe.places) assert.ok(fs.existsSync(path.join(probe.dir, p.img)));
  fs.mkdirSync(path.join(dir, 'cup-geo'));
  fs.writeFileSync(path.join(dir, 'cup-geo', 'orte.json'), '{ kaputt');
  assert.deepEqual(geoPlaces(dir).places, []);
  assert.equal(geoPlaces(dir).broken, true);
});

test('Geo Guesser im bestehenden Plan wird einmal umgestellt', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const kind = (cup) => cup.snapshot().games.find((g) => g.name === 'Geo Guesser').kind;
  const reopen = () => createCup({ id: 'partykeller', db: ctx.db }, { sqlite: ctx.db.sqlite, dataDir: ctx.dir });
  ctx.db.sqlite.exec("UPDATE cup_games SET kind = 'result' WHERE kind = 'geo'");
  assert.equal(kind(reopen()), 'result');   // eigene Wahl bleibt
  ctx.db.sqlite.exec("DELETE FROM settings WHERE key = 'cup_geo_plan'");
  assert.equal(kind(reopen()), 'geo');
});

test('Weltkarte: Orte liegen, wo sie hingehören', () => {
  const berlin = project(52.52, 13.4), sydney = project(-33.86, 151.2), alaska = project(64.8, -147.7);
  assert.ok(berlin.x > WORLD_W * 0.48 && berlin.x < WORLD_W * 0.53 && berlin.y < WORLD_H / 2);
  assert.ok(sydney.x > WORLD_W * 0.85 && sydney.y > WORLD_H / 2);
  assert.ok(alaska.x < WORLD_W * 0.1);
});

test('Ohne Gleichstand: Nachfrage nach dem letzten Spiel, Bonus nur auf Wunsch (D-163)', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const bonus = ctx.snap().spare[0];
  assert.equal(ctx.snap().bonusAsk, null);
  assert.throws(() => ctx.cup('cupBonus', { play: true }), /alle Spiele/);
  playAll(ctx, (i) => (i % 2 ? [0, 1, 2, 3] : [0, 2, 1, 3]));   // Team 2 und 3 gleichauf auf Platz 2
  assert.equal(ctx.snap().bonusAsk, 'open');
  assert.throws(() => ctx.cup('cupBonus', { play: true }, { role: 'user' }));
  ctx.cup('cupBonus', { play: false });
  assert.deepEqual([ctx.snap().bonusAsk, ctx.snap().games.length], ['no', 8]);
  ctx.cup('cupBonus', { play: true });
  const s = ctx.snap();
  const ids = s.teams.map((x) => x.id);
  assert.deepEqual([s.bonusAsk, s.current, s.view, s.games.at(-1).tie, s.games.at(-1).teams], ['yes', bonus.id, 'intro', false, ids]);
  // Doch nicht: zurück zum Stand nach dem letzten Spiel
  ctx.cup('cupBonus', { play: false });
  assert.deepEqual([ctx.snap().view, ctx.snap().current], ['board', s.games.at(-2).id]);
  ctx.cup('cupBonus', { play: true });
  ctx.cup('cupResultSave', { gameId: bonus.id, results: [3, 2, 1, 0].map((i, k) => ({ teamId: ids[i], place: k + 1 })) });
  assert.deepEqual(place(ctx), [[1, 1], [3, 2], [2, 3], [4, 4]]);   // der Sieger bleibt, Platz 2 ist entschieden
  // Ein Spiel neu gewertet: neu fragen
  const g = ctx.snap().games[0];
  ctx.cup('cupGameReset', { gameId: g.id });
  assert.equal(ctx.snap().bonusAsk, null);
  ctx.cup('cupResultSave', { gameId: g.id, results: [0, 2, 1, 3].map((i, k) => ({ teamId: ids[i], place: k + 1 })) });
  assert.equal(ctx.snap().bonusAsk, 'open');
});

test('Gleichstand rechnet beim Bauen mit den Punkten im Set (D-160)', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  playAll(ctx, (i) => (i % 2 ? [0, 1, 2, 3] : [1, 0, 2, 3]));
  const ids = ctx.snap().teams.map((x) => x.id);
  assert.ok(ctx.snap().games.at(-1).bonus);
  // Zwei Sets: Team 1 und 3 bauen Set 1, Team 2 und 4 Set 2; Team 1 wird Erster (5), Team 2
  // Zweiter (3). Mit den normalen Punkten (4 und 3) wäre es ein Gleichstand.
  const g = ctx.snap().games.find((x) => x.name === 'Blind Bauen');
  ctx.cup('cupGameReset', { gameId: g.id });
  ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'result', scoring: 'low', unit: 's', clock: 'teams', sets: 2, setPoints: [5, 3, 1] });
  ctx.cup('cupSetCurrent', { id: g.id });
  ctx.cup('cupClock', { gameId: g.id, act: 'assign', teamId: ids[1], set: 2 });
  ctx.cup('cupClock', { gameId: g.id, act: 'assign', teamId: ids[2], set: 1 });
  ctx.cup('cupResultSave', { gameId: g.id, results: [[0, 10], [1, 20], [2, 20], [3, 10]].map(([i, value]) => ({ teamId: ids[i], value })) });
  const s = ctx.snap();
  assert.deepEqual(s.teams.slice(0, 2).map((x) => x.total), [29, 28]);
  assert.equal(s.games.some((x) => x.bonus), false);
});

test('Reihenfolge der Spiele, auch bei ausgeschaltetem Cup (D-163)', (t) => {
  const ctx = testArea(t);
  const ids = ctx.area.cup.plan().filter((g) => !g.bonus).map((g) => g.id);
  assert.equal(ids.length, 8);
  const next = [ids[7], ...ids.slice(0, 7)];
  assert.equal(ctx.area.cup.setOrder(next), true);
  assert.deepEqual(ctx.area.cup.plan().map((g) => [g.name, g.bonus]).filter((x, i) => i === 0 || i === 8), [['Blind Bauen', false], ['Brezel rausbrechen', true]]);
  for (const bad of [null, ids.slice(1), [...ids.slice(1), ids[1]], [...ids.slice(1), 999]]) assert.equal(ctx.area.cup.setOrder(bad), false);
  ctx.cup('cupSetOn', { on: true });
  assert.deepEqual(ctx.snap().games.map((g) => g.id), next);
});
