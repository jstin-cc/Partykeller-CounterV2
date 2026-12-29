// Weltkarte des Geo Guessers (D-152): Miller-Projektion in Design-Pixeln der
// TV-Bühne. public/assets/world.svg ist mit genau dieser Rechnung gezeichnet
// (tools/gen-world.mjs), deshalb sitzt die Nadel ohne Nachmessen richtig.

const CUT = -169;            // linker Rand: Beringstraße, damit Russland ganz bleibt
export const LAT_MIN = -58;  // Antarktis fehlt, dafür wird der Rest größer
export const LAT_MAX = 84;

const R = 1920 / (2 * Math.PI);
const miller = (lat) => 1.25 * Math.asinh(Math.tan(0.8 * lat * Math.PI / 180));

export const WORLD_W = 1920;
export const WORLD_H = Math.round(R * (miller(LAT_MAX) - miller(LAT_MIN)));

// Punkt auf der Karte -> Breite und Länge in Grad (Seite „Spiele einrichten“)
export function unproject(x, y) {
  const m = miller(LAT_MAX) - y / R;
  const lon = (((x / WORLD_W * 360 + CUT + 180) % 360) + 360) % 360 - 180;
  return { lat: Math.atan(Math.sinh(m / 1.25)) / 0.8 * 180 / Math.PI, lon };
}

// Breite und Länge in Grad -> Punkt auf der Karte
export function project(lat, lon) {
  return { x: ((((lon - CUT) % 360) + 360) % 360) / 360 * WORLD_W, y: R * (miller(LAT_MAX) - miller(lat)) };
}

// Stecknadel als SVG-Inhalt, die Spitze liegt auf 0/0, der Kopf darüber (bis
// y = -120). Der helle Punkt an der Spitze macht den Ort von Weitem sichtbar. Farben in css/cup.css (.pin-*).
export const PIN = `
  <path class="pin-needle" d="M-1.2 0L-4 -72H4L1.2 0Z"/><circle class="pin-tip" r="3.5"/>
  <circle class="pin-head" cy="-92" r="26"/><circle class="pin-shine" cx="-9" cy="-101" r="6"/>`;
