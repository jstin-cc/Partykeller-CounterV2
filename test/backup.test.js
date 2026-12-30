import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseBackup } from '../server/backup.js';
import { createAutoBackup } from '../server/autobackup.js';
import { loginLimiter } from '../server/ratelimit.js';
import { testArea, startCup, wait } from './helpers.js';

const roundtrip = (area) => parseBackup(JSON.parse(JSON.stringify(area.exportBackup())));

test('Sicherung bringt Getränke und Cup vollständig zurück', (t) => {
  const ctx = testArea(t);
  const { games, rank, players } = startCup(ctx);
  ctx.db.logDrink(players[0].id, 'beer');
  rank(games[0], [0, 1, 2, 3]);
  const saved = roundtrip(ctx.area);
  const before = ctx.area.cup.exportData();

  ctx.cup('cupResetAll', { confirm: 'CUP' });
  ctx.db.deletePlayer(players[1].id);
  ctx.area.cup.restore(saved.cup, () => ctx.db.importBackup(saved));

  assert.deepEqual(ctx.area.cup.exportData(), before);
  assert.deepEqual(ctx.snap().teams.map((x) => x.members.length), [1, 1, 1, 1]);
  assert.equal(ctx.db.getPlayer(players[0].id).beers, 1);
});

test('Ältere Sicherung ohne Cup lässt Teams und Zuteilungen stehen', (t) => {
  const ctx = testArea(t);
  const { games, rank } = startCup(ctx);
  rank(games[0], [0, 1, 2, 3]);
  const saved = roundtrip(ctx.area);
  ctx.area.cup.restore(null, () => ctx.db.importBackup(saved));
  assert.deepEqual(ctx.snap().teams.map((x) => x.members.length), [1, 1, 1, 1]);
  assert.deepEqual(ctx.snap().teams.map((x) => x.total), [4, 3, 2, 1]);
});

test('Scheitert das Einspielen, bleibt alles beim Alten', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const saved = roundtrip(ctx.area);
  const before = JSON.stringify(ctx.area.cup.exportData());
  assert.throws(() => ctx.area.cup.restore(saved.cup, () => { ctx.db.importBackup(saved); throw new Error('Test'); }), /Test/);
  assert.equal(JSON.stringify(ctx.area.cup.exportData()), before);
});

test('Cup-Teil mit Verweis ins Leere wird abgelehnt', (t) => {
  const ctx = testArea(t);
  startCup(ctx);
  const data = JSON.parse(JSON.stringify(ctx.area.exportBackup()));
  data.cup.members[0].team_id = 999;
  assert.throws(() => parseBackup(data), /Cup/);
});

test('Automatische Sicherung: Tagesstand, laufender Abend, Kopie', async (t) => {
  const ctx = testArea(t);
  const { players } = startCup(ctx);
  const dir = path.join(ctx.dir, 'backups');
  const copyDir = path.join(ctx.dir, 'stick');
  // alte Tage: nur die drei jüngsten bleiben
  fs.mkdirSync(dir, { recursive: true });
  for (const d of ['2020-01-01', '2020-01-02', '2020-01-03']) fs.writeFileSync(path.join(dir, `partykeller-auto-${d}.json`), '{}');
  const auto = createAutoBackup(ctx.area, dir, { copyDir, runningMs: 60 });
  ctx.db.logDrink(players[0].id, 'beer');
  auto.afterDrink();
  ctx.db.logDrink(players[0].id, 'beer');
  auto.afterDrink();
  await wait(400);
  const names = fs.readdirSync(dir).sort();
  const today = names.filter((n) => !n.includes('2020'));
  assert.equal(today.length, 2);
  assert.ok(today.some((n) => n.endsWith('-laufend.json')));
  assert.deepEqual(names.filter((n) => n.includes('2020')), ['partykeller-auto-2020-01-02.json', 'partykeller-auto-2020-01-03.json']);
  const running = JSON.parse(fs.readFileSync(path.join(copyDir, today.find((n) => n.endsWith('-laufend.json'))), 'utf8'));
  assert.equal(running.drinkLog.length, 2);
  assert.equal(parseBackup(running).cup.members.length, 4);
});

test('Fehlversuche zählen je Ziel, eine andere Anmeldung löscht sie nicht', () => {
  for (let i = 0; i < 5; i++) { loginLimiter.fail('ip|pk|admin'); loginLimiter.clear('ip|pk|konto'); }
  assert.ok(loginLimiter.blockedFor('ip|pk|admin') > 0);
  assert.equal(loginLimiter.blockedFor('ip|pk|konto'), null);
});

test('Ganzen Cup löschen: wie neu, vorher gesichert, ohne Sicherung bleibt alles', (t) => {
  const ctx = testArea(t);
  const { games, rank, players } = startCup(ctx);
  const dir = path.join(ctx.dir, 'backups');
  rank(games[0], [0, 1, 2, 3]);
  ctx.cup('cupTeamUpdate', { id: ctx.snap().teams[0].id, name: 'Anders', color: 1 });
  ctx.cup('cupSetPoints', { points: [9, 1] });
  const before = ctx.area.cup.exportData();
  ctx.area.backups = { now() { throw new Error('Platte voll'); } };
  assert.throws(() => ctx.area.cup.wipe(), /Platte voll/);
  assert.deepEqual(ctx.area.cup.exportData(), before);

  ctx.area.backups = createAutoBackup(ctx.area, dir);
  ctx.area.cup.wipe();
  const snap = ctx.snap();
  assert.deepEqual(snap.teams.map((x) => [x.name, x.members.length, x.total]), [['Korken', 0, 0], ['Konfetti', 0, 0], ['Kater', 0, 0], ['Wunderkerze', 0, 0]]);
  assert.deepEqual([snap.on, snap.view, snap.points, snap.games.length, snap.games.some((g) => g.done)], [true, 'teams', [4, 3, 2, 1], 8, false]);
  assert.ok(snap.games.every((g) => !before.games.some((x) => x.id === g.id)));   // neue Nummern
  assert.ok(ctx.db.getPlayer(players[0].id));   // Gäste bleiben
  // Weniger Teams und Spiele als im Startplan
  const file0 = fs.readdirSync(dir)[0];
  ctx.cup('cupTeamDelete', { id: snap.teams[3].id });
  for (const g of snap.games.slice(3)) ctx.cup('cupGameDelete', { id: g.id });
  ctx.area.backups = { now() {}, changed() {} };
  ctx.area.cup.wipe();
  assert.deepEqual([ctx.snap().teams.length, ctx.snap().games.length], [4, 8]);
  const file = file0;
  assert.match(file, /^partykeller-vor-cup-reset-.*\.json$/);
  const saved = parseBackup(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
  ctx.area.cup.restore(saved.cup, () => ctx.db.importBackup(saved));
  assert.deepEqual(ctx.area.cup.exportData(), before);
});
