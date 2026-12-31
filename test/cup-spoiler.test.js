import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { hideGames } from '../server/cup-spoiler.js';
import { testArea, startCup } from './helpers.js';

// Spoilerschutz (D-165), am echten Server geprüft: Ohne ausdrückliche Bitte
// enthält keine Antwort für „Spiele einrichten“ einen Spielinhalt. Schlägt der
// Test nach einem neuen Feld an, gehört das Feld nicht in die Antwort.
const SECRET = /GEHEIM|654321|12\.34/;
const HIDDEN = {
  '': ['hidden', 'quiz', 'geo', 'plan'],
  quiz: ['broken', 'sets'],
  geo: ['broken', 'count', 'open'],
};

async function startServer(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-test-'));
  const probe = net.createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port), ADMIN_PASSWORD: 'test', YOUNGSTARS_ADMIN_PASSWORD: '', RESET_PASSWORD: '', TOKEN_SECRET: 'nur-fuer-den-test-1234', BACKUP_COPY_DIR: '',
      DB_PATH: path.join(dir, 'partykeller.db'), YOUNGSTARS_DB_PATH: path.join(dir, 'youngstars.db') },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(async () => { child.kill(); await once(child, 'exit'); fs.rmSync(dir, { recursive: true, force: true }); });
  await once(child.stdout, 'data');
  const base = `http://127.0.0.1:${port}/partykeller/api`;
  const json = { 'Content-Type': 'application/json' };
  const login = await (await fetch(`${base}/admin/login`, { method: 'POST', headers: json, body: '{"password":"test"}' })).json();
  const call = async (route, method = 'GET', body = undefined) => {
    const res = await fetch(base + route, { method, headers: { ...json, Authorization: `Bearer ${login.token}` }, body: body && JSON.stringify(body) });
    assert.ok(res.ok, `${method} ${route}: ${res.status}`);
    return res.json();
  };
  // Cup-Stand, wie ihn ein Gerät dieser Art beim Verbinden bekommt
  const see = async (kind, msg) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/partykeller/ws${kind ? `?kind=${kind}` : ''}`);
    const got = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'cup') got.push(m); };
    const next = async (n) => { while (got.length < n) await new Promise((r) => setTimeout(r, 10)); };
    await next(1);
    if (msg) { ws.send(JSON.stringify({ ...msg, token: login.token })); await next(2); }
    ws.close();
    return got.at(-1);
  };
  return { call, see };
}

test('Spoilerschutz: Lösungen nur auf ausdrückliche Bitte (D-165)', { timeout: 20_000 }, async (t) => {
  const { call } = await startServer(t);
  const start = await call('/cup-config?loesungen=1');
  const guess = start.plan.find((g) => g.kind === 'guess');
  const secretName = guess.name;
  const answers = [
    await call('/cup-config/answer', 'PUT', { id: guess.id, value: 654321 }),
    await call('/cup-config/quiz', 'PUT', { rev: start.quiz.rev, sets: [{ id: 'geheim', name: 'GEHEIM Satz', questions: [
      { q: 'GEHEIM Frage', a: ['GEHEIM 1', 'GEHEIM 2', 'GEHEIM 3', 'GEHEIM 4'], ok: 1 }, { q: 'GEHEIM halb', a: ['', '', '', ''], ok: null }] }] }),
    await call('/cup-config/geo', 'PUT', { rev: start.geo.rev, places: [{ img: '', name: 'GEHEIM Ort', country: 'GEHEIM Land', pos: '12.34, 5' }] }),
    await call('/cup-config/order', 'PUT', { ids: start.plan.filter((g) => !g.bonus).map((g) => g.id) }),
    await call('/cup-config'),
  ];
  const pack = await call('/cup-pack');
  answers.push(await call('/cup-pack', 'POST', pack));
  for (const a of answers) {
    assert.doesNotMatch(JSON.stringify(a), SECRET);
    assert.ok(!JSON.stringify(a).includes(secretName), 'Spielname sichtbar');
  }

  const hidden = answers.at(-1);
  for (const [key, keys] of Object.entries(HIDDEN)) assert.deepEqual(Object.keys(key ? hidden[key] : hidden), keys);
  assert.deepEqual(hidden.quiz.sets, [{ count: 2, open: 1, used: true }]);
  assert.deepEqual([hidden.geo.count, hidden.geo.open], [1, 1]);
  for (const g of hidden.plan) assert.deepEqual(Object.keys(g), g.kind === 'guess' ? ['kind', 'done', 'bonus', 'ready'] : ['kind', 'done', 'bonus']);
  assert.equal(hidden.plan.find((g) => g.kind === 'guess').ready, true);

  // Angezeigt ist alles da und unverändert
  const full = await call('/cup-config?loesungen=1');
  assert.equal(full.quiz.sets[0].questions[0].ok, 1);
  assert.equal(full.geo.places[0].name, 'GEHEIM Ort');
  assert.equal(full.plan.find((g) => g.kind === 'guess').answer, 654321);
});

test('Schalter im Admin: ohne Wahl an, verdeckt überall außer am Fernseher (D-166)', { timeout: 20_000 }, async (t) => {
  const { call, see } = await startServer(t);
  await see('admin', { type: 'cupSetOn', on: true });
  const names = (await see('tv')).games.map((g) => g.name);
  assert.ok(names.length > 5 && names.every(Boolean));
  for (const kind of ['admin', '', 'handy']) {
    const cup = await see(kind);
    assert.equal(cup.spoiler, true);
    for (const g of [...cup.games, ...cup.spare]) {
      assert.equal(g.hidden, true);
      for (const k of Object.keys(g)) assert.ok(['id', 'pos', 'kind', 'hidden', 'done', 'doneAt', 'results', 'ready', 'bonus', 'teams', 'tie'].includes(k), k);
    }
    assert.equal(cup.live, null);
  }

  // Aus: überall offen, auch „Spiele einrichten“ ohne Nachfrage
  const off = await see('admin', { type: 'cupSetSpoiler', on: false });
  assert.deepEqual(off.games.map((g) => g.name), names);
  const page = await call('/cup-config');
  assert.deepEqual([page.hidden, page.spoiler, Array.isArray(page.quiz.sets)], [undefined, false, true]);
  // Wieder an: sofort wieder zu
  assert.ok((await see('admin', { type: 'cupSetSpoiler', on: true })).games.every((g) => g.hidden));
  assert.equal((await call('/cup-config')).hidden, true);
});

test('Spoilerschutz: angesagte Spiele bleiben offen, der Rest bleibt zu (D-166)', (t) => {
  const ctx = testArea(t);
  const { games, rank } = startCup(ctx);
  const open = () => hideGames(ctx.snap()).games.filter((g) => !g.hidden).map((g) => g.id);
  assert.throws(() => ctx.cup('cupSetSpoiler', { on: false }, { role: 'player' }), /Admins/);
  assert.deepEqual(open(), []);

  ctx.cup('cupSetCurrent', { id: games[0].id });
  assert.deepEqual(open(), []);                    // gewählt ist noch nicht angesagt
  ctx.cup('cupSetView', { view: 'intro' });
  assert.deepEqual(open(), [games[0].id]);
  ctx.cup('cupSetView', { view: 'board' });
  assert.deepEqual(open(), [games[0].id]);         // Stand mitten im Spiel deckt nicht wieder zu
  rank(games[1], [0, 1, 2, 3]);
  assert.deepEqual(open().sort(), [games[0].id, games[1].id].sort());

  // Schalter aus und an: nur Gewertetes bleibt offen
  ctx.cup('cupSetView', { view: 'board' });
  ctx.cup('cupSetSpoiler', { on: false });
  ctx.cup('cupSetSpoiler', { on: true });
  assert.deepEqual(open(), [games[1].id]);
});
