import { WORLD_W, WORLD_H, LAT_MIN, LAT_MAX, pin, project, unproject } from './cup-world.js';
import { esc } from './cup-ui.js';

// Ort auf der Weltkarte antippen (Seite „Spiele einrichten“, D-153): dieselbe
// Karte wie auf dem TV, hier mit Ziehen und Zoomen. Ziehen verschiebt, ein
// Tipp setzt den Ort, zwei Finger, Mausrad und Knöpfe zoomen.

const MAX_ZOOM = 30;

// "-13.1631, -72.545" -> { lat, lon }, sonst null (wie server/cup-geo.js)
export function parsePos(text) {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text ?? '');
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  return lat >= LAT_MIN && lat <= LAT_MAX && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
const fmtPos = ({ lat, lon }) => `${lat.toFixed(4)}, ${lon.toFixed(4)}`;

// Öffnet die Karte im Vollbild; onPick bekommt die Lage als Text
export function pickPlace({ title, pos, onPick }) {
  const root = document.createElement('div');
  root.className = 'mp';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', title);
  root.innerHTML = `
    <div class="mp-head"><b>${esc(title)}</b><span class="num mp-pos"></span></div>
    <div class="mp-box">
      <svg class="mp-map" preserveAspectRatio="none"><use class="land" href="assets/world.svg#land"/><use class="borders" href="assets/world.svg#borders"/></svg>
      <svg class="map-pin" viewBox="-30 -120 60 120" aria-hidden="true">${pin()}</svg>
      <div class="mp-zoom">
        <button type="button" class="btn btn--icon btn--quiet" data-z="2" aria-label="Näher">+</button>
        <button type="button" class="btn btn--icon btn--quiet" data-z="0.5" aria-label="Weiter weg">−</button>
      </div>
    </div>
    <div class="mp-foot">
      <button type="button" class="btn btn--lg btn--ghost" data-close>Abbrechen</button>
      <button type="button" class="btn btn--lg" data-ok>Übernehmen</button>
    </div>`;
  document.body.append(root);
  document.documentElement.style.overflow = 'hidden';
  const $ = (s) => root.querySelector(s);
  const box = $('.mp-box'), svg = $('.mp-map'), mark = $('.map-pin');
  const before = document.activeElement;

  let picked = parsePos(pos);
  let view = null;          // Ausschnitt in Karten-Pixeln: { x, y, w, h }

  function setView(x, y, w) {
    const { clientWidth: cw, clientHeight: ch } = box;
    const max = Math.min(WORLD_W, WORLD_H * cw / ch);
    w = Math.min(max, Math.max(WORLD_W / MAX_ZOOM, w));
    const h = w * ch / cw;
    view = { x: Math.min(WORLD_W - w, Math.max(0, x)), y: Math.min(WORLD_H - h, Math.max(0, y)), w, h };
    draw();
  }
  function draw() {
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    svg.style.setProperty('--sw', view.w / box.clientWidth);   // Grenzen bleiben gleich dünn
    mark.style.display = picked ? '' : 'none';
    $('[data-ok]').disabled = !picked;
    $('.mp-pos').textContent = picked ? fmtPos(picked) : 'Ort antippen';
    if (!picked) return;
    const p = project(picked.lat, picked.lon);
    mark.style.left = `${(p.x - view.x) / view.w * 100}%`;
    mark.style.top = `${(p.y - view.y) / view.h * 100}%`;
  }
  // Bildschirmpunkt -> Karten-Pixel
  function at(cx, cy) {
    const r = box.getBoundingClientRect();
    return { x: view.x + (cx - r.left) / r.width * view.w, y: view.y + (cy - r.top) / r.height * view.h };
  }
  // Zoomen, der Punkt unter (cx, cy) bleibt stehen
  function zoom(factor, cx, cy) {
    const p = at(cx, cy), old = view.w;
    const r = box.getBoundingClientRect();
    const w = Math.min(Math.min(WORLD_W, WORLD_H * r.width / r.height), Math.max(WORLD_W / MAX_ZOOM, old / factor));
    setView(p.x - (p.x - view.x) * w / old, p.y - (p.y - view.y) * w / old, w);
  }

  const fingers = new Map();
  let moved = false;
  let start = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    if (!fingers.size) { moved = false; start = { x: e.clientX, y: e.clientY }; } else moved = true;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  box.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const now = { x: e.clientX, y: e.clientY };
    if (fingers.size === 1) {
      if (!moved && Math.hypot(now.x - start.x, now.y - start.y) < 8) return;
      if (!moved) { moved = true; f.x = start.x; f.y = start.y; }
      const k = view.w / box.clientWidth;
      setView(view.x - (now.x - f.x) * k, view.y - (now.y - f.y) * k, view.w);
    } else {
      const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
      const mid = (a) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 });
      const dist = (a) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
      const m0 = mid(f), m1 = mid(now), k = view.w / box.clientWidth;
      setView(view.x - (m1.x - m0.x) * k, view.y - (m1.y - m0.y) * k, view.w);
      zoom(dist(now) / dist(f), m1.x, m1.y);
    }
    fingers.set(e.pointerId, now);
  });
  const up = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size || moved || e.type === 'pointercancel') return;
    const p = at(e.clientX, e.clientY);
    picked = unproject(p.x, p.y);
    draw();
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY); }, { passive: false });
  $('.mp-zoom').addEventListener('click', (e) => {
    const b = e.target.closest('[data-z]');
    if (!b) return;
    const r = box.getBoundingClientRect();
    // Auf den gesetzten Punkt zu, solange er im Bild ist
    const p = picked && project(picked.lat, picked.lon);
    const fx = p ? (p.x - view.x) / view.w : -1, fy = p ? (p.y - view.y) / view.h : -1;
    const inside = fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1;
    zoom(Number(b.dataset.z), r.left + r.width * (inside ? fx : 0.5), r.top + r.height * (inside ? fy : 0.5));
  });

  const onResize = () => setView(view.x, view.y, view.w);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    removeEventListener('resize', onResize);
    removeEventListener('keydown', onKey);
    document.documentElement.style.overflow = '';
    root.remove();
    before?.focus?.();
  }
  addEventListener('resize', onResize);
  addEventListener('keydown', onKey);
  $('[data-close]').addEventListener('click', close);
  $('[data-ok]').addEventListener('click', () => { onPick(fmtPos(picked)); close(); });

  // Start: gesetzter Punkt etwas herangezoomt, sonst Europa in der Mitte
  const c = picked ? project(picked.lat, picked.lon) : project(35, 11);
  const w = picked ? WORLD_W / 5 : WORLD_W;
  setView(0, 0, w);
  setView(c.x - view.w / 2, c.y - view.h / 2, w);
  $('[data-close]').focus({ preventScroll: true });
}
