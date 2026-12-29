import { AREA } from './area.js';
import { esc, fitText } from './cup-ui.js';
import { WORLD_W, WORLD_H, project } from './cup-world.js';

// Geo Guesser auf dem TV (D-152): erst das Bild, dann die Weltkarte, auf die
// die Gäste echte Sticker kleben, dann die Auflösung. Die Karte darf sich
// zwischen Kleben und Auflösung keinen Pixel bewegen: Sie wird einmal gebaut,
// nur ein- und ausgeblendet und nie verschoben oder skaliert.

export function mountGeo(stage, root, title) {
  root.innerHTML = `
    <img class="cv-geo-img" alt="">
    <svg class="cv-geo-map" viewBox="0 0 ${WORLD_W} ${WORLD_H}" aria-hidden="true">
      <use class="land" href="assets/world.svg#land"/>
      <use class="borders" href="assets/world.svg#borders"/>
      <g class="pin"></g>
    </svg>`;
  const img = root.querySelector('.cv-geo-img');
  const pin = root.querySelector('.pin');
  let shown = '';
  img.addEventListener('load', () => img.classList.add('ready'));

  // Fadenkreuz über die ganze Karte und weite Ringe: Der Punkt selbst liegt
  // womöglich unter einem Sticker
  function drawPin(L) {
    const { x, y } = project(L.lat, L.lon);
    pin.innerHTML = `
      <g style="transform-origin: ${x}px ${y}px">
        <path class="lx" d="M0 ${y}H${WORLD_W}"/><path class="ly" d="M${x} 0V${WORLD_H}"/>
        <circle class="ring" cx="${x}" cy="${y}" r="110"/><circle class="ring r2" cx="${x}" cy="${y}" r="110"/>
        <circle class="dot" cx="${x}" cy="${y}" r="13"/>
      </g>`;
  }

  // L: laufender Stand (Phase photo, map oder solution), null blendet alles aus
  function update(L) {
    const key = JSON.stringify(L && [L.gameId, L.step, L.count, L.v, L.lat, L.lon, L.name, L.country]);
    if (key === shown) return;
    shown = key;
    root.hidden = !L;
    stage.classList.toggle('geo', !!L);
    if (!L) {
      img.removeAttribute('src');
      img.classList.remove('ready');
      pin.innerHTML = title.innerHTML = '';
      return;
    }
    root.dataset.phase = L.phase;
    const src = `${AREA.base}/api/cup-geo/${L.idx}?v=${L.v}`;
    if (img.getAttribute('src') !== src) {
      img.classList.remove('ready');
      img.src = src;
    }
    const solved = L.phase === 'solution';
    if (solved) drawPin(L); else pin.innerHTML = '';
    title.innerHTML = `<span class="eyebrow">Ort ${L.idx + 1} von ${L.count}</span>
      <b data-fit class="${solved ? 'solved' : ''}">${solved ? `${esc(L.name)} <span class="t-serif t-accent">${esc(L.country)}</span>` : 'Wo ist das?'}</b>`;
    fitText(title);
  }
  return { update };
}
