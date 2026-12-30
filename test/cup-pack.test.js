import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildPack, applyPack } from '../server/cup-pack.js';
import { createAutoBackup } from '../server/autobackup.js';
import { loadQuiz, saveQuiz, loadGeo, saveGeo, saveImage } from '../server/cup-config.js';
import { geoPlaces } from '../server/cup-geo.js';
import { testArea, startCup } from './helpers.js';

const Q = (q) => ({ q, a: ['a', 'b', 'c', 'd'], ok: 2 });
const jpg = (n) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, n)]);
const wire = (p) => JSON.parse(JSON.stringify(p));

// Fertig vorbereiteter PC
function prepared(t) {
  const ctx = testArea(t);
  const s = startCup(ctx);
  ctx.area.cup.changeContent(() => saveQuiz(ctx.dir, { rev: 'neu', sets: [{ id: 'party', name: 'Party', questions: [Q('eins'), Q('zwei')] }] }));
  const img = saveImage(ctx.dir, jpg(1));
  fs.writeFileSync(path.join(ctx.dir, 'cup-geo', 'berg.jpg'), jpg(2));   // von Hand abgelegt
  ctx.area.cup.changeContent(() => saveGeo(ctx.dir, { rev: 'neu', places: [
    { img, name: 'Turm', country: 'Frankreich', pos: '48.8, 2.3' }, { img: 'berg.jpg', name: 'Berg', country: '', pos: '-13.1, -72.5' }] }));
  ctx.cup('cupTeamUpdate', { id: s.teams[0].id, name: 'Raketen', color: 5 });
  ctx.cup('cupSetPoints', { points: [6, 5, 4, 3, 2, 1] });
  const bauen = ctx.snap().games.find((g) => g.name === 'Blind Bauen');
  ctx.cup('cupSetCurrent', { id: bauen.id });
  ctx.cup('cupClock', { gameId: bauen.id, act: 'assign', teamId: s.teams[0].id, set: 2 });
  s.rank(s.games[0], [0, 1, 2, 3]);
  return { ...ctx, ...s };
}

test('Mitnehmen: alles Vorbereitete kommt am anderen PC an, Gäste und Getränke dort bleiben', (t) => {
  const from = prepared(t);
  const pack = wire(buildPack(from.area));
  const to = testArea(t);
  to.area.backups = createAutoBackup(to.area, path.join(to.dir, 'backups'));
  const old = startCup(to);   // dort lief schon etwas: gleiche Namen, andere Konten
  to.db.renamePlayer(old.players[3].id, 'Jemand');
  for (let i = 0; i < 3; i++) to.db.logDrink(old.players[0].id, 'beer');
  old.rank(old.games[0], [3, 2, 1, 0]);
  applyPack(to.area, [to.area], pack);

  const a = from.snap(); const b = to.snap();
  const teams = (s) => s.teams.map((x) => [x.name, x.color, x.members.length]);
  assert.deepEqual(teams(b), teams(a));
  assert.deepEqual(b.points, [6, 5, 4, 3, 2, 1]);
  const plan = (s) => s.games.map((g) => [g.name, g.kind, g.scoring, g.unit, g.quizSet, g.clock, g.clockSeconds, g.sets, g.bonus]);
  assert.deepEqual(plan(b), plan(a));
  assert.equal(b.games.find((g) => g.kind === 'quiz').quizSet, 'party');
  assert.ok(b.games.every((g) => !g.done && !g.results.length));   // keine Wertungen
  assert.ok(b.games.every((g) => !old.games.some((x) => x.id === g.id)));   // neue Nummern
  // Zuteilung über den Namen, das Konto von hier behält Nummer und Getränke
  const member = (i) => to.db.sqlite.prepare('SELECT team_id FROM cup_members WHERE player_id = ?').get(old.players[i].id)?.team_id;
  assert.equal(member(0), b.teams[0].id);
  assert.equal(to.db.getPlayer(old.players[0].id).beers, 3);
  // Set-Zuteilung vom Bauen
  const bauen = b.games.find((g) => g.name === 'Blind Bauen');
  to.cup('cupSetCurrent', { id: bauen.id });
  assert.equal(to.snap().live.sets[b.teams[0].id], 2);
  // Fragen, Orte, Bilder
  assert.deepEqual(loadQuiz(to.dir).sets, loadQuiz(from.dir).sets);
  const geo = geoPlaces(to.dir);
  assert.deepEqual([geo.probe, geo.bad, geo.places.map((p) => p.name)], [false, 0, ['Turm', 'Berg']]);
  geo.places.forEach((p, i) => assert.deepEqual(fs.readFileSync(path.join(geo.dir, p.img)), jpg(i + 1)));
  // Zweimal einspielen legt nichts doppelt an
  const count = to.db.countPlayers();
  applyPack(to.area, [to.area], pack);
  assert.equal(to.db.countPlayers(), count);
  assert.equal(fs.readdirSync(geo.dir).length, 3);
  assert.deepEqual(teams(to.snap()), teams(a));
});

test('Mitnehmen auf einen leeren PC: Leute werden angelegt, die Sicherung davor führt zurück', (t) => {
  const from = prepared(t);
  const to = testArea(t);
  to.area.backups = createAutoBackup(to.area, path.join(to.dir, 'backups'));
  const img = saveImage(to.dir, jpg(9));
  saveGeo(to.dir, { rev: 'neu', places: [{ img, name: 'Alt', country: '', pos: '1, 1' }] });
  applyPack(to.area, [to.area], wire(buildPack(from.area)));
  assert.equal(to.db.countPlayers(), 4);
  assert.equal(to.db.getPlayer(from.players[2].id).name, from.players[2].name);
  to.cup('cupSetOn', { on: true });   // legt keinen Startplan dazu
  assert.equal(to.snap().teams[0].name, 'Raketen');
  assert.equal(fs.existsSync(path.join(to.dir, 'cup-geo', img)), false);
  const file = fs.readdirSync(path.join(to.dir, 'backups')).find((f) => f.includes('mitnehmen-vor-import'));
  applyPack(to.area, [to.area], JSON.parse(fs.readFileSync(path.join(to.dir, 'backups', file), 'utf8')));
  assert.deepEqual(geoPlaces(to.dir).places.map((p) => p.name), ['Alt']);
  assert.equal(to.snap().teams[0].name, 'Raketen');   // vorher leer: lässt den Cup stehen
});

test('Mitnehmen: falsche oder kaputte Dateien ändern nichts', (t) => {
  const from = prepared(t);
  const good = wire(buildPack(from.area));
  const state = () => JSON.stringify([from.area.cup.exportData(), loadQuiz(from.dir), loadGeo(from.dir), from.db.countPlayers()]);
  const before = state();
  const bad = (change, re) => { const p = wire(good); change(p); assert.throws(() => applyPack(from.area, [from.area], p), re); assert.equal(state(), before); };
  assert.throws(() => applyPack(from.area, [from.area], null), /keine Datei/);
  assert.throws(() => applyPack(from.area, [from.area], wire(from.area.exportBackup())), /Sicherung/);
  bad((p) => { p.area = 'youngstars'; }, /anderen Bereich/);
  bad((p) => { p.points = ['x']; }, /Punkte/);
  bad((p) => { p.cup.members[0].player_id = 'fremd'; }, /beschädigt/);
  bad((p) => { p.quiz.sets[0].questions[0].ok = 7; }, /Lösung/);
  bad((p) => { p.images['berg.jpg'] = Buffer.alloc(300).toString('base64'); }, /Bild/);
  bad((p) => { p.cup.teams.push(p.cup.teams[0]); }, /./);   // erst in der Datenbank ein Fehler
  // Unlesbare Fragen fallen beim Herunterladen auf, nicht erst drüben
  fs.writeFileSync(path.join(from.dir, 'cup-quiz.json'), '{');
  assert.throws(() => buildPack(from.area), /nicht lesen/);
});

test('Reine Fragendatei kommt dazu, der Rest bleibt (D-162)', (t) => {
  const ctx = prepared(t);
  const before = ctx.area.cup.exportData();
  const file = (id, q) => ({
    format: 'partykeller-cup-vorbereitung', version: 1, points: [1], players: [], images: {}, geo: { places: [] },
    cup: { teams: [], members: [], games: [], results: [], quiz: [], attempts: [], entries: [] },
    quiz: { add: true, sets: [{ id, name: 'Neu', questions: [Q(q)] }] },
  });
  applyPack(ctx.area, [ctx.area], file('neu', 'drei'));
  applyPack(ctx.area, [ctx.area], file('neu', 'vier'));   // noch einmal: ersetzt nur sich selbst
  assert.deepEqual(loadQuiz(ctx.dir).sets.map((s) => [s.id, s.questions.map((x) => x.q)]), [['party', ['eins', 'zwei']], ['neu', ['vier']]]);
  assert.deepEqual(ctx.area.cup.exportData(), before);
  assert.equal(loadGeo(ctx.dir).places.length, 2);
  // Ohne eigene Fragen spielt das Quiz gleich den neuen Satz
  const empty = testArea(t);
  startCup(empty);
  applyPack(empty.area, [empty.area], file('neu', 'drei'));
  assert.equal(empty.snap().games.find((g) => g.kind === 'quiz').quizSet, 'neu');
});
