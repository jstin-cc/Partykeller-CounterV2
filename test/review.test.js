import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewYear } from '../server/db.js';
import { testArea } from './helpers.js';

const MIN = 60_000;
const at = (day, h, m = 0) => new Date(2026, 9, day, h, m).getTime();   // Oktober 2026

test('Mittrinker: gleiche Zahl für beide, Ausgeblendete zählen nicht', (t) => {
  const { db } = testArea(t);
  const [a, b, c, x] = ['Anna', 'Bernd', 'Clara', 'Xaver'].map((n) => db.createPlayer(n, ''));
  for (const day of [3, 10]) {
    for (let i = 0; i < 4; i++) {
      db.logDrink(a.id, 'beer', at(day, 21, i * 15));
      db.logDrink(b.id, 'beer', at(day, 21, i * 15) + 2 * MIN);
      db.logDrink(x.id, 'beer', at(day, 21, i * 15) + MIN);
    }
    db.logDrink(c.id, 'shot', at(day, 21, 7));
  }
  db.setHidden(x.id, true);
  const ra = db.getPlayerReview(a.id, 2026);
  const rb = db.getPlayerReview(b.id, 2026);
  assert.deepEqual([ra.mate.name, ra.mate.moments, ra.mate.nights], ['Bernd', 8, 2]);
  assert.deepEqual([rb.mate.name, rb.mate.moments], ['Anna', 8]);
  assert.deepEqual(ra.mate.others, ['Clara']);
});

test('Mittrinker: unter drei gemeinsamen Momenten keiner', (t) => {
  const { db } = testArea(t);
  const [a, b] = ['Anna', 'Bernd'].map((n) => db.createPlayer(n, ''));
  for (const h of [20, 22]) { db.logDrink(a.id, 'beer', at(3, h)); db.logDrink(b.id, 'beer', at(3, h)); }
  assert.equal(db.getPlayerReview(a.id, 2026).mate, null);
});

test('Trinktyp: größter Ausschlag über dem Schnitt, sonst Genießer', (t) => {
  const { db } = testArea(t);
  const mk = (name, list) => {
    const p = db.createPlayer(name, '');
    list.forEach(([drink, h], i) => db.logDrink(p.id, drink, at(h < 6 ? 4 : 3, h, i)));
    return db.getPlayer(p.id).id;
  };
  const rep = (n, ...v) => Array.from({ length: n }, () => v);
  const shots = mk('Shot', [...rep(12, 'shot', 22), ...rep(4, 'beer', 22)]);
  const owl = mk('Eule', [...rep(12, 'beer', 2), ...rep(4, 'shot', 22)]);
  const beer = mk('Bier', rep(20, 'beer', 22));
  const few = mk('Wenig', rep(2, 'mix', 22));
  const type = (id) => db.getPlayerReview(id, 2026).type;
  assert.equal(type(shots).type, 'shotfraktion');
  assert.equal(type(shots).share, 75);
  assert.equal(type(owl).type, 'nachteule');
  assert.equal(type(beer).type, 'bierbaron');
  assert.deepEqual(type(few), { type: 'geniesser' });
});

test('Rückblick eines leeren Kontos bleibt heil', (t) => {
  const { db } = testArea(t);
  const p = db.createPlayer('Neu', '');
  const r = db.getPlayerReview(p.id);
  assert.equal(r.total, 0);
  assert.equal(r.mate, null);
  assert.deepEqual(r.type, { type: 'geniesser' });
});

test('Rückblick-Jahr: bis Ende Januar das alte, dann das neue', () => {
  const y = (...d) => reviewYear(new Date(...d).getTime());
  assert.equal(y(2026, 11, 23, 20), 2026);
  assert.equal(y(2027, 0, 1, 2), 2026);     // Silvesternacht
  assert.equal(y(2027, 0, 31, 23), 2026);
  assert.equal(y(2027, 1, 1, 2), 2026);     // Abend vom 31. Januar
  assert.equal(y(2027, 1, 1, 18), 2027);
});
