// Neuer Jahresrückblick als Entwurf (D-148), sichtbar mit ?entwurf am
// Dashboard. Sechs Seiten: Summe, bester Abend, Abende, Mittrinker zum Raten,
// Trinktyp, Sammelkarte. Die ersten drei kommen aus dem heutigen Rückblick;
// Getränk, Stunde und Rivale gehen in Typ und Karte auf.
import { AREA } from './area.js';
import { countUp, reducedMotion } from './lando.js';
import { TYPES, TYPE_KEYS, typeArt, typeLine } from './type-art.js';

const TRAIT = { early: 'vor 21 Uhr', late: 'nach Mitternacht', beer: 'Bier', shot: 'Shots', mix: 'Mischen' };
const DRINKS = [['beer', 'Bier'], ['shot', 'Shots'], ['mix', 'Mischen']];
const FLIP = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 10a8 8 0 0 1 14-3l1.5 2M19.5 14a8 8 0 0 1-14 3L4 15"/><path d="M20 4v5h-5M4 20v-5h5"/></svg>';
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

// Stylesheet nur mit dem Entwurf laden
await new Promise((done) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../css/review-draft.css', import.meta.url);
  link.onload = done;
  link.onerror = done;
  document.head.append(link);
});

export function draftSlides(base, r, ctx) {
  const { el, rvTitle, bigNum, rvBands } = ctx;
  const page = (key) => base.find((s) => s.dataset.page === key);
  const type = TYPES[ctx.type] ? { type: ctx.type } : r.type;
  if (ctx.type === r.type.type) Object.assign(type, r.type);

  const slide = (key, ...children) => {
    const sl = el('section', 'rv-slide');
    sl.dataset.page = key;
    children.filter(Boolean).forEach((c, k) => { c.style.setProperty('--k', k); sl.append(c); });
    return sl;
  };

  // --- Summe: die Zahl läuft voll wie ein Glas -----------------------------
  function sumSlide() {
    const sl = page('sum');
    const num = sl.querySelector('.rv-big');
    num.classList.add('rv-pour');
    sl.onRvShow = (first) => {
      if (first && !reducedMotion()) countUp(num, r.total, { dur: 1900, format: String });
    };
    return sl;
  }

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
    const scene = page('hour').querySelector('.rv-dial');
    const h = r.topHour.hour;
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

  // --- Sammelkarte ---------------------------------------------------------
  function cardSlide() {
    const card = cardElement(el, r, ctx.name, type.type);
    const wrap = el('div', 'cc-wrap');
    wrap.append(rvBands(r.year + 1), card);

    const actions = el('div', 'rv-actions cc-actions');
    const save = el('button', 'btn', 'Karte speichern ');
    save.type = 'button';
    save.append(el('span', 'i-arrow i-arrow--down'));
    save.addEventListener('click', async () => {
      const label = save.innerHTML;
      save.disabled = true;
      save.textContent = 'Bild wird erstellt …';
      try { await downloadCard(r, ctx.name, type.type); } catch (err) {
        ctx.fail(err.message || 'Karte konnte nicht erstellt werden.');
      } finally {
        save.disabled = false;
        save.innerHTML = label;
      }
    });
    const again = el('button', 'btn btn--ghost', 'Nochmal');
    again.type = 'button';
    again.addEventListener('click', ctx.again);
    actions.append(save, again);
    return slide('card', wrap, actions);
  }

  return [
    sumSlide(),
    r.nights > 1 ? page('best') : null,
    r.nights > 1 ? page('stamps') : null,
    mateSlide() ?? hourSlide(),
    typeSlide(),
    cardSlide(),
  ].filter(Boolean);
}

// Bei nur einem Abend wäre „Bester Abend“ dieselbe Zahl wie die Summe
const cardStats = (r) => [['Getränke', r.total], [r.nights === 1 ? 'Abend' : 'Abende', r.nights],
  r.nights > 1 ? ['Bester Abend', r.best?.total ?? '–'] : ['Abendsiege', r.wins]];

function cardElement(el, r, name, key) {
  const card = el('button', 'cc');
  card.type = 'button';
  card.dataset.ground = TYPES[key].ground;
  card.setAttribute('aria-label', 'Karte umdrehen');
  const inner = el('span', 'cc-inner');

  const front = el('span', 'cc-face cc-front');
  const head = el('span', 'cc-head');
  const label = el('span', 'cc-name', name);
  if (name.length > 11) label.style.setProperty('--fit', Math.max(0.55, 11 / name.length).toFixed(2));
  head.append(label);
  if (r.rank) head.append(el('span', 'cc-rank num', `${r.rank}.`));
  const art = el('span', 'cc-art');
  art.innerHTML = typeArt(key);
  const stats = el('span', 'cc-stats');
  for (const [l, v] of cardStats(r)) {
    const s = el('span');
    s.append(el('span', 'num', String(v)), el('span', 'eyebrow', l));
    stats.append(s);
  }
  const foot = el('span', 'cc-foot');
  foot.append(el('span', '', AREA.name), el('span', '', String(r.year)));
  foot.insertAdjacentHTML('beforeend', FLIP);
  front.append(head, art, el('span', 'cc-type t-serif', TYPES[key].name), stats, foot, el('span', 'cc-foil'));

  const back = el('span', 'cc-face cc-back');
  back.append(el('span', 'topo topo--abs'));
  const mark = el('span', 'cc-mark');
  mark.append(el('span', 't-serif', AREA.mark[0]), el('span', '', AREA.mark[1]));
  const rows = el('span', 'cc-rows');
  for (const [l, v] of [
    ['Platz', r.rank ? `${r.rank} von ${r.of}` : null],
    ['Abendsiege', r.wins],
    ['Stärkste Stunde', r.topHour ? `${r.topHour.hour} Uhr` : null],
    ['Mittrinker', r.mate?.name],
    ['Rivale', r.rival?.name],
  ]) {
    if (v === null || v === undefined) continue;
    const row = el('span', 'cc-line');
    row.append(el('span', 'eyebrow', l), el('span', 'cc-val', String(v)));
    rows.append(row);
  }
  back.append(mark, rows, el('span', 'cc-year t-serif', String(r.year)));
  inner.append(front, back);
  card.append(inner);

  card.addEventListener('click', () => card.classList.toggle('is-back'));
  // Die Karte neigt sich zum Finger, der Glanz läuft mit
  card.addEventListener('pointermove', (e) => {
    if (reducedMotion()) return;
    const b = card.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const y = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    card.classList.add('is-tilt');
    card.style.setProperty('--rx', `${((0.5 - y) * 18).toFixed(1)}deg`);
    card.style.setProperty('--ry', `${((x - 0.5) * 22).toFixed(1)}deg`);
    card.style.setProperty('--foil', `${(x * 100).toFixed(0)}%`);
  });
  const rest = () => { card.classList.remove('is-tilt'); for (const p of ['--rx', '--ry', '--foil']) card.style.removeProperty(p); };
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) card.addEventListener(ev, rest);
  return card;
}

// --- Karte als Bild, 1080 × 1920 -------------------------------------------
async function cardBlob(r, name, key) {
  const S = await import('./story.js');
  const { W, H, SANS, SERIF } = S;
  const c = S.themeColors();
  const pal = { o: c.accent, t: c.accentText, c: c.ink, n: c.mix, m: c.mixText, d: c.bg, k: c.accentInk };
  await Promise.all([document.fonts.load(`800 80px ${SANS}`), document.fonts.load(`600 24px ${SANS}`), document.fonts.load(`80px ${SERIF}`)]);
  const svgImage = (svg, w, h) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg.replace('<svg', `<svg width="${w}" height="${h}"`)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { resolve(img); URL.revokeObjectURL(url); };
    img.onerror = () => reject(new Error('Karte konnte nicht erstellt werden'));
    img.src = url;
  });
  // Karte 5:7, Maße wie in review-draft.css (Anteile der Breite)
  const CW = 860, CH = 1204, X = (W - CW) / 2, Y = 400, F = 26;
  const ix = X + F, iw = CW - 2 * F, artH = 640;
  const [topo, laurel, art] = await Promise.all([
    S.loadSvg('topo-portrait.svg', W, H, (t) => t.replace(/stroke-width="[^"]*"/, 'stroke-width="1.7"')),
    S.loadSvg('laurel.svg', 256, 256),
    svgImage(typeArt(key, pal), iw, artH),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  if (!x) throw new Error('Karte konnte nicht erstellt werden');
  x.fillStyle = c.bg;
  x.fillRect(0, 0, W, H);
  x.drawImage(S.tinted(topo, W, H, c.topo), 0, 0);
  S.topBlock(c, laurel, ['Jahresrückblick', String(r.year)]).draw(x, S.PAD_TOP);

  // Rahmen, Innenfläche, Zeichnung
  const frame = pal[TYPES[key].ground === 'd' ? 'n' : TYPES[key].ground];
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.5)';
  x.shadowBlur = 70;
  x.shadowOffsetY = 30;
  S.roundRect(x, X, Y, CW, CH, 48);
  x.fillStyle = frame;
  x.fill();
  x.restore();
  x.save();
  S.roundRect(x, ix, Y + F, iw, CH - 2 * F, 22);
  x.clip();
  x.fillStyle = c.bg;
  x.fillRect(ix, Y, iw, CH);
  const headH = 130;
  x.drawImage(art, ix, Y + F + headH, iw, artH);
  x.restore();

  x.textBaseline = 'alphabetic';
  const left = ix + 34, right = ix + iw - 34;
  const base = Y + F + headH / 2;
  let rankW = 0;
  if (r.rank) {
    S.setFont(x, `800 72px ${SANS}`, -3);
    x.fillStyle = c.accentText;
    x.textAlign = 'right';
    x.fillText(`${r.rank}.`, right, base + 26);
    rankW = x.measureText(`${r.rank}.`).width + 30;
  }
  const n = S.fitFont(x, name.toUpperCase(), right - left - rankW, { size: 72, minSize: 34 });
  S.setFont(x, n.font, n.spacing);
  x.fillStyle = c.ink;
  x.textAlign = 'left';
  x.fillText(n.text, left, base + 26);

  let y = Y + F + headH + artH;
  const ty = S.fitFont(x, TYPES[key].name, right - left, { size: 128, minSize: 80, weight: 400, family: SERIF, track: -0.01 });
  S.setFont(x, ty.font, ty.spacing);
  x.fillStyle = c.accentText;
  x.fillText(ty.text, left, y + 118);
  y += 160;
  x.save();
  x.globalAlpha = 0.18;
  x.fillStyle = c.ink;
  x.fillRect(left, y, right - left, 2);
  x.restore();
  const cw = (right - left) / 3;
  cardStats(r).forEach(([label, v], i) => {
    S.setFont(x, `800 84px ${SANS}`, -4);
    x.fillStyle = c.ink;
    x.textAlign = 'left';
    x.fillText(String(v), left + cw * i, y + 88);
    S.eyebrow(x, label, left + cw * i, y + 106, { size: 21, color: c.muted });
  });
  const fy = Y + CH - F - 40;
  S.eyebrow(x, AREA.name, left, fy, { size: 20, color: c.muted });
  S.eyebrow(x, String(r.year), right, fy, { size: 20, color: c.muted, align: 'right' });

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Karte konnte nicht erstellt werden'))), 'image/png');
  });
}

export async function downloadCard(r, name, key) {
  const url = URL.createObjectURL(await cardBlob(r, name, key));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${AREA.id}-karte-${r.year}.png`;
  a.click();
  // Erst später freigeben: Safari bricht den Download sonst ab
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export { cardBlob };
