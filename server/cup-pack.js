import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BACKUP_FORMAT, BACKUP_VERSION, parseBackup } from './backup.js';
import {
  ConfigError, cleanGeo, cleanQuiz, geoDir, loadGeo, loadQuiz, quizFile, saveGeo, saveQuiz,
} from './cup-config.js';

// Vorbereitung mitnehmen (D-161): eine Datei mit allem, was man für den Cup
// eintippt — Fragen, Orte samt Bildern, Spielplan, Punkte, Teams und die
// zugeteilten Leute. Keine Wertungen und keine Getränke, deshalb lässt sie
// sich auf einem PC mit echtem Bestand einspielen.
export const PACK_FORMAT = 'partykeller-cup-vorbereitung';
const PACK_VERSION = 1;
const MAX_IMAGES_BYTES = 200 * 1024 * 1024;   // zusammen; als Text in der Datei ein Drittel mehr
export const PACK_BODY_LIMIT = '300mb';

const sniff = (b) => (b.length < 100 ? null
  : b.readUIntBE(0, 3) === 0xffd8ff ? 'jpg'
    : b.toString('latin1', 1, 4) === 'PNG' ? 'png'
      : b.toString('latin1', 0, 4) === 'GIF8' ? 'gif'
        : b.toString('latin1', 8, 12) === 'WEBP' ? 'webp'
          : b.toString('latin1', 4, 8) === 'ftyp' ? 'avif' : null);

// Mit `check` wird die fertige Datei wie beim Einspielen geprüft: Ein Fehler
// soll beim Mitnehmen auffallen, nicht erst am anderen PC.
export function buildPack(area, { check = true } = {}) {
  const { dataDir } = area.cup;
  const quiz = loadQuiz(dataDir);
  const geo = loadGeo(dataDir);
  if (check && quiz.broken) throw new ConfigError('cup-quiz.json lässt sich nicht lesen');
  if (check && geo.broken) throw new ConfigError('orte.json lässt sich nicht lesen');
  const images = {};
  let bytes = 0;
  for (const img of new Set(geo.places.map((p) => p.img))) {
    if (!img || path.basename(img) !== img) continue;
    let buf;
    try { buf = fs.readFileSync(path.join(geoDir(dataDir), img)); } catch { continue; }   // Bild fehlt, der Ort kommt trotzdem mit
    bytes += buf.length;
    if (bytes > MAX_IMAGES_BYTES) throw new ConfigError('Die Bilder sind zusammen zu groß (höchstens 200 MB)');
    images[img] = buf.toString('base64');
  }
  const pack = {
    format: PACK_FORMAT, version: PACK_VERSION, createdAt: new Date().toISOString(), area: area.id,
    ...area.cup.exportSetup(), quiz: { sets: quiz.sets }, geo: { places: geo.places }, images,
  };
  if (check) parsePack(pack, area);
  return pack;
}

// Prüft alles, bevor irgendetwas geschrieben wird
export function parsePack(data, area) {
  if (data?.format === BACKUP_FORMAT) throw new ConfigError('Das ist eine Sicherung. Sie gehört im Admin unter „Backup einspielen“');
  if (data?.format !== PACK_FORMAT) throw new ConfigError('Das ist keine Datei aus „Mitnehmen“');
  if (data.version !== PACK_VERSION) throw new ConfigError('Diese Datei stammt aus einer anderen Version der App');
  // Fragen und Orte allein gelten für beide Bereiche
  const setup = data.cup?.teams?.length || data.cup?.games?.length;
  if (setup && data.area !== area.id) throw new ConfigError('Diese Datei stammt aus dem anderen Bereich, bitte dort hochladen');
  const { points } = data;
  if (!Array.isArray(points) || points.length < 1 || points.length > 6 || !points.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
    throw new ConfigError('Datei beschädigt: Punkte');
  }
  // Konten, Teams und Spielplan prüft dieselbe Stelle wie bei der Sicherung
  let parsed;
  try {
    if (!Array.isArray(data.players)) throw new Error('Datei beschädigt: Leute');
    parsed = parseBackup({
      format: BACKUP_FORMAT, version: BACKUP_VERSION, drinkLog: [], settings: [], facts: [], cup: data.cup,
      players: data.players.map((p) => ({ ...p, beers: 0, shots: 0, mixes: 0, hidden: 0, created_at: '-' })),
    });
    if (!parsed.cup) throw new Error('Datei beschädigt: Cup');
  } catch (err) {
    throw new ConfigError(err.message.replace('Sicherung beschädigt', 'Datei beschädigt'));
  }

  // Bilder bekommen einen Namen aus ihrem Inhalt: Nichts Vorhandenes wird
  // überschrieben, zweimal einspielen legt nichts doppelt ab
  const files = new Map();
  const names = new Map();
  for (const [img, b64] of Object.entries(data.images && typeof data.images === 'object' ? data.images : {})) {
    const buf = Buffer.from(typeof b64 === 'string' ? b64 : '', 'base64');
    const ext = sniff(buf);
    if (!ext || buf.length > MAX_IMAGES_BYTES) throw new ConfigError(`Bild unbrauchbar: ${img.slice(0, 60)}`);
    const name = `ort-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16)}.${ext}`;
    names.set(img, name);
    files.set(name, buf);
  }
  return {
    points,
    players: parsed.players,
    cup: parsed.cup,
    sets: cleanQuiz(data.quiz?.sets),
    addSets: data.quiz.add === true,
    places: cleanGeo(data.geo?.places).map((p) => ({ ...p, img: names.get(p.img) ?? '' })),
    files,
  };
}

// Fragen und Orte; was in der Datei leer ist, lässt das Vorhandene stehen.
// Mit `addSets` kommen Fragensätze dazu, nur gleiche ids werden ersetzt (D-162).
function writeContent(dataDir, { sets, addSets, places }) {
  let before = null;
  try { before = fs.readFileSync(quizFile(dataDir)); } catch { /* gibt es noch nicht */ }
  if (sets.length) {
    const now = loadQuiz(dataDir);
    const kept = addSets ? now.sets.filter((s) => !sets.some((x) => x.id === s.id)) : [];
    saveQuiz(dataDir, { rev: now.rev, sets: [...kept, ...sets] });
  }
  try {
    if (places.length) saveGeo(dataDir, { rev: loadGeo(dataDir).rev, places });
  } catch (err) {
    if (before) fs.writeFileSync(quizFile(dataDir), before);
    else fs.rmSync(quizFile(dataDir), { force: true });
    throw err;
  }
}

// `shared`: Bereiche, die sich Fragen und Orte teilen (samt `area`). Vorher
// entstehen zwei Sicherungen: der Bereich fürs Admin und die bisherige
// Vorbereitung zum Hochladen an derselben Stelle.
export function applyPack(area, shared, data) {
  const { dataDir } = area.cup;
  const pack = parsePack(data, area);
  area.backups?.now('vor-cup-import');
  area.backups?.now('mitnehmen-vor-import', buildPack(area, { check: false }));
  fs.mkdirSync(geoDir(dataDir), { recursive: true });
  for (const [name, buf] of pack.files) fs.writeFileSync(path.join(geoDir(dataDir), name), buf);
  shared.reduce((write, a) => () => a.cup.changeContent(write),
    () => area.cup.importSetup(pack, () => writeContent(dataDir, pack)))();
}
