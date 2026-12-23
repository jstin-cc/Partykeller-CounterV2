// Trinktypen des Jahresrückblicks (D-148): Name und Zeichnung
export const TYPES = {
  fruehstarter: { name: 'Frühstarter' },
  nachteule: { name: 'Nachteule' },
  shotfraktion: { name: 'Shot-Fraktion' },
  barkeeper: { name: 'Barkeeper' },
  bierbaron: { name: 'Bierbaron' },
  geniesser: { name: 'Genießer' },
};
export const TYPE_KEYS = Object.keys(TYPES);

// Strichzeichnungen für die Typ-Seite, 240 × 240, in der Linie der Cup-Bilder
// auf dem TV. Klassen: .a Akzentstrich, .af Akzentfläche, .bg mit Grund
// gefüllt (verdeckt Linien dahinter); a-… sind kleine Bewegungen aus
// review.css.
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
