import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAT_MIN, LAT_MAX } from '../public/js/cup-world.js';

// Orte für den Geo Guesser (D-152): Bilder und Lösungen liegen geheim in
// data/cup-geo/ (gitignored) und werden wie die Quizfragen bei jedem Zugriff
// frisch gelesen; bearbeiten lassen sie sich auf der Seite „Spiele einrichten“
// (cup-config.js) oder von Hand. Im Repo liegen nur drei gezeichnete Probebilder; sie gelten,
// solange data/cup-geo/orte.json fehlt oder keinen Ort enthält.
//
// Format data/cup-geo/orte.json, `pos` wie aus Google Maps kopiert
// (Breite, Länge), Bilder im selben Ordner:
//   { "places": [
//       { "img": "1.jpg", "name": "Machu Picchu", "country": "Peru", "pos": "-13.1631, -72.5450" } ] }

const PROBE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'geo-probe');
const PROBE = [
  { img: '1.svg', name: 'Pyramiden von Gizeh', country: 'Ägypten', lat: 29.9792, lon: 31.1342 },
  { img: '2.svg', name: 'Eiffelturm', country: 'Frankreich', lat: 48.8584, lon: 2.2945 },
  { img: '3.svg', name: 'Opernhaus Sydney', country: 'Australien', lat: -33.8568, lon: 151.2153 },
];

// Nur Dateinamen, keine Pfade; HEIC vom iPhone zeigt kein TV-Browser an
export const IMG = /^[^/\\]+\.(jpe?g|png|webp|avif|gif)$/i;
const POS = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

function parsePlace(dir, p) {
  const pos = POS.exec(typeof p?.pos === 'string' ? p.pos : '');
  if (!pos || typeof p.img !== 'string' || !IMG.test(p.img)) return null;
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 40) return null;
  if (p.country !== undefined && (typeof p.country !== 'string' || p.country.length > 30)) return null;
  const [lat, lon] = [Number(pos[1]), Number(pos[2])];
  // Außerhalb der Karte (Antarktis) ließe sich nichts auflösen
  if (lat < LAT_MIN || lat > LAT_MAX || Math.abs(lon) > 180) return null;
  if (!fs.existsSync(path.join(dir, p.img))) return null;
  return { img: p.img, name: p.name.trim(), country: (p.country ?? '').trim(), lat, lon };
}

// { dir, places, probe, bad, broken }: unvollständige Orte fallen raus und
// zählen in `bad`; eine kaputte Datei weicht nicht still auf die Probe aus
export function geoPlaces(dataDir) {
  const dir = path.join(dataDir, 'cup-geo');
  const probe = { dir: PROBE_DIR, places: PROBE, probe: true, bad: 0, broken: false };
  let raw;
  try { raw = fs.readFileSync(path.join(dir, 'orte.json'), 'utf8'); } catch { return probe; }
  let all = null;
  // Der Windows-Editor speichert gern mit BOM
  try { all = JSON.parse(raw.replace(/^\uFEFF/, ''))?.places; } catch { /* gilt als kaputt */ }
  if (!Array.isArray(all)) return { dir, places: [], probe: false, bad: 0, broken: true };
  if (!all.length) return probe;
  const places = all.map((p) => parsePlace(dir, p)).filter(Boolean);
  return { dir, places, probe: false, bad: all.length - places.length, broken: false };
}
