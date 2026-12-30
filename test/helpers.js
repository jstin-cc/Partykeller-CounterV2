import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../server/db.js';
import { createCup } from '../server/cup.js';

// Bereich mit Wegwerf-Datenbank im Temp-Ordner; die echten Daten in data/
// bleiben unberührt
export function testArea(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-test-'));
  const db = createDb(path.join(dir, 'test.db'));
  const area = { id: 'partykeller', db };
  area.cup = createCup(area, { sqlite: db.sqlite, dataDir: dir });
  area.exportBackup = () => ({ ...db.exportBackup(), cup: area.cup.exportData(), area: area.id });
  t.after(() => { db.sqlite.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const admin = { role: 'admin' };
  const cup = (type, msg = {}, auth = admin) => area.cup.handlers[type](auth, msg);
  return { area, db, dir, cup, snap: () => area.cup.snapshot() };
}

// Vier Teams mit je einem Konto; rank(spiel, [teamindex …]) wertet nach Platz
export function startCup(ctx) {
  ctx.cup('cupSetOn', { on: true });
  const teams = ctx.snap().teams;
  const players = teams.map((team, i) => {
    const p = ctx.db.createPlayer(`Gast ${i + 1}`, '');
    ctx.cup('cupSetMember', { playerId: p.id, teamId: team.id });
    return p;
  });
  const games = ctx.snap().games.filter((g) => g.kind === 'result');
  const rank = (game, order) => ctx.cup('cupResultSave', {
    gameId: game.id,
    results: order.map((i, k) => ({ teamId: teams[i].id, place: k + 1, value: game.scoring === 'low' ? k + 1 : 100 - k })),
  });
  return { teams, players, games, rank };
}
// Geo Guesser: am aufgelösten Ort alle Teams der Reihe nach eintragen
export function rankPlace(ctx, order) {
  const L = ctx.snap().live;
  (order ?? L.teams).forEach((teamId, i) => ctx.cup('cupGeoPlace', { gameId: L.gameId, idx: L.idx, teamId, place: i + 1 }));
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
