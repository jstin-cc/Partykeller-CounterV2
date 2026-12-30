import fs from 'node:fs';
import path from 'node:path';
import { partyDayString } from './db.js';

// Automatische Sicherung (D-121, D-145), je Party-Tag zwei Dateien:
//   <bereich>-auto-<tag>.json          erstes Getränk des Tages: Stand des
//                                      letzten Abends, wird nie überschrieben
//   <bereich>-auto-<tag>-laufend.json  der laufende Abend: spätestens
//                                      RUNNING_MS nach einer Änderung
//                                      (Getränk, Cup) neu geschrieben
// Es bleiben die drei jüngsten Tage liegen. Gleiches Format wie „Backup
// herunterladen“ (D-034), einspielen also ganz normal im Admin. Mit
// `copyDir` (BACKUP_COPY_DIR, z. B. ein USB-Stick) landet jede Datei auch dort.
const KEEP_DAYS = 3;
const RUNNING_MS = 15 * 60_000;
const RUNNING = '-laufend';

export function createAutoBackup(area, dir, { copyDir = '', runningMs = RUNNING_MS } = {}) {
  const prefix = `${area.id}-auto-`;
  const dayOf = (file) => file.slice(prefix.length, prefix.length + 10);
  const files = (d = dir) => {
    try {
      return fs.readdirSync(d).filter((f) => f.startsWith(prefix) && f.endsWith('.json')).sort();
    } catch {
      return [];
    }
  };
  // Tag der jüngsten vorhandenen Sicherung: nach einem Neustart nicht noch einmal
  let lastDay = files().filter((f) => !f.includes(RUNNING)).map(dayOf).at(-1) ?? null;
  let timer = null;

  async function writeTo(target, name, json) {
    const file = path.join(target, name);
    await fs.promises.mkdir(target, { recursive: true });
    // Erst vollständig schreiben, dann umbenennen: nie eine halbe Datei
    await fs.promises.writeFile(`${file}.tmp`, json);
    await fs.promises.rename(`${file}.tmp`, file);
    const keep = new Set([...new Set(files(target).map(dayOf))].sort().slice(-KEEP_DAYS));
    for (const old of files(target)) {
      if (!keep.has(dayOf(old))) await fs.promises.rm(path.join(target, old), { force: true });
    }
  }

  async function write(name) {
    const json = JSON.stringify(area.exportBackup());
    await writeTo(dir, name, json);
    if (!copyDir) return;
    // Stick abgezogen: kein Grund, die Sicherung selbst als Fehler zu werten
    await writeTo(copyDir, name, json)
      .catch((err) => console.warn(`[${area.id}] Kopie der Sicherung fehlgeschlagen: ${err.message}`));
  }

  const warn = (err) => console.warn(`[${area.id}] Automatische Sicherung fehlgeschlagen: ${err.message}`);

  // Jüngste Sicherung für den Server-Status im Admin (D-123)
  function latest() {
    let best = null;
    for (const file of files()) {
      try {
        const at = fs.statSync(path.join(dir, file)).mtimeMs;
        if (!best || at > best.at) best = { file, at };
      } catch { /* gerade aufgeräumt */ }
    }
    return best;
  }

  // Nach jeder Änderung, die gesichert gehört
  function changed() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      write(`${prefix}${partyDayString()}${RUNNING}.json`).catch(warn);
    }, runningMs);
    timer.unref?.();
  }

  // Nach jedem gezählten Getränk; das erste des Tages sichert sofort
  function afterDrink() {
    changed();
    const day = partyDayString();
    if (day === lastDay) return;
    const previous = lastDay;
    lastDay = day;
    // Nach der Antwort an das Handy, damit der Tipp nicht auf die Platte wartet
    setImmediate(() => {
      write(`${prefix}${day}.json`).catch((err) => {
        lastDay = previous;   // beim nächsten Getränk neu versuchen
        warn(err);
      });
    });
  }

  // Sofort und vor einem großen Eingriff (Cup löschen D-159, einspielen D-161):
  // <bereich>-<anlass>-<zeit>.json, die drei jüngsten je Anlass bleiben. Wirft,
  // wenn das Schreiben scheitert, dann bleibt der Eingriff aus.
  function now(reason, data = area.exportBackup()) {
    const start = `${area.id}-${reason}-`;
    const name = `${start}${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${name}.tmp`), JSON.stringify(data));
    fs.renameSync(path.join(dir, `${name}.tmp`), path.join(dir, name));
    const all = fs.readdirSync(dir).filter((f) => f.startsWith(start) && f.endsWith('.json')).sort();
    for (const old of all.slice(0, -KEEP_DAYS)) fs.rmSync(path.join(dir, old), { force: true });
    return name;
  }

  return { afterDrink, changed, latest, now };
}
