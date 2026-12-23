// Seiten des Jahresrückblicks, die über das Grundgerüst in dashboard.html
// hinausgehen (D-148 bis D-150): vollaufende Summe, Mittrinker zum Raten
// (ersatzweise die stärkste Stunde) und Trinktyp.
import { AREA } from './area.js';
import { countUp, reducedMotion } from './lando.js';
import { TYPES, TYPE_KEYS, typeLine } from './type-art.js';

const TRAIT = { early: 'vor 21 Uhr', late: 'nach Mitternacht', beer: 'Bier', shot: 'Shots', mix: 'Mischen' };
const DRINKS = [['beer', 'Bier'], ['shot', 'Shots'], ['mix', 'Mischen']];
const initial = (name) => [...name.trim()][0]?.toUpperCase() ?? '?';

// Bierdeckel: Zeichen in der Mitte, Schrift läuft am Rand herum. Der Text
// wiederholt sich, bis der Kreis gut gefüllt ist.
let ringId = 0;
function coaster(cls, mark, words = null) {
  const c = document.createElement('span');
  c.className = `bd ${cls}`;
  if (words) {
    const unit = `${words.join(' ✦ ')} ✦ `;
    const text = unit.repeat(Math.max(1, Math.round(44 / unit.length)));
    const size = Math.min(15.5, (15.5 * 50) / text.length).toFixed(1);
    const id = `bd-ring-${ringId++}`;
    c.innerHTML = `<svg class="bd-ring" viewBox="0 0 220 220" aria-hidden="true"><path id="${id}" fill="none" d="M24 110a86 86 0 1 1 172 0a86 86 0 1 1-172 0"/><text style="font-size:${size}px"><textPath href="#${id}" textLength="536"></textPath></text></svg>`;
    c.querySelector('textPath').textContent = text;
  }
  const m = document.createElement('span');
  m.className = 'bd-mark t-serif';
  m.textContent = mark;
  c.append(m);
  return c;
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Stylesheet erst mit dem Rückblick laden
await new Promise((done) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../css/review.css', import.meta.url);
  link.onload = done;
  link.onerror = done;
  document.head.append(link);
});

// Die Zahl der ersten Seite läuft beim Öffnen von unten voll
export function pourSum(sl, total) {
  const num = sl.querySelector('.rv-big');
  num.classList.add('rv-pour');
  sl.onRvShow = (first) => {
    if (first && !reducedMotion()) countUp(num, total, { dur: 1900, format: String });
  };
}

// Mittrinker (oder Stunde) und Trinktyp; ctx bringt die Bausteine der Seite mit
export function personalSlides(r, ctx) {
  const { el, rvTitle, bigNum, rvDial } = ctx;
  const { type } = r;

  const slide = (key, ...children) => {
    const sl = el('section', 'rv-slide');
    sl.dataset.page = key;
    children.filter(Boolean).forEach((c, k) => { c.style.setProperty('--k', k); sl.append(c); });
    return sl;
  };

  // --- Raten ---------------------------------------------------------------
  // Bild oben, darunter Antworten; nach dem Tippen steht dort die Lösung
  function guessSlide({ key, title, scene, ask, options, answer, result }) {
    const list = el('div', 'gs-options');
    const question = el('p', 'gs-ask');
    question.append(el('b', '', 'Rate mal: '), ask);
    list.append(question);
    const solved = el('div', 'gs-result');
    solved.setAttribute('aria-hidden', 'true');
    const stage = el('div', 'gs-stage');
    stage.append(list, solved);
    const sl = slide(key, title, scene, stage);
    sl.dataset.wait = '';
    const solve = (picked) => {
      if (!('wait' in sl.dataset)) return;
      delete sl.dataset.wait;
      list.querySelectorAll('button').forEach((b) => {
        b.disabled = true;
        b.classList.add(b.dataset.v === answer ? 'is-right' : 'is-wrong');
        if (b.dataset.v === picked) b.classList.add('is-picked');
      });
      result(solved, scene, picked);
      setTimeout(() => {
        sl.classList.add('is-solved');
        solved.removeAttribute('aria-hidden');
        sl.dispatchEvent(new Event('rv-ready', { bubbles: true }));
      }, picked && !reducedMotion() ? 750 : 0);
    };
    const row = el('div', 'gs-row');
    options.forEach(({ value, label, mark }, i) => {
      const b = el('button', 'gs-opt');
      b.type = 'button';
      b.dataset.v = value;
      b.style.setProperty('--i', i);
      b.append(coaster('bd--navy', mark), el('span', 'gs-label', label));
      b.addEventListener('click', () => solve(value));
      row.append(b);
    });
    list.append(row);
    sl.addEventListener('rv-solve', () => solve(null));
    return sl;
  }
  // Reihenfolge fest je Person und Jahr, sonst springt sie beim Wiederöffnen
  const shuffle = (list) => {
    const h = (s) => [...`${s}${ctx.name}${r.year}`].reduce((a, c) => (Math.imul(a, 31) + c.codePointAt(0)) >>> 0, 7) % 9973;
    return [...list].sort((a, b) => h(a) - h(b));
  };

  function mateSlide() {
    const m = r.mate;
    if (!m) return null;
    // Zwei Deckel: links man selbst, rechts dreht sich die Lösung um
    const scene = el('div', 'gs-scene bd-pair');
    const flip = el('span', 'bd-flip');
    flip.append(coaster('bd--cream', '?', ['Wer ist es?']), coaster('bd--cream bd--back', initial(m.name), [m.name, String(r.year)]));
    scene.append(coaster('bd--orange', initial(ctx.name), [ctx.name, AREA.mark.join(' ')]), flip);
    const sl = guessSlide({
      key: 'mate',
      title: rvTitle('Dein', '|Mittrinker|'),
      scene,
      ask: 'Wer trinkt am häufigsten mit dir?',
      answer: m.name,
      options: shuffle([m.name, ...m.others]).map((n) => ({ value: n, label: n, mark: initial(n) })),
      result(box, _, picked) {
        const name = el('div', 't-serif gs-name', m.name);
        if (m.name.length > 9) name.style.setProperty('--fit', (9 / m.name.length).toFixed(2));
        const facts = el('div', 'gs-facts');
        for (const [v, l] of [[`${m.moments}×`, 'gleichzeitig'], [m.nights, m.nights === 1 ? 'Abend zusammen' : 'Abende zusammen']]) {
          const f = el('div');
          f.append(el('span', 'num', String(v)), el('span', 'eyebrow', l));
          facts.append(f);
        }
        box.append(el('span', 'eyebrow', picked === m.name ? 'Richtig getippt' : picked ? `Dein Tipp: ${picked}` : ''), name, facts);
      },
    });
    // Nur eine Möglichkeit ist keine Frage
    if (!m.others.length) sl.onRvShow = () => sl.dispatchEvent(new Event('rv-solve'));
    return sl;
  }

  // Ohne Mittrinker wird die stärkste Stunde geraten
  function hourSlide() {
    if (!r.topHour || r.topHour.n < 2) return null;
    const h = r.topHour.hour;
    const scene = rvDial(h);
    const label = (x) => `${(x + 24) % 24} Uhr`;
    const shift = (h + r.total) % 3;   // Lösung steht mal vorne, mal hinten
    return guessSlide({
      key: 'hour',
      title: rvTitle('Dein+e', '|Stunde|'),
      scene,
      ask: 'Wann trinkst du am meisten?',
      answer: label(h),
      options: [0, 1, 2].map((i) => ({ value: label(h + (i - shift) * 2), label: label(h + (i - shift) * 2), mark: String((h + (i - shift) * 2 + 24) % 24) })),
      result(box, _, picked) {
        box.append(el('span', 'eyebrow', picked === label(h) ? 'Richtig getippt' : picked ? `Dein Tipp: ${picked}` : ''),
          bigNum(h, 'Uhr'), el('span', 'eyebrow', plural(r.topHour.n, 'Getränk', 'Getränke')));
      },
    });
  }

  // --- Trinktyp ------------------------------------------------------------
  // Die Namen laufen durch wie auf einer Walze und bleiben beim eigenen stehen
  function typeSlide() {
    const t = TYPES[type.type];
    const reel = el('div', 'ty-reel t-serif');
    reel.setAttribute('role', 'img');
    reel.setAttribute('aria-label', t.name);
    const strip = el('div', 'ty-strip');
    const others = TYPE_KEYS.filter((k) => k !== type.type);
    const names = [...others, ...others.slice(0, 3)].map((k) => TYPES[k].name).concat(t.name);
    names.forEach((n) => strip.append(el('span', '', n)));
    strip.style.setProperty('--n', names.length - 1);
    reel.append(strip);

    const art = el('div', 'ty-line');
    art.innerHTML = typeLine(type.type);

    let facts;
    if (type.trait) {
      facts = el('div', 'ty-fact');
      facts.append(el('span', 'num', `${type.share} %`), el('span', 'eyebrow', TRAIT[type.trait]), el('span', 'eyebrow ty-avg', `Schnitt ${type.avg} %`));
    } else {
      // Genießer hat keinen Ausschlag: stattdessen die Mischung
      facts = el('div', 'ty-drinks');
      for (const [k, label] of DRINKS) {
        const c = el('div', `ty-${k}`);
        c.append(el('i'), el('span', 'num', String(r.drinks[k])), el('span', 'eyebrow', label));
        facts.append(c);
      }
    }
    const sl = slide('type', rvTitle('Dein Typ'), reel, art, facts);
    sl.dataset.ms = 9000;
    return sl;
  }

  return [mateSlide() ?? hourSlide(), typeSlide()].filter(Boolean);
}
