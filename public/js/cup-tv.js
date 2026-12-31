import {
  teamMark, esc, ICON_OK, ICON_BAD, KIND_LABEL, fmtNum, fmtValue, fmtSec, fmtTarget, pad2,
  standings, standingsBefore, lastDone, currentGame, syncClock, serverNow, allDone, quizLeft, fitText,
  gameNo, gameCount, gameOf, teamsIn, isTimed, fmtDur, clockNow, fmtLeft,
} from './cup-ui.js';
import { gameArt } from './cup-art.js';
import { mountGeo } from './cup-geo.js';
import { initNotches, countUp } from './lando.js';
import { createSeasonFx } from './seasonfx.js';
import { now, newYear } from './season.js';

// TV-Show des Silvester Cups (D-133): liegt als Vollbild über der Rangliste,
// solange der Cup läuft und die Spielleitung eine Ansicht gewählt hat.
// Ansichten: teams, intro (Spielansage), game (Quiz / Time Stop / Spiel
// läuft / Ergebnis), board (Zwischen- bzw. Endstand), final (Siegerehrung).
// Große Titel tragen data-fit: sie schrumpfen, statt Wörter zu brechen.

const VIEW_GAME_FALLBACK = 'teams';

// Große Titel passend zur Länge (Design-Pixel)
const titleSize = (name, sizes) => {
  const n = name.length;
  return n <= 8 ? sizes[0] : n <= 12 ? sizes[1] : n <= 16 ? sizes[2] : sizes[3];
};

export function mountCupTv(root) {
  // Höhenlinien über den ganzen Bildschirm, nicht nur über die 16:9-Bühne
  // (sonst enden sie seitlich mit Kante, wenn der TV kein 16:9 hat)
  root.innerHTML = `
    <div class="topo" aria-hidden="true"></div>
    <div class="cup-stage" id="cup-stage">
      <div class="cv-bar">
        <span class="wordmark"><span class="wm-top">Silvester</span><span class="wm-bottom">Cup</span></span>
        <div class="cv-geo-t" id="cv-geo-t"></div>
        <div class="cv-bar-r">
          <div class="cv-round" id="cv-round"></div>
          <div class="cv-clock" id="cv-clock" hidden><span class="eyebrow" id="cv-clock-l"></span><span class="num" id="cv-clock-n"></span></div>
        </div>
      </div>
      <div class="cv-body" id="cv-body"></div>
      <section class="cv-geo" id="cv-geo" hidden></section>
    </div>`;
  const stage = root.querySelector('#cup-stage');
  const body = root.querySelector('#cv-body');
  const $ = (id) => root.querySelector(`#${id}`);
  const fx = createSeasonFx(stage);
  const geo = mountGeo(stage, $('cv-geo'), $('cv-geo-t'));
  let fwTimer = 0;

  const fit = () => {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  };
  addEventListener('resize', fit);
  fit();
  // Titelbreiten stimmen erst mit der geladenen Schrift
  document.fonts?.ready.then(() => fitText(body));
  document.fonts?.addEventListener?.('loadingdone', () => fitText(body));

  let cup = null;
  let sig = '';
  let restSig = '';
  let sceneKey = '';
  let finalFired = false;
  let stepKey = '';
  let curView = VIEW_GAME_FALLBACK;
  let vt = null;
  const lockSeen = new Set();
  const canMorph = () => 'startViewTransition' in document && !document.hidden
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Szenenwechsel (Ansicht, Spiel, gewertet): alter Inhalt gleitet weg, der
  // neue steigt ein. Schritt in der Szene (Phase, Frage, Spieler, Versuch):
  // bleibende Teile gleiten an ihren neuen Platz, neue fahren ein, weg-
  // fallende blenden aus (View Transitions, Namen über --vtn).
  function morph(paint, scene) {
    const de = document.documentElement;
    vt?.skipTransition();
    de.classList.add('cup-vt');
    de.classList.toggle('cup-vt-scene', scene);
    const t = vt = document.startViewTransition(() => paint(true));
    // Übersprungene Übergänge (schneller Schrittwechsel) sind kein Fehler
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    t.finished.finally(() => {
      if (vt !== t) return;
      vt = null;
      de.classList.remove('cup-vt', 'cup-vt-scene');
    });
  }

  // --- Kopfzeile: Spiel x von n, Uhr bis Mitternacht ---------------------
  function drawRound() {
    const cur = currentGame(cup);
    const label = cup.view === 'final' ? 'Endstand' : cur ? gameOf(cup, cur) : `${gameCount(cup)} Spiele`;
    $('cv-round').innerHTML = `<span class="eyebrow">${label}</span><div class="cv-dots">${cup.games.map((g) =>
      `<i class="${g.done ? 'done' : g.id === cup.current ? 'now' : ''}"></i>`).join('')}</div>`;
  }
  // Um Mitternacht (D-145): eine Stunde „Frohes neues Jahr“ statt der Uhr,
  // dazu einmal Feuerwerk — die Rangliste mit ihrem Neujahrsmoment liegt
  // verdeckt darunter
  let nyPhase = null;
  function drawClock() {
    const ny = newYear();
    if (nyPhase === 'countdown' && ny.phase === 'greeting') {
      for (let wave = 0; wave < 3; wave++) setTimeout(() => fx.fireworks(9, 200), wave * 3000);
      if (curView === 'final') body.innerHTML = vFinal(), afterRender('final', false);
    }
    nyPhase = ny.phase;
    if (ny.phase === 'greeting') {
      $('cv-clock').hidden = false;
      $('cv-clock-l').textContent = 'Frohes neues Jahr';
      $('cv-clock-n').textContent = ny.year;
      return;
    }
    const t = now();
    const next = new Date(t.getFullYear() + 1, 0, 1);
    const left = Math.floor((next - t) / 1000);
    const show = left < 12 * 3600;
    $('cv-clock').hidden = !show;
    if (!show) return;
    $('cv-clock-l').textContent = `bis ${next.getFullYear()}`;
    const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    $('cv-clock-n').innerHTML = `${pad2(h)}:${pad2(m)}:<b>${pad2(s)}</b>`;
  }
  setInterval(() => { if (!root.hidden) drawClock(); }, 1000);

  // --- Ansichten ----------------------------------------------------------
  function vTeams() {
    const dense = cup.teams.some((t) => t.members.length > 6);
    return `
      <div class="cv-teams-head cv-in"><h2 class="t-impact">Die <span class="t-serif t-accent">Teams</span></h2></div>
      <div class="cv-team-grid cv-in" style="--n:${cup.teams.length}">${cup.teams.map((t) => `
        <article class="cv-team${dense ? ' dense' : ''}" data-team="${t.color}" data-notch="tabW:150;tabH:36;r:16;slant:20" style="--notch-fill: var(--surface); --hs:${cup.teams.length > 4 ? 40 : 52}px">
          <div class="tc-top"><span class="t-serif">Team</span>${teamMark(t)}</div>
          <h3 data-fit>${esc(t.name)}</h3>
          <div class="roster">${t.members.map((m) => `<div><span class="avatar">${esc(m.name.slice(0, 1))}</span>${esc(m.name)}</div>`).join('')}</div>
          <span class="notch-tag">${t.members.length} <span class="hl">Spieler</span></span>
        </article>`).join('')}</div>
      <div class="cv-band cv-in"><div class="cv-band-track">${[0, 1].map(() => `<span>${cup.games.map((g, i) =>
        `<b>${pad2(i + 1)}</b>${esc(g.name)}<b>·</b>`).join('')}</span>`).join('')}</div></div>`;
  }

  function vIntro() {
    const g = currentGame(cup);
    if (!g) return vTeams();
    const idx = pad2(cup.games.indexOf(g) + 1);
    return `
      <div class="cv-intro">
        ${g.bonus
          ? `<div class="cv-bignum cv-in"><span class="eyebrow">${g.tie ? 'Bonus · Gleichstand' : 'Bonusspiel'}</span><div class="cv-tied" style="--s:${g.teams.length > 4 ? 200 : 260}px">${teamsIn(cup, g).map((t) => teamMark(t)).join('')}</div></div>`
          : `<div class="cv-bignum cv-in"><span class="eyebrow">Spiel</span><div class="digits">${idx[0]}<span>${idx[1]}</span></div></div>`}
        <div class="cv-intro-r">
          <h2 class="t-impact cv-in" data-fit style="--ts:${titleSize(g.name, [200, 150, 120, 96])}px">${esc(g.name)}</h2>
          <div class="cv-intro-art cv-in">${gameArt(g, 'draw')}</div>
        </div>
      </div>`;
  }

  // Ergebnis-Spiel läuft (außerhalb der App): anders als die Ansage, damit
  // der Schritt „Spiel starten“ auf dem TV sichtbar etwas tut — Titel oben,
  // Zeichnung klein daneben, unten die Teams mit ihren Spielern
  function vPlay(g) {
    const playing = teamsIn(cup, g);
    const teams = playing.filter((t) => t.members.length);
    const list = teams.length && !g.bonus ? teams : playing;
    return `
      <div class="cv-play">
        <div class="cv-play-top">
          <div class="cv-play-t cv-in">
            <span class="cv-live eyebrow"><i></i>${gameNo(cup, g)} läuft</span>
            <h2 class="t-impact" data-fit style="--ts:${titleSize(g.name, [176, 140, 112, 96])}px">${esc(g.name)}</h2>
          </div>
          <div class="cv-play-art cv-in">${gameArt(g, 'draw')}</div>
        </div>
        <div class="cv-play-teams cv-in" style="--n:${list.length}">${list.map((t) => `
          <div class="cv-pt" data-team="${t.color}">
            <div class="cv-pt-top">${teamMark(t)}<b data-fit>${esc(t.name)}</b></div>
            <span class="cv-pt-m">${esc(t.members.map((m) => m.name).join(' · '))}</span>
          </div>`).join('')}</div>
      </div>`;
  }

  function vResult(g) {
    const team = (id) => cup.teams.find((t) => t.id === id);
    // Zwei Sets: jedes für sich, mit eigenem 1. Platz
    const rows = g.results.filter((r) => team(r.teamId)).sort((a, b) => a.set - b.set || a.place - b.place);
    const rh = rows.some((r) => r.set) ? (rows.length > 4 ? 96 : 120) : rows.length > 5 ? 104 : rows.length > 4 ? 120 : 140;
    return `
      <div class="cv-res">
        <div class="cv-res-l cv-in">
          <span class="eyebrow">Ergebnis · ${gameNo(cup, g)}</span>
          <h2 class="t-impact" data-fit style="--ts:${titleSize(g.name, [160, 120, 96, 80])}px">${esc(g.name)}</h2>
        </div>
        <div class="cv-rows">${rows.map((r, i) => {
          const t = team(r.teamId);
          const val = g.scoring === 'place' ? '' : isTimed(g) ? fmtValue(g, r.value) : g.kind === 'timestop'
            ? `${fmtNum(r.value)}<small>s daneben</small>` : `${fmtNum(r.value)}${g.unit ? `<small>${esc(g.unit)}</small>` : ''}`;
          return `${r.set && r.set !== rows[i - 1]?.set ? `<span class="eyebrow cv-set-l cv-in">Set ${r.set}</span>` : ''}<div class="cv-rr cv-in${r.place === 1 ? ' lead' : ''}" data-team="${t.color}" style="--rh:${rh}px">
            <span class="pos num">${r.place}</span><span class="strip"></span>
            <span class="name" data-fit>${esc(t.name)}</span>
            <span class="val num">${val}</span>
            ${g.bonus ? '<span></span>' : `<span class="cupp num${r.points ? '' : ' zero'}">+${r.points}</span>`}
          </div>`;
        }).join('')}</div>
      </div>`;
  }

  function vQuiz(g) {
    const L = cup.live;
    if (!L || L.kind !== 'quiz' || L.phase === 'idle') {
      lockSeen.clear();
      const scores = cup.teams.map((t) => ({ t, p: L?.scores?.[t.id] ?? 0 })).sort((a, b) => b.p - a.p);
      const max = Math.max(1, ...scores.map((s) => s.p));
      return `
        <div class="cv-qidle">
          <div class="cv-bignum cv-in"><span class="eyebrow">${L?.asked ? `${L.asked} von ${L.count} Fragen` : `${L?.count ?? 0} Fragen`}</span>
            <h2 class="t-impact vtn" data-fit style="font-size:200px; --vtn:q-title">${esc(g.name)}</h2></div>
          <div class="cv-bars cv-in">${scores.map(({ t, p }) => `
            <div class="cv-bar-row" data-team="${t.color}">${teamMark(t)}<span>${esc(t.name)}</span><span class="track"><i style="--w:${(p / max) * 100}%"></i></span><span class="num">${fmtNum(p)}</span></div>`).join('')}</div>
        </div>`;
    }
    if (L.phase === 'countdown') {
      return `
        <div class="cv-cd">
          <span class="eyebrow cv-in">${L.idx ? `Weiter mit Frage ${L.idx + 1}` : `${L.count} Fragen · je ${L.seconds} Sekunden`}</span>
          <div class="cv-cd-n num vtn" id="cv-cd" style="--vtn:q-cd"></div>
          <h2 class="t-impact cv-in vtn" data-fit style="--vtn:q-title">${esc(g.name)}</h2>
        </div>`;
    }
    const reveal = L.phase === 'reveal';
    const keys = ['A', 'B', 'C', 'D'];
    const qs = L.q.length > 70 ? 64 : L.q.length > 45 ? 76 : 88;
    return `
      <div class="cv-quiz${reveal ? ' reveal' : ''}">
        <div class="cv-qtop cv-in">
          <div class="vtn" style="--vtn:q-text-${L.idx}">
            <div class="cv-qmeta"><span class="eyebrow">Frage ${L.idx + 1} von ${L.count}</span></div>
            <h2 class="cv-qtext" style="--qs:${qs}px">${esc(L.q)}</h2>
          </div>
          <div class="cv-timer${reveal ? ' next' : ''} vtn" style="--vtn:q-timer"><svg viewBox="0 0 120 120"><circle class="trk" cx="60" cy="60" r="54"/><circle class="arc" id="cv-arc" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="100"/></svg><span class="num" id="cv-left"></span>${reveal ? `<span class="eyebrow cv-next-l">${L.hold ? 'Pause' : L.idx + 1 >= L.count ? 'Wertung' : 'Nächste'}</span>` : ''}</div>
        </div>
        <div class="cv-answers cv-in">${L.a.map((txt, i) => {
          // Auflösung: richtige Antwort grün mit Haken, getippte falsche rot mit Kreuz
          const by = reveal ? cup.teams.filter((t) => L.answers?.[t.id]?.a === i) : [];
          const ok = reveal && i === L.ok;
          const bad = !ok && by.length > 0;
          return `
          <div class="cv-ans${ok ? ' ok' : ''}${bad ? ' bad' : ''} vtn" style="--vtn:q-ans-${L.idx}-${i}"><span class="key">${ok ? ICON_OK : bad ? ICON_BAD : keys[i]}</span><span class="txt">${esc(txt)}</span>
            <span class="who">${by.map((t) => teamMark(t)).join('')}</span></div>`;
        }).join('')}</div>
        <div class="cv-locks cv-in" style="--n:${cup.teams.length}">${cup.teams.map((t) => {
          const on = L.locked?.includes(t.id);
          // Nur frisch eingeloggte Teams poppen, nicht bei jedem Nachtrag alle
          const key = `${L.idx}:${t.id}`;
          const fresh = on && !lockSeen.has(key);
          if (on) lockSeen.add(key);
          const ans = reveal ? L.answers?.[t.id] : null;
          const pts = ans?.points ?? 0;
          const res = !reveal ? '' : !ans ? ' none' : ans.a === L.ok ? ' right' : ' wrong';
          return `<div class="cv-lock${on ? ' on' : ''}${fresh ? ' new' : ''}${res} vtn" style="--vtn:q-lock-${t.id}" data-team="${t.color}">${teamMark(t)}<span>${esc(t.name)}</span><span class="lp num">${!reveal ? '' : res === ' right' ? `${ICON_OK}+${pts}` : res === ' wrong' ? ICON_BAD : '–'}</span></div>`;
        }).join('')}</div>
      </div>`;
  }

  // Laufende Zeit: jede Ziffer in fester Breite (proportionale Ziffern
  // springen sonst), Sekunden groß, Hundertstel kleiner daneben
  const digits = (str) => [...str].map((c) => `<i>${c}</i>`).join('');
  function clockHtml(ms) {
    const cs = Math.floor(Math.max(0, ms) / 10);
    return `<span class="sec">${digits(String(Math.floor(cs / 100)))}</span><span class="frac">,${digits(pad2(cs % 100))}</span>`;
  }
  // Skala: Ziel bei zwei Dritteln, damit man das Überziehen sieht
  const tsScale = (target) => Math.ceil(target * 1.5 / 1000) * 1000;

  function vTimestop() {
    const L = cup.live?.kind === 'timestop' ? cup.live : { phase: 'idle', attempts: [] };
    const team = (id) => cup.teams.find((t) => t.id === id);
    const caller = L.phase !== 'idle' ? team(L.teamId) : null;
    const ranked = [...L.attempts].map((a) => ({ ...a, d: Math.abs(a.ms - a.target) })).sort((a, b) => a.d - b.d);
    const last = L.phase === 'stopped' ? L.attempts.find((a) => a.id === L.attemptId) : null;
    const diff = last ? last.ms - last.target : null;
    const rank = last ? ranked.findIndex((a) => a.id === last.id) + 1 : 0;
    const scale = L.phase !== 'idle' ? tsScale(L.target) : 0;
    const state = { idle: '', ready: 'Bereit', running: 'Läuft', stopped: 'Gestoppt' }[L.phase];
    let verdict = '';
    if (last) {
      const ad = Math.abs(diff);
      verdict = `
        <div class="cv-ts-verdict cv-in${ad <= 50 ? ' bull' : ''} vtn" style="--vtn:ts-verdict-${last.id}">
          <span class="dv num">${diff >= 0 ? '+' : '−'}${fmtSec(ad)}<small>s</small></span>
          <span class="dl"><span class="eyebrow">${ad <= 50 ? 'Volltreffer' : diff > 0 ? 'Zu spät' : 'Zu früh'}</span><b>Platz ${rank} von ${ranked.length}</b></span>
        </div>`;
    }
    return `
      <div class="cv-ts ${L.phase}">
        <div class="cv-ts-l">
          <h2 class="t-impact cv-in">Time <span class="t-serif t-accent">Stop</span></h2>
          ${caller ? `<div class="cv-ts-who cv-in vtn" style="--vtn:ts-who-${L.playerId}" data-team="${caller.color}">${teamMark(caller)}<div><span class="eyebrow">${esc(caller.name)}</span><b data-fit>${esc(L.name)}</b></div></div>` : ''}
          <div class="cv-ts-list">${ranked.slice(0, 7).map((a, i) => {
            const t = team(a.teamId);
            return t ? `<div class="cv-ts-att${a.id === L.attemptId ? ' fresh' : ''} vtn" style="--vtn:ts-att-${a.id}" data-team="${t.color}"><span class="p">${i + 1}.</span><span class="tdot"></span><span class="nm">${esc(a.name)}</span><span class="num">${fmtSec(a.ms)}</span><span class="num d">±${fmtSec(a.d)}</span></div>` : '';
          }).join('')}</div>
        </div>
        <div class="cv-ts-main">
          <div class="cv-ts-head cv-in">
            ${L.phase !== 'idle' ? `<div class="cv-ts-target vtn" style="--vtn:ts-target"><span class="eyebrow">Ziel</span><span class="num">${fmtTarget(L.target)}<small>s</small></span></div>` : ''}
            ${state ? `<span class="cv-ts-state vtn" style="--vtn:ts-state">${state}</span>` : ''}
          </div>
          <div class="cv-ts-clock num vtn" style="--vtn:ts-clock" id="cv-ts-clock">${clockHtml(last ? last.ms : L.phase === 'running' && L.startedAt ? serverNow() - L.startedAt : 0)}</div>
          ${scale ? `<div class="cv-ts-scale vtn" style="--vtn:ts-scale; --n:${scale / 1000}; --tgt:${(L.target / scale) * 100}%">
            <div class="trk"><i id="cv-ts-fill" style="--w:${last ? Math.min(100, (last.ms / scale) * 100) : 0}%"></i></div>
            <span class="mark vtn" style="--vtn:ts-mark"><span class="eyebrow">Ziel</span></span>
            <span class="lo num">0</span><span class="hi num">${scale / 1000}</span>
          </div>` : ''}
          ${verdict}
        </div>
      </div>`;
  }

  // --- Uhren der Ergebnis-Spiele (D-154) ---
  // Timer in ganzen Sekunden (aufgerundet, 0:00 heißt vorbei), Stoppuhren mit
  // Hundertsteln
  function durHtml(L, ms) {
    if (L.mode === 'down') {
      const [m, s] = fmtLeft(ms).split(':');
      return `<span class="sec">${digits(m)}<em>:</em>${digits(s)}</span>`;
    }
    const cs = Math.round(ms / 10);   // wie fmtDur, sonst zeigt das Handy eine andere Zeit
    return `<span class="sec">${digits(`${Math.floor(cs / 6000)}`)}<em>:</em>${digits(pad2(Math.floor(cs / 100) % 60))}</span><span class="frac">,${digits(pad2(cs % 100))}</span>`;
  }
  const CLOCK_STATE = { idle: 'Bereit', ready: 'Bereit', running: 'Läuft', paused: 'Pause', stopped: 'Gestoppt', over: 'Zeit um' };

  // --- Musik (D-156): Equalizer in der Mitte, unten der Punktestand live ---
  const EQ = Array.from({ length: 48 }, (_, i) => `<i style="--i:${i}; --h:${(0.62 + 0.38 * Math.abs(Math.sin(i * 1.7))).toFixed(2)}"></i>`).join('');
  const musicTop = (L) => Math.max(...L.teams.map((id) => L.points[id]));
  function vMusic(g) {
    const L = cup.live;
    const top = musicTop(L);
    const list = L.teams.map((id) => cup.teams.find((t) => t.id === id));
    return `
      <div class="cv-music">
        <h2 class="t-impact cv-in" data-fit>${esc(g.name)}</h2>
        <div class="cv-eq cv-in" aria-hidden="true">${EQ}</div>
        <div class="cv-play-teams cv-in" style="--n:${list.length}">${list.map((t) => `
          <div class="cv-pt cv-mt${top && L.points[t.id] === top ? ' stopped' : ''}" data-team="${t.color}" data-tid="${t.id}">
            <div class="cv-pt-top">${teamMark(t)}<b data-fit>${esc(t.name)}</b></div>
            <span class="cv-mt-n num">${L.points[t.id]}</span>
          </div>`).join('')}</div>
      </div>`;
  }
  // Neuer Punkt: nur die Zahlen tauschen, sonst finge der Equalizer von vorn an
  function patchMusic(L) {
    const top = musicTop(L);
    for (const el of body.querySelectorAll('.cv-mt')) {
      const p = L.points[el.dataset.tid];
      el.classList.toggle('stopped', top > 0 && p === top);
      const n = el.querySelector('.cv-mt-n');
      if (n.textContent === String(p)) continue;
      n.textContent = p;
      n.classList.remove('pop');
      void n.offsetWidth;
      n.classList.add('pop');
    }
  }

  function vClock(g) {
    const L = cup.live;
    const { ms, phase } = clockNow(L);
    const team = (id) => cup.teams.find((t) => t.id === id);
    const state = `<span class="cv-ts-state vtn" style="--vtn:ck-state">${CLOCK_STATE[phase]}</span>`;
    const clock = `<div class="cv-ts-clock num vtn" style="--vtn:ck-clock" id="cv-ck">${durHtml(L, ms)}</div>`;
    if (L.mode === 'person') {
      const caller = L.playerId ? team(L.teamId) : null;
      // Bestenliste mit allen Fahrten, die erste ist zu schlagen
      const list = L.attempts.filter((a) => team(a.teamId)).sort((x, y) => x.ms - y.ms);
      const rank = phase === 'stopped' ? list.findIndex((a) => a.id === L.attemptId) + 1 : 0;
      const info = rank
        ? (rank === 1 ? '<b>Neue Bestzeit</b>' : `<b>Platz ${rank} von ${list.length}</b>`)
        : list.length ? `<span class="eyebrow">Zu schlagen</span><b class="num">${fmtDur(list[0].ms)}</b><b>${esc(list[0].name)}</b>` : '';
      const shown = list.slice(0, 12);
      return `
        <div class="cv-ts cv-ck--person ${phase}">
          <div class="cv-ts-l">
            <h2 class="t-impact cv-in" data-fit>${esc(g.name)}</h2>
            <span class="eyebrow cv-in">${shown.length ? 'Bestzeiten' : 'Noch keine Zeit'}</span>
            <div class="cv-lb" style="--rh:${shown.length > 9 ? 50 : shown.length > 7 ? 64 : 80}px">${shown.map((a, i) => {
              const t = team(a.teamId);
              return `<div class="cv-lb-r${i ? '' : ' lead'}${a.id === L.attemptId ? ' fresh' : ''} vtn" style="--vtn:ck-lb-${a.id}" data-team="${t.color}"><span class="p num">${i + 1}</span><span class="tdot"></span><span class="nm">${esc(a.name)}</span><span class="num t">${fmtDur(a.ms)}</span></div>`;
            }).join('')}</div>
          </div>
          <div class="cv-ts-main">
            <div class="cv-ts-head cv-in">
              ${caller ? `<div class="cv-ts-who vtn" style="--vtn:ck-who-${L.playerId}" data-team="${caller.color}">${teamMark(caller)}<div><span class="eyebrow">${esc(caller.name)}</span><b data-fit>${esc(L.name)}</b></div></div>` : '<span></span>'}
              ${caller ? state : ''}
            </div>
            ${clock}
            <div class="cv-ck-rank">${info}</div>
          </div>
        </div>`;
    }
    const playing = L.mode === 'teams' ? L.teams.map(team).filter(Boolean) : teamsIn(cup, g).filter((t) => g.bonus || t.members.length);
    const list = playing.length ? playing : teamsIn(cup, g);
    const place = (id) => 1 + Object.entries(L.times).filter(([k, v]) => list.some((t) => t.id === Number(k)) && v < L.times[id]).length;
    return `
      <div class="cv-ts cv-ck ${phase}">
        <div class="cv-ck-head cv-in">
          <h2 class="t-impact" data-fit>${esc(g.name)}${L.sets ? ` <span class="t-serif t-accent">Set ${L.set}</span>` : ''}</h2>${state}
        </div>
        <div class="cv-ck-mid cv-in">${clock}
          ${L.mode === 'down' ? `<div class="cv-ck-bar"><i id="cv-ck-fill" style="--w:${(ms / (L.seconds * 10)).toFixed(2)}%"></i></div>` : ''}</div>
        <div class="cv-play-teams cv-in" style="--n:${list.length}">${list.map((t) => {
          const time = L.mode === 'teams' ? L.times[t.id] : undefined;
          const tipped = L.kind === 'guess' && t.id in L.locked;
          return `<div class="cv-pt${time != null || tipped ? ' stopped' : ''} vtn" style="--vtn:ck-team-${t.id}" data-team="${t.color}">
            <div class="cv-pt-top">${teamMark(t)}<b data-fit>${esc(t.name)}</b></div>
            ${L.mode === 'teams'
              ? `<span class="cv-pt-time num">${time != null ? `<span>${fmtDur(time)}</span><small>${place(t.id)}. Platz</small>` : phase === 'idle' ? '' : '<small>baut noch</small>'}</span>`
              : L.kind === 'guess'
                ? `<span class="cv-pt-time num"><small>${tipped ? 'Tipp steht' : phase === 'idle' ? '' : phase === 'over' ? 'kein Tipp' : 'tippt noch'}</small></span>`
                : `<span class="cv-pt-m">${esc(t.members.map((m) => m.name).join(' · '))}</span>`}
          </div>`;
        }).join('')}</div>
      </div>`;
  }

  // Schätzen (D-164), Auflösung: links die richtige Zahl, rechts die Plätze. Je
  // Tipp der Spielleitung klappt von unten das nächste Team auf, der Erste zuletzt.
  function vGuess(g) {
    const L = cup.live;
    const team = (id) => cup.teams.find((t) => t.id === id);
    const shown = [...L.shown].sort((a, b) => a.place - b.place);
    const count = Object.keys(L.locked).length;
    const none = L.teams.filter((id) => !(id in L.locked)).map(team).filter(Boolean);
    const last = Math.min(...shown.map((r) => r.value));   // gerade aufgedeckt
    const n = count + none.length;
    const rh = n > 5 ? 120 : n > 4 ? 136 : 152;
    const points = new Map(g.results.map((r) => [r.teamId, r.points]));
    const row = (cls, color, cells, vtn = '') => `<div class="cv-rr cv-in ${cls}${vtn ? ' vtn' : ''}" style="--rh:${rh}px${vtn ? `; --vtn:${vtn}` : ''}"${color ? ` data-team="${color}"` : ''}>${cells}</div>`;
    return `
      <div class="cv-res cv-gs${g.done ? ' scored' : ''}">
        <div class="cv-res-l cv-in">
          <span class="eyebrow">${g.done ? 'Ergebnis' : 'Auflösung'} · ${gameNo(cup, g)}</span>
          <h2 class="t-impact" data-fit style="--ts:${titleSize(g.name, [160, 120, 96, 88])}px">${esc(g.name)}</h2>
          <div class="cv-gs-ok"><span class="eyebrow">Richtig</span><span class="num" data-fit>${fmtNum(L.answer)}</span></div>
        </div>
        <div class="cv-rows">
          ${Array.from({ length: count - shown.length }, (_, i) => row('shut', '', `<span class="pos num">${i + 1}</span><span></span><span class="name">?</span>`, `gs-${i}`)).join('')}
          ${shown.map((r, i) => {
            const t = team(r.teamId);
            return row(`${r.place === 1 ? 'lead' : ''}${r.value === last ? ' fresh' : ''}`, t.color, `<span class="pos num">${r.place}</span><span class="strip"></span>
              <span class="name" data-fit>${esc(t.name)}</span><span class="guess num" data-fit>${fmtNum(r.guess)}</span>
              <span class="val num" data-fit>${r.value ? `${fmtNum(r.value)}<small>daneben</small>` : '<small>genau richtig</small>'}</span>
              ${g.done ? `<span class="cupp num${points.get(r.teamId) ? '' : ' zero'}">+${points.get(r.teamId) ?? 0}</span>` : ''}`, `gs-${count - shown.length + i}`);
          }).join('')}
          ${none.map((t) => row('shut', t.color, `<span class="pos num">–</span><span class="strip"></span><span class="name" data-fit>${esc(t.name)}</span><span></span><span class="val none">kein Tipp</span>`)).join('')}
        </div>
      </div>`;
  }

  // Geo Guesser läuft: Bild und Karte liegen in einer eigenen Ebene, die nie
  // neu aufgebaut wird (cup-geo.js), der Inhalt darunter ist leer
  const geoLive = () => {
    const g = currentGame(cup);
    return cup.view === 'game' && g?.kind === 'geo' && !g.done && cup.live?.phase !== 'idle' ? cup.live : null;
  };

  function vGame() {
    const g = currentGame(cup);
    if (!g) return vTeams();
    if (cup.live?.kind === 'guess') return cup.live.step ? vGuess(g) : g.done ? vResult(g) : vClock(g);
    if (g.done) return vResult(g);
    if (g.kind === 'quiz') return vQuiz(g);
    if (g.kind === 'timestop') return vTimestop();
    if (cup.live?.kind === 'clock') return vClock(g);
    if (cup.live?.kind === 'music') return vMusic(g);
    return geoLive() ? '' : vPlay(g);
  }

  function vBoard() {
    const now = standings(cup);
    const before = standingsBefore(cup);
    const last = lastDone(cup);
    const gain = new Map((last?.results ?? []).map((r) => [r.teamId, r.points]));
    const max = Math.max(1, ...now.map((t) => t.total));
    const rh = now.length > 5 ? 112 : now.length > 4 ? 130 : 150;
    const idx = cup.games.indexOf(last);
    const next = cup.games.find((g) => !g.done && g.id !== last?.id && cup.games.indexOf(g) > idx) ?? cup.games.find((g) => !g.done);
    const team = (id) => cup.teams.find((t) => t.id === id);
    return `
      <div class="cv-board">
        <div class="cv-board-l">
          <h2 class="t-impact cv-in">${allDone(cup) ? 'End' : 'Zwischen'}<span class="t-serif t-accent">stand</span></h2>
          <div class="cv-tower">${now.map((t, i) => {
            const was = before ? before.findIndex((b) => b.id === t.id) : i;
            const shift = was - i;
            const g = gain.get(t.id);
            return `<div class="cv-trow${t.place === 1 ? ' lead' : ''}" data-team="${t.color}" data-id="${t.id}" style="--p:${before ? was : i}; --rh:${rh}px">
              <span class="pos num">${t.place}</span><span class="strip"></span>
              <div class="who"><div class="who-top"><span class="name">${esc(t.name)}</span>${g ? `<span class="cv-delta num">+${g}</span>` : ''}${shift ? `<span class="cv-move${shift < 0 ? ' down' : ''}">${shift > 0 ? '▲' : '▼'} ${Math.abs(shift)}</span>` : ''}</div>
                <div class="bar"><i style="--w:${(t.total / max) * 100}%"></i></div></div>
              <span class="pts num" data-to="${t.total}" data-from="${t.total - (g ?? 0)}">${t.total - (g ?? 0)}</span>
            </div>`;
          }).join('')}</div>
        </div>
        <div class="cv-board-r">
          ${last ? `<article class="cv-card cv-in" data-notch="tabW:190;tabH:36;r:14;slant:20" style="--notch-fill: var(--surface)">
            <span class="eyebrow">${gameNo(cup, last)}</span><div class="t-h3">${esc(last.name)}</div>
            <div>${last.results.map((r) => { const t = team(r.teamId); return t ? `<div class="cv-last-row" data-team="${t.color}"><span class="p">${r.place}.</span><span class="tdot"></span><span>${esc(t.name)}</span><span class="num">${last.bonus ? '' : `+${r.points}`}</span></div>` : ''; }).join('')}</div>
            <span class="notch-tag">Gewertet</span></article>` : ''}
          ${next ? `<article class="cv-card cv-next cv-in" data-notch="tabW:190;tabH:36;r:14;slant:20" style="--notch-fill: var(--accent)">
            <span class="eyebrow">Als Nächstes · ${gameNo(cup, next)}</span>
            <div class="t-impact" data-fit style="--ts:${titleSize(next.name, [72, 60, 48, 40])}px">${esc(next.name)}</div>
            <span class="notch-tag">${next.bonus ? (next.tie ? 'Gleichstand' : 'Bonus') : esc(KIND_LABEL[next.kind])}</span></article>` : ''}
        </div>
      </div>`;
  }

  function vFinal() {
    const s = standings(cup);
    // Gleichstand an der Spitze: alle Ersten stehen gleich groß da (D-145)
    const champs = s.filter((t) => t.place === 1);
    if (!champs.length) return vTeams();
    const t = now();
    return `
      <div class="cv-final${champs.length > 1 ? ` tie${champs.length > 2 ? ' tie--many' : ''}` : ''}">
        <div class="cv-final-year num cv-in"><span class="t-serif">${t.getMonth() === 0 ? 'Frohes neues' : 'Silvester Cup'}</span>${t.getFullYear()}</div>
        <div class="cv-champs">${champs.map((champ) => `<div class="cv-champ cv-in" data-team="${champ.color}" data-notch="tabW:320;tabH:40;r:16;slant:22" style="--notch-fill: var(--surface)">
          <div class="laurel">${teamMark(champ)}</div>
          <div class="cv-champ-txt"><span class="eyebrow">Sieger Silvester Cup</span><b>${esc(champ.name)}</b></div>
          <span class="cv-champ-pts num">${champ.total}</span>
          <span class="notch-tag">${esc(champ.members.map((m) => m.name).join(' · ')) || 'Team'}</span>
        </div>`).join('')}</div>
        <div class="cv-final-rest cv-in">${s.slice(champs.length).map((t) => `<span data-team="${t.color}"><span class="tdot"></span>${t.place}. ${esc(t.name)} <span class="num">${t.total}</span></span>`).join('')}</div>
      </div>`;
  }

  const VIEWS = { teams: vTeams, intro: vIntro, game: vGame, board: vBoard, final: vFinal };

  // --- Laufende Anzeigen (Quiz-Timer, Time-Stop-Uhr) ------------------------
  let raf = 0;
  function tick() {
    raf = 0;
    if (!cup || root.hidden) return;
    const L = cup.live;
    if (L?.kind === 'quiz' && L.phase === 'countdown') {
      const el = $('cv-cd');
      const n = String(Math.max(1, Math.ceil((L.endsAt - serverNow()) / 1000)));
      if (el && el.textContent !== n) { el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      raf = requestAnimationFrame(tick);
    } else if (L?.kind === 'quiz' && (L.phase === 'question' || (L.phase === 'reveal' && !L.hold))) {
      // Frage: Restzeit; Auflösung: Zeit bis zur nächsten Frage
      const { frac, num } = quizLeft(L);
      const el = $('cv-left'), arc = $('cv-arc');
      if (el && el.textContent !== num) el.textContent = num;
      if (arc) arc.style.strokeDashoffset = String(100 - frac * 100);
      raf = requestAnimationFrame(tick);
    } else if (L?.kind === 'timestop' && L.phase === 'running' && L.startedAt) {
      const ms = Math.max(0, serverNow() - L.startedAt);
      const el = $('cv-ts-clock'), fill = $('cv-ts-fill');
      if (el) el.innerHTML = clockHtml(ms);
      if (fill) fill.style.setProperty('--w', `${Math.min(100, (ms / tsScale(L.target)) * 100)}%`);
      raf = requestAnimationFrame(tick);
    } else if ((L?.kind === 'clock' || L?.kind === 'guess') && L.from && curView === 'game') {
      const { ms, phase, running } = clockNow(L);
      const el = $('cv-ck'), fill = $('cv-ck-fill');
      if (!el) return;
      const html = durHtml(L, ms);
      if (el.dataset.t !== html) { el.dataset.t = html; el.innerHTML = html; }
      if (fill) fill.style.setProperty('--w', `${(ms / (L.seconds * 10)).toFixed(2)}%`);
      // Der Timer läuft hier ab, ohne Nachricht vom Server
      if (phase === 'over' && !el.closest('.over')) {
        el.closest('.cv-ts').classList.replace('running', 'over');
        root.querySelector('.cv-ts-state').textContent = CLOCK_STATE.over;
        if (L.kind === 'guess') for (const s of body.querySelectorAll('.cv-pt:not(.stopped) small')) s.textContent = 'kein Tipp';
      }
      if (running) raf = requestAnimationFrame(tick);
    } else if (L?.kind === 'quiz' && L.phase === 'reveal') {
      const el = $('cv-left'), arc = $('cv-arc');
      if (el) el.textContent = '';
      if (arc) arc.style.strokeDashoffset = '100';
    }
  }

  function afterRender(view, entered) {
    fitText(body);
    initNotches(body);
    if (view === 'board' && entered) {
      // Erst alter Stand, dann rücken die Zeilen an ihren neuen Platz und zählen hoch
      const rows = [...body.querySelectorAll('.cv-trow')];
      setTimeout(() => {
        rows.forEach((r, i) => {
          r.style.setProperty('--p', i);
          const pts = r.querySelector('.pts');
          countUp(pts, Number(pts.dataset.to), { from: Number(pts.dataset.from), dur: 1400 });
        });
      }, 900);
    } else if (view === 'board') {
      body.querySelectorAll('.cv-trow').forEach((r, i) => {
        r.style.setProperty('--p', i);
        const pts = r.querySelector('.pts');
        pts.textContent = Number(pts.dataset.to).toLocaleString('de-DE');
      });
    }
    if (view === 'final' && entered && !finalFired) {
      finalFired = true;
      fx.fireworks(14, 260);
      fwTimer = setTimeout(() => fx.fireworks(10, 200), 3400);
    }
    // Feuerwerk gehört nur zur Siegerehrung
    if (view !== 'final' && finalFired) { finalFired = false; clearTimeout(fwTimer); fx.clear(); }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  return {
    update(next) {
      cup = next;
      syncClock(cup);
      const show = !!(cup.on && cup.view && cup.view !== 'off');
      const wasShown = !root.hidden;
      root.hidden = !show;
      document.documentElement.classList.toggle('cup-show', show);
      if (!show) { sig = restSig = ''; sceneKey = ''; stepKey = ''; geo.update(null); finalFired = false; clearTimeout(fwTimer); fx.clear(); return; }
      const view = VIEWS[cup.view] ? cup.view : VIEW_GAME_FALLBACK;
      drawRound();
      drawClock();
      const s = JSON.stringify({ ...cup, serverNow: 0 });
      if (s === sig) return;
      sig = s;
      const L = cup.live;
      const rest = JSON.stringify({ ...cup, serverNow: 0, live: L?.kind === 'music' ? { ...L, points: 0 } : L });
      const same = rest === restSig;
      restSig = rest;
      if (same && body.querySelector('.cv-music')) { patchMusic(L); return; }
      curView = view;
      // Nachträge innerhalb eines Schritts (Team eingeloggt) ohne Animation
      const scene = [view, cup.current, currentGame(cup)?.done, !!geoLive()].join('|');
      const step = [L?.phase, L?.step, L?.idx, L?.playerId, L?.attemptId, L?.set, L?.kind === 'clock' ? Object.keys(L.times).length : ''].join('|');
      const newScene = scene !== sceneKey;
      const newStep = step !== stepKey;
      sceneKey = scene;
      stepKey = step;
      const paint = (morphed) => {
        body.classList.toggle('vt', morphed);
        body.classList.toggle('enter', newScene || (newStep && !morphed));
        body.innerHTML = VIEWS[curView]();
        geo.update(geoLive());
        afterRender(curView, newScene);
      };
      if ((newScene || (newStep && !geoLive())) && wasShown && canMorph()) morph(paint, newScene);
      else paint(false);
    },
  };
}
