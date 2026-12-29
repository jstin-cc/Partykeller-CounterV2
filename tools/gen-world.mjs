// Erzeugt die Weltkarte public/assets/world.svg für den Geo Guesser (D-152) aus
// Natural Earth (gemeinfrei), 1:50 Mio., als TopoJSON aus dem npm-Paket
// world-atlas. Einmalig erzeugt, das Paket ist keine Abhängigkeit der App:
//   npm pack world-atlas@2 && tar xzf world-atlas-2*.tgz
//   node tools/gen-world.mjs package/countries-50m.json public/assets/world.svg
import fs from 'node:fs';
import { project, WORLD_W, WORLD_H, LAT_MIN } from '../public/js/cup-world.js';

const [src, out] = process.argv.slice(2);
const topo = JSON.parse(fs.readFileSync(src, 'utf8'));
const TOLERANCE = 0.3;   // Vereinfachung in Design-Pixeln
const MIN_SIZE = 0.8;    // kleinere Inseln fallen weg

const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((arc) => {
  let x = 0, y = 0;
  return arc.map(([dx, dy]) => {
    x += dx; y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
});

// Punkte in Karten-Pixel; x läuft stetig weiter, statt am Rand zu springen
function toPx(points) {
  let prev = null;
  return points.map(([lon, lat]) => {
    const p = project(Math.max(lat, LAT_MIN - 4), lon);
    if (prev !== null) p.x += Math.round((prev - p.x) / WORLD_W) * WORLD_W;
    prev = p.x;
    return [p.x, p.y];
  });
}
// Douglas-Peucker
function simplify(pts) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = Math.hypot(dx, dy);
    let max = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const ex = pts[i][0] - ax, ey = pts[i][1] - ay;
      const d = len ? Math.abs(ex * dy - ey * dx) / len : Math.hypot(ex, ey);
      if (d > max) { max = d; at = i; }
    }
    if (max > TOLERANCE) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const n = (v) => String(Math.round(v * 10) / 10);
const line = (pts) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`;
// Was über einen Rand ragt, kommt auf der anderen Seite noch einmal
function emit(pts, end) {
  const xs = pts.map((p) => p[0]);
  const min = Math.min(...xs), max = Math.max(...xs);
  let d = '';
  for (const k of [-1, 0, 1]) {
    const shift = k * WORLD_W;
    if (max + shift > 0 && min + shift < WORLD_W) d += line(pts.map(([x, y]) => [x + shift, y])) + end;
  }
  return d;
}

const arc = (i) => (i < 0 ? [...arcs[~i]].reverse() : arcs[i]);
const ring = (ids) => ids.flatMap((id, k) => arc(id).slice(k ? 1 : 0));
const polygons = (g) => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []);

let land = '';
for (const g of topo.objects.land.geometries) {
  for (const poly of polygons(g)) for (const ids of poly) {
    const px = toPx(ring(ids));
    const ys = px.map((p) => p[1]), xs = px.map((p) => p[0]);
    if (Math.min(...ys) > WORLD_H) continue;   // Antarktis
    if (Math.max(...xs) - Math.min(...xs) < MIN_SIZE && Math.max(...ys) - Math.min(...ys) < MIN_SIZE) continue;
    const s = simplify(px);
    if (s.length > 3) land += emit(s, 'Z');
  }
}

// Grenzen: Bögen, die zwei Länder teilen
const users = new Map();
topo.objects.countries.geometries.forEach((g, c) => {
  for (const poly of polygons(g)) for (const ids of poly) for (const id of ids) {
    const key = id < 0 ? ~id : id;
    users.set(key, (users.get(key) ?? new Set()).add(c));
  }
});
let borders = '';
for (const [id, set] of users) if (set.size > 1) borders += emit(simplify(toPx(arcs[id])), '');

// Ohne Farben: Die erbt der TV über <use> aus cup.css
fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WORLD_W} ${WORLD_H}"><path id="land" d="${land}"/><path id="borders" d="${borders}"/></svg>\n`);
console.log(`${out}: ${WORLD_W} × ${WORLD_H}, ${Math.round(fs.statSync(out).size / 1024)} kB`);
