import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadQuiz, saveQuiz, loadGeo, saveGeo, saveImage } from '../server/cup-config.js';
import { quizSets } from '../server/cup-quiz.js';
import { geoPlaces } from '../server/cup-geo.js';
import { project, unproject } from '../public/js/cup-world.js';
import { testArea, startCup, rankPlace } from './helpers.js';

const Q = (q) => ({ q, a: ['a', 'b', 'c', 'd'], ok: 1 });
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]);

test('Fragensätze behalten ihre id beim Löschen und Umsortieren', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  // von Hand angelegt, ohne ids
  fs.writeFileSync(path.join(ctx.dir, 'cup-quiz.json'), JSON.stringify({ sets: [{ name: 'A', questions: [Q('a')] }, { name: 'B', questions: [Q('b')] }] }));
  const g = ctx.snap().games.find((x) => x.kind === 'quiz');
  ctx.cup('cupGameUpdate', { id: g.id, name: g.name, kind: 'quiz', scoring: 'high', unit: '', quizSet: 'f1' });
  const cur = loadQuiz(ctx.dir);
  ctx.area.cup.changeContent(() => saveQuiz(ctx.dir, { rev: cur.rev, sets: [cur.sets[1]] }));
  assert.deepEqual(quizSets(ctx.dir).map((s) => [s.id, s.name]), [['probe', 'Probe'], ['f1', 'B']]);
  assert.equal(ctx.snap().games.find((x) => x.id === g.id).quizSet, 'f1');
});

test('Der erste eigene Satz ersetzt die Probe, halbe Fragen werden nicht gespielt', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const set = () => ctx.snap().games.find((x) => x.kind === 'quiz').quizSet;
  const save = (sets) => ctx.area.cup.changeContent(() => saveQuiz(ctx.dir, { rev: loadQuiz(ctx.dir).rev, sets }));
  const half = { q: 'halb', a: ['', '', '', ''], ok: null };
  save([{ id: 'sneu', name: 'Neu', questions: [half] }]);
  assert.equal(set(), 'probe');
  assert.equal(ctx.snap().quizBroken, false);
  save([{ id: 'sneu', name: 'Neu', questions: [half, Q('ganz')] }]);
  assert.equal(set(), 'sneu');
  assert.deepEqual(ctx.snap().quizSets[1], { id: 'sneu', name: 'Neu', count: 1, bad: 1 });
  save([]);
  assert.equal(set(), 'probe');
});

test('Speichern prüft Stand und Werte, kaputte Datei bleibt als Kopie', (t) => {
  const { dir } = testArea(t);
  const rev = loadQuiz(dir).rev;
  saveQuiz(dir, { rev, sets: [] });
  assert.throws(() => saveQuiz(dir, { rev, sets: [] }), (e) => e.status === 409);
  const now = loadQuiz(dir).rev;
  assert.throws(() => saveQuiz(dir, { rev: now, sets: [{ name: 'x', questions: [{ ...Q('x'.repeat(201)) }] }] }), /200/);
  assert.throws(() => saveQuiz(dir, { rev: now, sets: [{ name: 'x', questions: [{ ...Q('x'), ok: 4 }] }] }), /Lösung/);
  assert.throws(() => saveGeo(dir, { rev: 'neu', places: [{ img: '../x.jpg', name: '', country: '', pos: '' }] }), /Bild/);
  fs.writeFileSync(path.join(dir, 'cup-quiz.json'), '{ kaputt');
  const bad = loadQuiz(dir);
  assert.equal(bad.broken, true);
  saveQuiz(dir, { rev: bad.rev, sets: [] });
  const copy = fs.readdirSync(dir).find((f) => f.startsWith('cup-quiz-kaputt-'));
  assert.equal(fs.readFileSync(path.join(dir, copy), 'utf8'), '{ kaputt');
});

test('Orte: hochladen, bearbeiten, löschen; fremde Dateien bleiben liegen', (t) => {
  const { dir } = testArea(t);
  assert.throws(() => saveImage(dir, Buffer.from('<svg>'.repeat(50))), /JPEG/);
  const img = saveImage(dir, JPG);
  fs.writeFileSync(path.join(dir, 'cup-geo', 'eigen.jpg'), JPG);
  const save = (places) => saveGeo(dir, { rev: loadGeo(dir).rev, places });
  save([{ img, name: 'Uluru', country: 'Australien', pos: '-25.34, 131.03' }, { img: 'eigen.jpg', name: '', country: '', pos: '' }]);
  assert.deepEqual([geoPlaces(dir).places.length, geoPlaces(dir).bad, geoPlaces(dir).broken], [1, 1, false]);
  save([]);
  assert.equal(geoPlaces(dir).probe, true);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'cup-geo')).sort(), ['eigen.jpg', 'orte.json']);
});

test('Laufender Geo Guesser bleibt beim selben Bild, wenn sich die Orte ändern', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  ctx.cup('cupSetCurrent', { id: ctx.snap().games.find((x) => x.kind === 'geo').id });
  const [a, b, c] = ['A', 'B', 'C'].map((name) => ({ img: saveImage(ctx.dir, JPG), name, country: '', pos: '1, 1' }));
  const save = (places) => ctx.area.cup.changeContent(() => saveGeo(ctx.dir, { rev: loadGeo(ctx.dir).rev, places }));
  ctx.cup('cupGeoStep', { to: 1 });
  save([a, b, c]);
  assert.equal(ctx.snap().live.phase, 'idle');   // Probe war angefangen: von vorn
  for (const to of [1, 2, 3]) ctx.cup('cupGeoStep', { to });
  rankPlace(ctx);
  for (const to of [4, 5]) ctx.cup('cupGeoStep', { to });
  save([c, a, b]);
  assert.deepEqual([ctx.snap().live.idx, ctx.snap().live.phase], [2, 'map']);
  save([c, a]);   // Ort gelöscht: der davor ist aufgelöst
  assert.deepEqual([ctx.snap().live.idx, ctx.snap().live.phase, ctx.snap().live.name], [1, 'solution', 'A']);
  assert.deepEqual(Object.values(ctx.snap().live.ranks), [1, 2, 3, 4]);   // die Plätze hängen am Bild
});

test('Karte: Antippen und Anzeigen passen zusammen', () => {
  for (const [lat, lon] of [[52.52, 13.4], [-33.86, 151.2], [64.8, -147.7], [0, 180], [-54, -170]]) {
    const { x, y } = project(lat, lon);
    const p = unproject(x, y);
    assert.ok(Math.abs(p.lat - lat) < 1e-6 && Math.abs(Math.abs(p.lon) - Math.abs(lon)) < 1e-6, `${lat}, ${lon}`);
  }
});
