// Zeichnungen zu den Cup-Spielen für den TV (Ansage und „Spiel läuft“):
// Strichbilder in der Linie der Team-Zeichen, Akzentteile in Orange. Welche
// Zeichnung ein Spiel bekommt, ergibt sich aus seinem Namen; sonst aus der
// Art (Quiz, Time Stop, Pokal für Ergebnis-Spiele).
//
// Klassen: .a Akzentstrich, .af Akzentfläche, .bg mit Hintergrund gefüllt
// (verdeckt Linien dahinter). pathLength=1 lässt die Striche sich zeichnen.

const ART = {
  quiz: `
    <path d="M44 48h152a18 18 0 0 1 18 18v88a18 18 0 0 1-18 18h-80l-42 34v-34H44a18 18 0 0 1-18-18V66a18 18 0 0 1 18-18z"/>
    <path class="a" d="M98 92c0-15 10-24 24-24s24 9 24 22c0 18-22 18-22 34"/>
    <path class="a" d="M124 146v.5"/>`,
  music: `
    <path d="M86 178V70l112-24v110"/>
    <path d="M86 98l112-24"/>
    <ellipse class="af" cx="64" cy="180" rx="25" ry="19" transform="rotate(-18 64 180)"/>
    <ellipse class="af" cx="176" cy="158" rx="25" ry="19" transform="rotate(-18 176 158)"/>`,
  map: `
    <path d="M20 84l62-24 76 24 62-24v136l-62 24-76-24-62 24z"/>
    <path d="M82 60v136M158 84v136"/>
    <path class="a bg" d="M152 22c-24 0-42 18-42 41 0 30 42 70 42 70s42-40 42-70c0-23-18-41-42-41z"/>
    <circle class="a" cx="152" cy="62" r="13"/>`,
  tower: `
    <path d="M20 218h200"/>
    <rect x="52" y="178" width="136" height="40" rx="3"/>
    <rect x="68" y="138" width="112" height="40" rx="3"/>
    <rect x="60" y="98" width="104" height="40" rx="3"/>
    <rect x="78" y="58" width="84" height="40" rx="3"/>
    <rect class="a" x="92" y="12" width="60" height="40" rx="3" transform="rotate(-9 122 32)"/>`,
  car: `
    <path class="a" d="M6 122h42M16 102h52M4 150h14"/>
    <path d="M24 170v-22c0-7 5-12 12-12h28l26-28h60l28 28h30c8 0 14 6 14 14v20z"/>
    <path d="M98 118h48l16 18H82z"/>
    <circle class="bg" cx="72" cy="172" r="22"/><circle class="bg" cx="178" cy="172" r="22"/>
    <circle class="a" cx="72" cy="172" r="5"/><circle class="a" cx="178" cy="172" r="5"/>`,
  watch: `
    <circle cx="120" cy="136" r="80"/>
    <path d="M102 24h36M120 24v32M177 79l17-17M188 56l12 12"/>
    <path d="M120 68v10M188 136h-10M120 204v-10M52 136h10"/>
    <path class="a" d="M120 136V92M120 136l28 20"/>
    <circle class="af" cx="120" cy="136" r="7"/>`,
  target: `
    <circle cx="108" cy="132" r="88"/>
    <circle cx="108" cy="132" r="56"/>
    <circle class="af" cx="108" cy="132" r="22"/>
    <path class="a" d="M108 132L204 36"/>
    <path class="a" d="M200 40l26-4M200 40l4-26M186 54l26-4M186 54l4-26"/>`,
  pretzel: `
    <path d="M120 74C104 40 34 36 26 104c-8 64 44 100 94 100s102-36 94-100c-8-68-78-64-94-30z"/>
    <path d="M62 182c28-30 76-68 84-124M178 182c-28-30-76-68-84-124"/>
    <path class="a" d="M58 86v.5M50 124v.5M182 86v.5M190 124v.5M120 186v.5M94 160v.5M146 160v.5"/>`,
  beer: `
    <path d="M24 214h192"/>
    <path d="M52 214v-90c0-16 16-24 16-42V36h30v46c0 18 16 26 16 42v90z"/>
    <path d="M52 150h62M52 188h62"/>
    <path d="M140 102h66l-10 112h-46z"/>
    <path class="a" d="M138 102c-2-16 12-24 24-18 6-12 26-12 32 0 12-6 26 2 22 18"/>
    <path class="a" d="M166 140v.5M182 162v.5M164 184v.5"/>`,
  barrel: `
    <path d="M62 34c-22 54-22 118 0 172h116c22-54 22-118 0-172"/>
    <path d="M50 78h140M50 162h140"/>
    <ellipse cx="120" cy="34" rx="58" ry="12"/>
    <circle class="a bg" cx="96" cy="120" r="24"/><circle class="a bg" cx="142" cy="126" r="24"/>
    <circle class="af" cx="96" cy="120" r="7"/><circle class="af" cx="142" cy="126" r="7"/>`,
  blind: `
    <path d="M20 218h200"/>
    <rect x="44" y="174" width="72" height="44" rx="3"/><rect x="124" y="174" width="72" height="44" rx="3"/>
    <rect x="84" y="130" width="72" height="44" rx="3"/>
    <path class="a" d="M36 52c22 30 52 44 84 44s62-14 84-44"/>
    <path class="a" d="M120 96v20M80 88l-10 18M160 88l10 18M50 68L34 82M190 68l16 14"/>`,
  trophy: `
    <path d="M74 36h92v44c0 32-20 56-46 56S74 112 74 80z"/>
    <path d="M74 54H48c0 28 12 44 30 46M166 54h26c0 28-12 44-30 46"/>
    <path d="M120 136v30M86 210h68l-6-44H92z"/>
    <path class="a" d="M120 62l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z"/>`,
};

const RULES = [
  [/brezel|breze/, 'pretzel'],
  [/blind/, 'blind'],
  [/fass|deckel|schätz/, 'barrel'],
  [/bier|pils|weizen/, 'beer'],
  [/musik|song|lied/, 'music'],
  [/time ?stop|stoppuhr|zeit/, 'watch'],
  [/turm|stapel/, 'tower'],
  [/auto|renn|kart/, 'car'],
  [/\borte?\b|karte|geo|länder|stadt/, 'map'],
  [/geschick|wurf|dart|treff/, 'target'],
  [/quiz|frage/, 'quiz'],
];
const BY_KIND = { quiz: 'quiz', timestop: 'watch', geo: 'map', music: 'music', guess: 'barrel', result: 'trophy' };

export function artKey(game) {
  const name = String(game?.name ?? '').toLowerCase();
  return RULES.find(([re]) => re.test(name))?.[1] ?? BY_KIND[game?.kind] ?? 'trophy';
}

export function gameArt(game, cls = '') {
  const key = artKey(game);
  const body = ART[key].replace(/<(path|circle|rect|ellipse)\b/g, '<$1 pathLength="1"');
  return `<svg class="cv-art ${cls}" data-art="${key}" viewBox="0 0 240 240" aria-hidden="true">${body}</svg>`;
}
