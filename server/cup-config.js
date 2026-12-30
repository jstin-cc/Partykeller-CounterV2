import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { IMG } from './cup-geo.js';

// Seite „Spiele einrichten“ (D-153): bearbeitet dieselben Dateien, die man
// auch von Hand anlegen kann — data/cup-quiz.json und data/cup-geo/. Halbe
// Einträge (Frage ohne Lösung, Bild ohne Lage) werden gespeichert, gespielt
// wird nur, was cup-quiz.js und cup-geo.js für vollständig halten.

const MAX_SETS = 20;
const MAX_QUESTIONS = 200;
const MAX_PLACES = 100;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const UPLOAD = /^ort-[0-9a-f]{16}\.(jpg|png|webp|avif|gif)$/;   // nur selbst Hochgeladenes wird je gelöscht

export const quizFile = (dataDir) => path.join(dataDir, 'cup-quiz.json');
export const geoDir = (dataDir) => path.join(dataDir, 'cup-geo');
const geoFile = (dataDir) => path.join(geoDir(dataDir), 'orte.json');

export class ConfigError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

// { data, rev, broken }; rev erkennt, ob ein anderes Gerät dazwischen
// gespeichert hat
function readJson(file, key) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return { list: [], rev: 'neu', broken: false }; }
  const rev = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16);
  try {
    const list = JSON.parse(raw.replace(/^\uFEFF/, ''))?.[key];
    if (Array.isArray(list)) return { list, rev, broken: false };
  } catch { /* gilt als kaputt */ }
  return { list: [], rev, broken: true };
}

// Erst daneben schreiben, dann umbenennen: Ein Absturz lässt nie eine halbe
// Datei zurück. Eine unlesbare Datei bleibt als Kopie liegen.
function writeJson(file, key, rev, list) {
  const cur = readJson(file, key);
  if (cur.rev !== rev) throw new ConfigError('Inzwischen auf einem anderen Gerät geändert', 409);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (cur.broken) fs.copyFileSync(file, file.replace(/\.json$/, `-kaputt-${Date.now()}.json`));
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify({ [key]: list }, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
  return cur.list;
}

const str = (v) => (typeof v === 'string' ? v : '');
const text = (v, max, what) => {
  if (typeof v !== 'string' || v.length > max) throw new ConfigError(`${what}: höchstens ${max} Zeichen`);
  return v.trim();
};
function rows(list, max, what) {
  if (!Array.isArray(list) || !list.every((x) => x && typeof x === 'object')) throw new ConfigError('Ungültige Daten');
  if (list.length > max) throw new ConfigError(`Höchstens ${max} ${what}`);
  return list;
}

// --- Quiz -----------------------------------------------------------------
// Jeder Satz trägt eine feste id, auf die der Spielplan zeigt. Von Hand
// angelegte Sätze haben keine, für sie gilt die Stelle in der Datei (f0, f1 …)
// — dieselbe Regel wie in quizSets().
export function setIds(list) {
  const used = new Set(['probe']);
  const own = list.map((s) => {
    const id = str(s?.id);
    if (!/^[a-z0-9]{1,20}$/.test(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
  return own.map((id, i) => {
    if (id) return id;
    let n = i;
    while (used.has(`f${n}`)) n++;
    used.add(`f${n}`);
    return `f${n}`;
  });
}

export function loadQuiz(dataDir) {
  const { list, rev, broken } = readJson(quizFile(dataDir), 'sets');
  const ids = setIds(list);
  return {
    rev, broken,
    sets: list.map((s, i) => ({
      id: ids[i],
      name: str(s?.name) || `Satz ${i + 1}`,
      questions: (Array.isArray(s?.questions) ? s.questions : []).map((x) => ({
        q: str(x?.q), a: [0, 1, 2, 3].map((k) => str(x?.a?.[k])), ok: [0, 1, 2, 3].includes(x?.ok) ? x.ok : null,
      })),
    })),
  };
}

export function cleanQuiz(sets) {
  const clean = rows(sets, MAX_SETS, 'Fragensätze').map((s) => ({
    id: s.id,
    name: text(s.name, 30, 'Name'),
    questions: rows(s.questions, MAX_QUESTIONS, 'Fragen je Satz').map((x) => {
      if (!Array.isArray(x.a) || x.a.length !== 4) throw new ConfigError('Jede Frage hat vier Antworten');
      if (x.ok !== null && ![0, 1, 2, 3].includes(x.ok)) throw new ConfigError('Ungültige Lösung');
      return { q: text(x.q, 200, 'Frage'), a: x.a.map((v) => text(v, 60, 'Antwort')), ok: x.ok };
    }),
  }));
  setIds(clean).forEach((id, i) => { clean[i].id = id; });
  return clean;
}
export function saveQuiz(dataDir, { rev, sets }) {
  writeJson(quizFile(dataDir), 'sets', rev, cleanQuiz(sets));
}

// --- Geo Guesser ------------------------------------------------------------
export function loadGeo(dataDir) {
  const { list, rev, broken } = readJson(geoFile(dataDir), 'places');
  return {
    rev, broken,
    places: list.map((p) => ({ img: str(p?.img), name: str(p?.name), country: str(p?.country), pos: str(p?.pos) })),
  };
}

export function cleanGeo(places) {
  return rows(places, MAX_PLACES, 'Orte').map((p) => {
    if (typeof p.img !== 'string' || p.img.length > 200 || (p.img && !IMG.test(p.img))) throw new ConfigError('Ungültiges Bild');
    return { img: p.img, name: text(p.name, 40, 'Name'), country: text(p.country, 30, 'Land'), pos: text(p.pos, 60, 'Lage') };
  });
}
export function saveGeo(dataDir, { rev, places }) {
  const clean = cleanGeo(places);
  const old = writeJson(geoFile(dataDir), 'places', rev, clean);
  const kept = new Set(clean.map((p) => p.img));
  for (const p of old) {
    if (UPLOAD.test(str(p?.img)) && !kept.has(p.img)) fs.rmSync(path.join(geoDir(dataDir), p.img), { force: true });
  }
}

// Das Handy oder der Laptop verkleinert vorher und schickt immer JPEG
export function saveImage(dataDir, body) {
  if (!Buffer.isBuffer(body) || body.length < 100 || body.readUIntBE(0, 3) !== 0xffd8ff) throw new ConfigError('Das ist kein JPEG-Bild');
  const img = `ort-${crypto.randomBytes(8).toString('hex')}.jpg`;
  fs.mkdirSync(geoDir(dataDir), { recursive: true });
  fs.writeFileSync(path.join(geoDir(dataDir), img), body);
  return img;
}

export const imageFile = (dataDir, img) => (IMG.test(img) ? { root: geoDir(dataDir), file: img } : null);
