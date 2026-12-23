// Trinktypen des Rückblicks (D-148): Name, Grund der Karte und Zeichnung.
// Flächige Bilder nur in Palettenfarben, 320 × 280, das Wichtige mittig
// (Karte und Bild schneiden seitlich an).
//
// Kürzel in den Zeichnungen: [o] = Fläche, [o:6] = Linie mit Stärke 6.
//   o Orange · t helles Orange · c Creme · n Navy · m Navy-Grau · d Grund · k Akzent-Tinte
// typeArt() setzt dafür CSS-Tokens ein, im gespeicherten Bild feste Farben.

const TOKENS = {
  o: 'var(--accent)', t: 'var(--accent-text)', c: 'var(--lando-white)', n: 'var(--mixc)',
  m: 'var(--mix-text)', d: 'var(--bg)', k: 'var(--accent-ink)',
};

// Strahlenkranz: n Keile um cx/cy
const rays = (cx, cy, n, col, r = 300) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const b = a + Math.PI / n;
    d += `M${cx} ${cy}L${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}L${(cx + r * Math.cos(b)).toFixed(1)} ${(cy + r * Math.sin(b)).toFixed(1)}Z`;
  }
  return `<g class="a-spin" style="transform-origin:${cx}px ${cy}px"><path [${col}] d="${d}"/></g>`;
};
const star = (x, y, s, col) => `<path class="a-twinkle" style="transform-origin:${x}px ${y}px" [${col}] d="M${x} ${y - s}q${s * 0.16} ${s * 0.84} ${s} ${s}q${-s * 0.84} ${s * 0.16} ${-s} ${s}q${-s * 0.16} ${-s * 0.84} ${-s} ${-s}q${s * 0.84} ${-s * 0.16} ${s} ${-s}z"/>`;
// Shotglas mit Oberkante Mitte x/y
const shot = (x, y, cls, liquid) => `<g class="${cls}">
  <path [c] d="M${x - 33} ${y}h66l-9 74h-48z"/>
  <path [${liquid}] d="M${x - 28} ${y + 16}h56l-5.6 46h-44.8z"/>
  <path [c:4] d="M${x - 17} ${y + 25}l3 26"/>
  <path [k:6] d="M${x - 33} ${y}h66l-9 74h-48z"/></g>`;

export const TYPES = {
  fruehstarter: {
    name: 'Frühstarter', ground: 'n',
    art: `<rect [n] width="320" height="280"/>
      ${rays(160, 214, 14, 'd')}
      <circle [o] cx="160" cy="214" r="126"/>
      <circle [t] cx="160" cy="214" r="104"/>
      <rect [d] x="-4" y="226" width="328" height="58"/>
      <path [o:5] d="M44 242h88M190 242h92M82 258h54M176 258h62"/>
      <g class="a-ring" style="transform-origin:160px 220px">
        <path [k:9] d="M122 206l-14 20M198 206l14 20M160 88v-14"/>
        <path [c] d="M96 116a29 29 0 0 1 45-33zM224 116a29 29 0 0 0-45-33z"/>
        <path [k:6] d="M96 116a29 29 0 0 1 45-33zM224 116a29 29 0 0 0-45-33z"/>
        <rect [k] x="147" y="64" width="26" height="12" rx="4"/>
        <circle [o] cx="160" cy="154" r="66"/>
        <circle [k:6] cx="160" cy="154" r="66"/>
        <circle [c] cx="160" cy="154" r="49"/>
        <circle [k:5] cx="160" cy="154" r="49"/>
        <path [k:5] d="M160 114v6M160 188v6M120 154h6M194 154h6"/>
        <path [k:8] d="M160 154v-28"/><path [o:8] d="M160 154l-20 20"/>
        <circle [k] cx="160" cy="154" r="7"/>
      </g>
      <path class="a-buzz" [c:7] d="M76 74l-16-14M62 100l-20-6M244 74l16-14M258 100l20-6"/>`,
  },
  nachteule: {
    name: 'Nachteule', ground: 'd',
    art: `<rect [d] width="320" height="280"/>
      <circle [n] cx="160" cy="132" r="122"/>
      <circle [c] cx="212" cy="92" r="58"/>
      <circle [m] cx="230" cy="74" r="9"/><circle [m] cx="238" cy="112" r="12"/><circle [m] cx="206" cy="54" r="6"/>
      ${star(72, 62, 14, 'c')}${star(104, 30, 8, 'o')}${star(46, 122, 8, 'c')}${star(284, 172, 11, 'o')}${star(290, 40, 8, 'c')}
      <g class="a-bob">
        <path [o] d="M92 92c10 10 24 14 38 14h36c14 0 28-4 38-14 4 18 2 30 0 40v50c0 36-24 58-56 58s-56-22-56-58v-50c-2-10-4-22 0-40z"/>
        <path [c] d="M148 156c24 0 38 16 38 38s-16 40-38 40-38-18-38-40 14-38 38-38z"/>
        <path [o:5] d="M126 186q7 9 14 0q8 9 16 0q7 9 14 0M130 206q9 9 18 0q9 9 18 0"/>
        <path [k:6] d="M92 92c10 10 24 14 38 14h36c14 0 28-4 38-14 4 18 2 30 0 40v50c0 36-24 58-56 58s-56-22-56-58v-50c-2-10-4-22 0-40z"/>
        <path [k:6] d="M92 164c18 10 20 36 6 52M204 164c-18 10-20 36-6 52"/>
        <circle [c] cx="124" cy="134" r="27"/><circle [c] cx="172" cy="134" r="27"/>
        <circle [k:6] cx="124" cy="134" r="27"/><circle [k:6] cx="172" cy="134" r="27"/>
        <g class="a-blink" style="transform-origin:148px 134px"><circle [k] cx="128" cy="134" r="14"/><circle [k] cx="168" cy="134" r="14"/>
        <circle [c] cx="133" cy="129" r="5"/><circle [c] cx="173" cy="129" r="5"/></g>
        <path [t] d="M138 148h20l-10 17z"/><path [k:5] d="M138 148h20l-10 17z"/>
      </g>
      <rect [m] x="-4" y="240" width="328" height="44"/><path [k:6] d="M-4 240h328"/>
      <path [c:7] d="M128 232v14M138 232v14M158 232v14M168 232v14"/>
      <g><path [t] d="M226 184h48v56h-48z"/><path [k:6] d="M274 196h10a10 10 0 0 1 10 10v10a10 10 0 0 1-10 10h-10M226 184h48v56h-48zM242 202v24M258 202v24"/>
      <path [c] d="M220 186a11 11 0 0 1 8-19 14 14 0 0 1 25-5 12 12 0 0 1 22 7 10 10 0 0 1 3 17z"/><path [k:6] d="M220 186a11 11 0 0 1 8-19 14 14 0 0 1 25-5 12 12 0 0 1 22 7 10 10 0 0 1 3 17z"/></g>`,
  },
  shotfraktion: {
    name: 'Shot-Fraktion', ground: 'c',
    art: `<rect [c] width="320" height="280"/>
      ${rays(160, 150, 16, 't')}
      <circle [o] cx="160" cy="148" r="104"/>
      <rect [n] x="-4" y="238" width="328" height="46"/><path [k:6] d="M-4 238h328"/>
      ${shot(122, 164, '', 'n')}${shot(198, 164, '', 'n')}
      <g class="a-drop">${shot(160, 84, '', 'o')}
        <path [t] d="M132 80c4-16 14-14 16-30 8 8 10 14 12 22 4-6 8-12 16-16 0 10 8 14 12 24z"/>
        <path [k:6] d="M132 80c4-16 14-14 16-30 8 8 10 14 12 22 4-6 8-12 16-16 0 10 8 14 12 24z"/></g>
      <g class="a-splash" style="transform-origin:160px 84px"><circle [k] cx="116" cy="50" r="8"/><circle [k] cx="204" cy="44" r="6"/><circle [k] cx="178" cy="36" r="8"/><circle [k] cx="138" cy="38" r="5"/></g>`,
  },
  barkeeper: {
    name: 'Barkeeper', ground: 'm',
    art: `<rect [m] width="320" height="280"/>
      <circle [n] cx="160" cy="140" r="118"/>
      <rect [c] x="-4" y="238" width="328" height="46"/><path [k:6] d="M-4 238h328"/>
      <path class="a-buzz" [c:7] d="M66 58l-16-12M56 84l-20-4M176 44l14-16M190 66l20-8"/>
      <g class="a-shake" style="transform-origin:120px 140px"><g transform="rotate(-14 120 140)">
        <path [c] d="M106 36h28v22h-28z"/><path [k:6] d="M106 36h28v22h-28z"/>
        <path [o] d="M94 58h52l14 44H80z"/><path [k:6] d="M94 58h52l14 44H80z"/>
        <path [c] d="M76 102h88l-14 118H90z"/>
        <path [m] d="M134 102h30l-14 118h-22z"/>
        <path [o] d="M80 134h80l-5 40H85z"/>
        <path [k:6] d="M76 102h88l-14 118H90zM80 134h80M85 174h70"/>
      </g></g>
      <path [c] d="M182 120h92l-46 56z"/><path [o] d="M196 137h64l-32 39z"/>
      <path [k:6] d="M182 120h92l-46 56zM228 176v58M202 238h52"/>
      <g class="a-bob"><path [k:5] d="M212 156l44-58"/><circle [t] cx="236" cy="124" r="11"/><circle [k:5] cx="236" cy="124" r="11"/></g>
      <circle [o] cx="277" cy="112" r="20"/><circle [c] cx="277" cy="112" r="12"/><path [o:4] d="M277 100v24M265 112h24"/><circle [k:5] cx="277" cy="112" r="20"/>`,
  },
  bierbaron: {
    name: 'Bierbaron', ground: 'o',
    art: `<rect [o] width="320" height="280"/>
      ${rays(160, 150, 16, 't')}
      <rect [n] x="-4" y="240" width="328" height="44"/><path [k:6] d="M-4 240h328"/>
      <g transform="translate(24 36) scale(0.85)">
      <path [c:18] d="M212 142h18a20 20 0 0 1 20 20v28a20 20 0 0 1-20 20h-18"/>
      <path [k:6] d="M212 133h18a29 29 0 0 1 29 29v28a29 29 0 0 1-29 29h-18M212 151h18a11 11 0 0 1 11 11v28a11 11 0 0 1-11 11h-18"/>
      <path [t] d="M104 116h110v112a12 12 0 0 1-12 12h-86a12 12 0 0 1-12-12z"/>
      <path [o] d="M190 116h24v112a12 12 0 0 1-12 12h-12z"/>
      <path [k:6] d="M104 116h110v112a12 12 0 0 1-12 12h-86a12 12 0 0 1-12-12z"/>
      <path [c] d="M100 142a18 18 0 0 1-4-34 22 22 0 0 1 32-22 28 28 0 0 1 50-4 22 22 0 0 1 38 18 20 20 0 0 1 2 42c-8 0-10-8-18-8s-8 22-18 22-8-20-18-20-10 12-20 12-10-10-20-10-12 4-24 4z"/>
      <path [k:6] d="M100 142a18 18 0 0 1-4-34 22 22 0 0 1 32-22 28 28 0 0 1 50-4 22 22 0 0 1 38 18 20 20 0 0 1 2 42c-8 0-10-8-18-8s-8 22-18 22-8-20-18-20-10 12-20 12-10-10-20-10-12 4-24 4z"/>
      <g class="a-bob"><path [k] d="M118 82l-10-50 26 20 22-34 22 34 26-20-10 50z"/><circle [c] cx="156" cy="16" r="7"/><circle [c] cx="107" cy="30" r="6"/><circle [c] cx="205" cy="30" r="6"/><path [o] d="M150 66l6-9 6 9-6 9zM128 68l5-7 5 7-5 7zM174 68l5-7 5 7-5 7z"/></g>
      <g class="a-blink" style="transform-origin:158px 172px"><circle [k] cx="138" cy="172" r="7"/><circle [k] cx="180" cy="172" r="7"/></g>
      <circle [c:5] cx="180" cy="172" r="17"/><path [c:4] d="M196 178q8 22 0 38"/>
      <path class="a-wiggle" style="transform-origin:159px 200px" [k] d="M159 196c-10-10-26-8-32 4-4 7-11 8-17 4 4 14 24 18 36 12 6-3 10-6 13-10 3 4 7 7 13 10 12 6 32 2 36-12-6 4-13 3-17-4-6-12-22-14-32-4z"/></g>`,
  },
  geniesser: {
    name: 'Genießer', ground: 't',
    art: `<rect [t] width="320" height="280"/>
      <circle [c] cx="82" cy="84" r="46"/>
      <path [n] d="M0 178q40-14 80 0t80 0 80 0 80 0v102H0z"/>
      <path class="a-drift" [m:6] d="M-40 200q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0"/>
      <path [o] d="M0 236q160-34 320 0v44H0z"/>
      <path [k:6] d="M236 246V70"/>
      <path [c] d="M140 100a98 74 0 0 1 192 0z"/>
      <path [o] d="M182 100c2-30 20-58 54-74-54 6-88 36-96 74zM236 26c34 16 52 44 54 74h42c-8-38-42-68-96-74z"/>
      <path [k:6] d="M140 100a98 74 0 0 1 192 0z"/>
      <g class="a-bob"><g transform="rotate(-8 128 180)">
        <path [k:7] d="M146 116l16-50 26-6"/><path [c:3] d="M147 113l15-46 24-5"/>
        <path [c] d="M86 112h86l-10 134H96z"/>
        <path [o] d="M91 134h76l-8 106H99z"/>
        <path [t] d="M146 134h21l-8 106h-19z"/>
        <path [k:6] d="M86 112h86l-10 134H96z"/>
        <path [k] d="M88 154h82v6c0 18-8 24-20 24-11 0-17-8-18-20h-6c-1 12-7 20-18 20-12 0-20-6-20-24z"/>
        <path [c:4] d="M98 162l8 10M142 162l8 10"/>
        <path [k:6] d="M112 204q17 15 34 0"/>
        <path [o] d="M78 92a24 24 0 0 1 34 34z"/><path [k:6] d="M78 92a24 24 0 0 1 34 34z"/>
      </g></g>`,
  },
};

export const TYPE_KEYS = Object.keys(TYPES);

const paint = (markup, colors) => markup
  .replace(/style="([^"]*)" \[(\w)(?::(\d+))?\]/g, (_, st, c, w) => `style="${st};${css(colors[c], w)}"`)
  .replace(/\[(\w)(?::(\d+))?\]/g, (_, c, w) => `style="${css(colors[c], w)}"`);
const css = (color, w) => (w
  ? `fill:none;stroke:${color};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round`
  : `fill:${color}`);

export function typeArt(key, colors = TOKENS) {
  return `<svg class="ty-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${paint(TYPES[key].art, colors)}</svg>`;
}

// Strichzeichnungen für die Typ-Seite, 240 × 240, in der Linie der Cup-Bilder
// auf dem TV. Klassen: .a Akzentstrich, .af Akzentfläche, .bg mit Grund
// gefüllt (verdeckt Linien dahinter); a-… sind kleine Bewegungen aus
// review-draft.css.
const LINES = {
  nachteule: `
    <path d="M58 68c12 10 28 14 42 14h40c14 0 30-4 42-14 5 20 3 34 0 46v46c0 40-26 64-62 64s-62-24-62-64v-46c-3-12-5-26 0-46z"/>
    <path d="M58 152c22 12 22 42 6 60M182 152c-22 12-22 42-6 60"/>
    <circle class="bg" cx="92" cy="118" r="29"/><circle class="bg" cx="148" cy="118" r="29"/>
    <g class="a-blink" style="transform-origin:120px 118px"><circle class="af" cx="97" cy="118" r="13"/><circle class="af" cx="143" cy="118" r="13"/></g>
    <path class="a bg" d="M110 140h20l-10 16z"/>
    <path d="M98 178q11 11 22 0q11 11 22 0M106 200q7 9 14 0q7 9 14 0"/>
    <path d="M10 230h220M104 220v18M94 220v18M136 220v18M146 220v18"/>
    <path class="a" d="M214 10a34 34 0 1 0 18 54a28 28 0 0 1-18-54z"/>
    <path class="a a-twinkle" style="transform-origin:24px 53px" d="M24 44v18M15 53h18"/><path class="a a-twinkle" style="transform-origin:40px 20px" d="M40 14v12M34 20h12"/>`,
  fruehstarter: `
    <path class="a" d="M10 214a110 110 0 0 1 220 0"/>
    <path class="a" d="M44 134l-14-12M196 134l14-12"/>
    <g class="a-ring" style="transform-origin:120px 210px">
      <path class="bg" d="M84 196l-16 18M156 196l16 18"/>
      <circle class="bg" cx="120" cy="150" r="60"/>
      <path class="bg" d="M62 118a27 27 0 0 1 42-31zM178 118a27 27 0 0 0-42-31z"/>
      <path d="M110 76h20M120 76v14"/>
      <path d="M120 106v8M120 186v8M76 150h8M156 150h8"/>
      <path class="a" d="M120 150v-28M120 150l-22 18"/>
      <circle class="af" cx="120" cy="150" r="7"/>
    </g>
    <path d="M10 214h220M44 230h64M134 230h62"/>
    <path class="a a-buzz" d="M46 74L34 62M194 74l12-12M66 56l-6-14M174 56l6-14"/>`,
  bierbaron: `
    <path d="M10 230h220"/>
    <path d="M170 128h18a22 22 0 0 1 22 22v28a22 22 0 0 1-22 22h-18"/>
    <path d="M62 106h108v112a12 12 0 0 1-12 12H74a12 12 0 0 1-12-12z"/>
    <path class="bg" d="M58 128a17 17 0 0 1-4-33 21 21 0 0 1 30-20 27 27 0 0 1 48-4 21 21 0 0 1 36 17 20 20 0 0 1 4 40c-9 0-11-8-19-8s-9 17-18 17-9-15-19-15-10 11-20 11-10-9-19-9-11 4-19 4z"/>
    <g class="a-bob"><path class="a bg" d="M76 82l-9-46 25 18 22-32 22 32 25-18-9 46z"/><path class="a" d="M96 69v.5M114 69v.5M132 69v.5"/></g>
    <g class="a-blink" style="transform-origin:116px 160px"><path d="M96 160v.5M138 160v.5"/></g>
    <circle class="a" cx="138" cy="160" r="16"/><path class="a" d="M153 166q8 18 0 34"/>
    <path class="a-wiggle bg" style="transform-origin:117px 190px" d="M117 186c-9-9-23-7-29 4-4 6-10 7-15 4 4 13 22 17 33 11 5-3 8-6 11-9 3 3 6 6 11 9 11 6 29 2 33-11-5 3-11 2-15-4-6-11-20-13-29-4z"/>`,
  shotfraktion: `
    <path d="M10 230h220"/>
    <path d="M50 152h64l-9 78H59zM126 152h64l-9 78h-46z"/>
    <path class="a" d="M53 176h58M129 176h58"/>
    <g class="a-drop"><path class="bg" d="M88 66h64l-9 78H97z"/>
      <path class="af" d="M95 92h50l-4.500 44h-41z"/>
      <path class="a bg" d="M88 66c4-16 14-14 16-30 8 8 10 14 12 22 4-6 8-12 16-16 0 10 8 14 20 24z"/></g>
    <g class="a-splash" style="transform-origin:120px 66px"><path class="a" d="M74 38v.5M166 32v.5M142 16v.5M100 14v.5"/></g>
    <path d="M22 186v.5M218 186v.5M30 120l10 8M210 120l-10 8"/>`,
  barkeeper: `
    <path d="M10 230h220"/>
    <g class="a-shake" style="transform-origin:78px 130px"><g transform="rotate(-14 78 130)">
      <path d="M66 28h24v20H66z"/><path class="a" d="M56 48h44l12 40H44z"/>
      <path d="M40 88h76l-13 112H53z"/><path class="a" d="M46 122h64M51 160h54"/>
    </g></g>
    <path d="M138 116h88l-44 54zM182 170v60M156 230h52"/>
    <path class="af" d="M154 130h56l-28 34z"/>
    <g class="a-bob"><path d="M166 150l40-56"/><circle class="a bg" cx="194" cy="111" r="10"/></g>
    <path class="a a-buzz" d="M126 40l14-14M136 62l18-6M20 60L6 50M18 84L2 82"/>`,
  geniesser: `
    <circle class="a" cx="46" cy="56" r="26"/><path class="a" d="M46 14V6M18 28l-6-6M8 56H2M18 84l-6 6"/>
    <path d="M180 230V62"/>
    <path class="bg" d="M112 98a76 64 0 0 1 124-14c4 5 6 9 8 14z"/>
    <path class="a" d="M150 98c0-26 12-46 30-60 18 14 30 34 30 60"/>
    <path d="M6 230h228"/>
    <g class="a-bob"><g transform="translate(-16 0) rotate(-7 90 170)">
      <path d="M104 112l12-44 22-6"/>
      <path class="bg" d="M52 112h80l-9 118H61z"/>
      <path class="a" d="M54 134h76"/>
      <path class="fill" d="M56 152h72v5c0 16-7 22-17 22s-15-7-16-18h-6c-1 11-6 18-16 18s-17-6-17-22z"/>
      <path d="M78 202q14 12 28 0"/>
    </g></g>`,
};

export function typeLine(key) {
  const body = LINES[key].replace(/<(path|circle)\b/g, '<$1 pathLength="1"');
  return `<svg class="tl" data-type="${key}" viewBox="0 0 240 240" aria-hidden="true">${body}</svg>`;
}
