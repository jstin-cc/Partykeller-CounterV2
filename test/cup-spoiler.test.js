import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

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
  return async (route, method = 'GET', body = undefined) => {
    const res = await fetch(base + route, { method, headers: { ...json, Authorization: `Bearer ${login.token}` }, body: body && JSON.stringify(body) });
    assert.ok(res.ok, `${method} ${route}: ${res.status}`);
    return res.json();
  };
}

test('Spoilerschutz: Lösungen nur auf ausdrückliche Bitte (D-165)', { timeout: 20_000 }, async (t) => {
  const call = await startServer(t);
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
