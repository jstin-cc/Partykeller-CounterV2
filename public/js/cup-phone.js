import { teamMark, esc, ICON_OK, ICON_BAD, fmtSec, fmtTarget, standings, currentGame, myTeam, syncClock, serverNow, quizLeft, fitText, clockNow, fmtLeft, fmtNum } from './cup-ui.js';
import { authed } from './api.js';
import { initNotches, enter, leave, replay } from './lando.js';

// Silvester Cup am Handy (D-133): Team-Karte im Dashboard und zwei
// Vollbild-Einblendungen — Quiz-Antworten und der Tipp beim Schätzen für jedes
// Handy im Team, der Time-Stop-Knopf nur für die aufgerufene Person. Der Knopf zeigt bewusst
// keine laufende Zeit.

const KEYS = ['A', 'B', 'C', 'D'];

export function mountCupPhone({ slot, playerId, send }) {
  const card = document.createElement('article');
  card.className = 'cup-card';
  card.hidden = true;
  card.dataset.notch = 'tabW:150;tabH:34;r:16;slant:20';
  slot.append(card);

  const sheet = document.createElement('div');
  sheet.className = 'cup-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  document.body.append(sheet);

  let cup = null;
  let cardSig = '';
  let sheetSig = '';
  let sheetStep = '';
  let swapTimer = 0;
  let picked = null;        // { idx, a } eigene Quiz-Antwort
  let resend = false;       // nach einem Abriss: Antwort ohne Quittung nochmal schicken
  let pauseTimer = 0;
  let tsStart = null;       // performance.now() beim Start-Tipp
  let tsSent = false;
  let dismissed = null;     // Time-Stop-Ergebnis weggetippt (attemptId)
  let raf = 0;
  // Schätzen (D-164): Tipp des eigenen Teams, eigener Weg über REST, weil ihn
  // die anderen Teams nicht sehen dürfen
  const guess = { gameId: null, value: null, rev: null, open: false, closed: false, draft: null, note: '', bad: false, busy: false };

  // --- Team-Karte ---------------------------------------------------------
  function drawCard() {
    const team = cup?.on ? myTeam(cup, playerId) : null;
    if (!team) { card.hidden = true; cardSig = ''; return; }
    const table = standings(cup);
    const me = table.find((t) => t.id === team.id);
    const ahead = table[0].total - me.total;
    const cur = currentGame(cup);
    const tip = guessOpen() ? [guess.value, team.id in cup.live.locked] : null;
    const sig = JSON.stringify([team.name, team.color, me.place, me.total, ahead, cur?.name, cur?.done, tip]);
    card.hidden = false;
    if (sig === cardSig) return;
    cardSig = sig;
    card.dataset.team = team.color;
    card.innerHTML = `
      <div class="cup-card-top">
        <div><span class="eyebrow">Dein Team</span><h2 data-fit>${esc(team.name)}</h2></div>
        ${teamMark(team)}
      </div>
      <div class="cup-stats">
        <div><span class="eyebrow">Platz</span><span class="num">${me.place}</span></div>
        <div><span class="eyebrow">Punkte</span><span class="num">${me.total}</span></div>
        ${ahead > 0 ? `<div><span class="eyebrow">Rückstand</span><span class="num">${ahead}</span></div>` : ''}
      </div>
      ${tip ? `<button type="button" class="btn btn--lg btn--block cup-guess">${tip[1] ? `Euer Tipp: ${tip[0] === null ? '…' : fmtNum(tip[0])}` : 'Tipp abgeben'} <span class="i-arrow"></span></button>` : ''}
      <span class="notch-tag">${cur && !cur.done && !cur.hidden ? `Jetzt <span class="hl">${esc(cur.name)}</span>` : 'Silvester <span class="hl">Cup</span>'}</span>`;
    fitText(card);
    initNotches(card.parentElement);
  }

  card.addEventListener('click', (e) => {
    if (!e.target.closest('.cup-guess')) return;
    guess.open = true;
    guess.closed = false;
    drawSheet();
  });

  // --- Einblendungen ------------------------------------------------------
  // Blatt fährt ein und sinkt beim Schließen weg; ein neuer Schritt (Anlauf →
  // Frage → nächste Frage) lässt den Inhalt neu einsteigen, Nachträge im
  // selben Schritt (eingeloggt, Auflösung) nicht
  function hideSheet() {
    sheetSig = '';
    sheetStep = '';
    if (sheet.hidden) return;
    leave(sheet, () => {
      sheet.hidden = true;
      document.documentElement.classList.remove('cup-sheet-open');
    });
  }
  function showSheet(html, sig, step = sig) {
    const was = !sheet.hidden && !sheet.classList.contains('is-leaving');
    enter(sheet);
    document.documentElement.classList.add('cup-sheet-open');
    if (!was) replay(sheet, 'sh-enter');
    if (sig === sheetSig) return false;
    sheetSig = sig;
    sheet.innerHTML = html;
    if (was && step !== sheetStep) {
      clearTimeout(swapTimer);
      replay(sheet, 'sh-swap');
      swapTimer = setTimeout(() => sheet.classList.remove('sh-swap'), 800);
    }
    sheetStep = step;
    return true;
  }

  const head = (team, label) => `
    <div class="sh-head">
      <span class="wordmark"><span class="wm-top">Silvester</span><span class="wm-bottom">Cup</span></span>
      <span class="chip" data-team="${team.color}"><span class="tdot"></span>${esc(team.name)}</span>
    </div>
    <span class="eyebrow sh-eyebrow">${label}</span>`;

  function drawQuiz(team) {
    const L = cup.live;
    const reveal = L.phase === 'reveal';
    const locked = L.locked?.includes(team.id);
    const mine = picked && picked.idx === L.idx ? picked.a : null;
    const teamAnswer = reveal ? L.answers?.[team.id] : null;
    const chosen = teamAnswer ? teamAnswer.a : mine;
    const pts = teamAnswer?.points ?? 0;
    const status = locked ? (mine !== null ? 'Eingeloggt' : 'Dein Team hat geantwortet') : 'Antwort wählen';
    const right = teamAnswer && teamAnswer.a === L.ok;
    const verdict = !reveal ? '' : `<div class="sh-verdict ${right ? 'right' : teamAnswer ? 'wrong' : 'none'}">
      <span class="vt-l">${right ? ICON_OK : teamAnswer ? ICON_BAD : ''}${right ? 'Richtig' : teamAnswer ? 'Falsch' : 'Keine Antwort'}</span>
      <span class="num">${right ? `+${pts}` : ''}</span></div>`;
    const sig = JSON.stringify(['q', L.idx, L.phase, locked, chosen, pts]);
    const changed = showSheet(`
      ${head(team, `Quiz · Frage ${L.idx + 1} von ${L.count}`)}
      <div class="sh-timer"><span class="bar"><i id="sh-bar"></i></span><span class="num" id="sh-left"></span></div>
      <h2 class="sh-q">${esc(L.q)}</h2>
      <div class="sh-answers${locked || reveal ? ' locked' : ''}${reveal ? ' reveal' : ''}" data-team="${team.color}">${L.a.map((txt, i) => `
        <button type="button" class="sh-ans${chosen === i ? ' on' : ''}${reveal && i === L.ok ? ' ok' : ''}${reveal && chosen === i && i !== L.ok ? ' bad' : ''}" data-a="${i}"><span class="key">${reveal && i === L.ok ? ICON_OK : reveal && chosen === i ? ICON_BAD : KEYS[i]}</span>${esc(txt)}</button>`).join('')}</div>
      ${verdict || `<div class="sh-status"><span class="eyebrow">${status}</span></div>`}`, sig, `q:${L.idx}`);
    if (changed) {
      sheet.querySelector('.sh-answers').addEventListener('click', (e) => {
        const b = e.target.closest('.sh-ans');
        if (!b || cup.live?.phase !== 'question' || cup.live.locked?.includes(team.id)) return;
        picked = { idx: cup.live.idx, a: Number(b.dataset.a) };
        send({ type: 'cupQuizAnswer', a: picked.a, ref: 'quiz' });
        sheet.querySelector('.sh-answers').classList.add('locked');
        b.classList.add('on');
      });
    }
  }

  function drawCountdown(team) {
    const L = cup.live;
    picked = null;   // neuer Lauf, gleiche Fragennummer: alte Antwort vergessen
    showSheet(`
      ${head(team, L.idx ? `Quiz · weiter mit Frage ${L.idx + 1}` : 'Quiz')}
      <div class="sh-cd"><span class="eyebrow">Gleich geht es los</span><span class="num" id="sh-cd"></span></div>`, JSON.stringify(['cd', L.idx, L.endsAt]), `cd:${L.idx}`);
  }

  function drawTimestop(team) {
    const L = cup.live;
    const last = L.phase === 'stopped' ? L.attempts.find((a) => a.id === L.attemptId) : null;
    const diff = last ? last.ms - last.target : null;
    const sig = JSON.stringify(['ts', L.phase, L.target, L.attemptId]);
    const btn = L.phase === 'ready' ? '<button type="button" class="ts-btn" id="ts-btn">Start</button>'
      : L.phase === 'running' ? '<button type="button" class="ts-btn stop" id="ts-btn">Stopp</button>' : '';
    const changed = showSheet(`
      ${head(team, 'Time Stop · du bist dran')}
      <div class="ts-target"><span class="eyebrow">Ziel</span><span class="num">${fmtTarget(L.target)} s</span></div>
      ${btn}
      ${last ? `<div class="ts-result"><span class="eyebrow">Gestoppt</span><div class="num">${fmtSec(last.ms)} s</div>
        <span class="chip chip--accent num">${diff >= 0 ? '+' : '−'}${fmtSec(Math.abs(diff))} s</span></div>
        <button type="button" class="btn btn--lg btn--block" id="ts-done" style="margin-top:auto">Fertig</button>` : ''}`, sig, `ts:${L.playerId}`);
    if (!changed) return;
    tsSent = false;
    const b = sheet.querySelector('#ts-btn');
    // pointerdown statt click: zählt beim Berühren, nicht beim Loslassen
    b?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (tsSent) return;
      tsSent = true;
      if (cup.live.phase === 'ready') {
        tsStart = performance.now();
        send({ type: 'cupTsStart' });
        b.textContent = 'Stopp';
        b.classList.add('stop');
        tsSent = false;
        b.dataset.state = 'running';
      } else {
        const ms = tsStart !== null ? performance.now() - tsStart : serverNow() - (cup.live.startedAt ?? serverNow());
        send({ type: 'cupTsStop', ms });
        b.disabled = true;
        tsStart = null;
      }
    });
    sheet.querySelector('#ts-done')?.addEventListener('click', () => { dismissed = L.attemptId; hideSheet(); });
  }

  // --- Schätzen -----------------------------------------------------------
  // Offen, solange die Zeit läuft (auch in der Pause) und nichts aufgelöst ist
  function guessOpen() {
    const L = cup?.on ? cup.live : null;
    if (L?.kind !== 'guess' || L.step || currentGame(cup)?.done) return false;
    const { phase } = clockNow(L);
    return phase === 'running' || phase === 'paused';
  }
  // Stand des eigenen Teams nachziehen: neues Spiel, Tipp von einem anderen Handy
  function syncGuess() {
    const L = cup?.on && cup.live?.kind === 'guess' ? cup.live : null;
    const team = L && myTeam(cup, playerId);
    if (!team) { guess.gameId = null; return; }
    if (guess.gameId !== L.gameId || L.phase === 'idle') {
      Object.assign(guess, { gameId: L.gameId, value: null, rev: null, open: false, closed: false, draft: null, note: '', bad: false });
    }
    const rev = L.locked[team.id] ?? null;
    if (rev === guess.rev) return;
    guess.rev = rev;
    if (rev === null) { guess.value = null; return; }
    authed('/api/cup-guess').then(({ value }) => {
      if (guess.rev !== rev || value === null) return;
      if (guess.value !== value) guess.note = '';
      guess.value = value;
      drawCard();
      drawSheet();
    }).catch(() => { if (guess.rev === rev) guess.rev = undefined; });   // beim nächsten Stand nochmal
  }
  async function sendGuess() {
    const inp = sheet.querySelector('#gs-in');
    const value = Number(inp.value.replace(/[\s.]/g, ''));
    const note = (txt, bad) => { guess.note = txt; guess.bad = bad; drawGuessState(); };
    if (!inp.value.trim() || !Number.isInteger(value) || value < 1 || value > 999999) { note('Bitte eine ganze Zahl eingeben', true); inp.focus(); return; }
    if (guess.busy) return;
    guess.busy = true;
    note('Wird geschickt …', false);
    try {
      guess.value = (await authed('/api/cup-guess', { value })).value;
      guess.draft = null;
      inp.value = '';
      inp.blur();
      note('Gespeichert', false);
    } catch (err) {
      note(err.status ? err.message : 'Keine Verbindung, bitte nochmal', true);
    } finally {
      guess.busy = false;
      drawGuessState();
      drawCard();
    }
  }
  function drawGuess(team) {
    const L = cup.live;
    const changed = showSheet(`
      ${head(team, esc(currentGame(cup).name))}
      <div class="sh-timer"><span class="bar"><i id="sh-bar"></i></span><span class="num" id="sh-left"></span></div>
      <h2 class="sh-q">Wie viele sind drin?</h2>
      <form class="gs-form" novalidate>
        <input id="gs-in" class="field num" inputmode="numeric" pattern="[0-9]*" maxlength="7" autocomplete="off" enterkeyhint="send" aria-label="Eure Zahl" placeholder="Zahl">
        <button type="submit" class="btn btn--lg btn--block" id="gs-send"></button>
      </form>
      <p class="gs-note" id="gs-note" role="status"></p>
      <div class="gs-own" id="gs-own" data-team="${team.color}"></div>
      <button type="button" class="btn btn--lg btn--block btn--ghost" id="gs-close">Zurück zum Zähler</button>`, JSON.stringify(['gs', L.gameId, team.id, team.name, team.color]));
    if (changed) {
      const inp = sheet.querySelector('#gs-in');
      inp.value = guess.draft ?? '';
      inp.addEventListener('input', () => { guess.draft = inp.value; guess.note = ''; drawGuessState(); });
      sheet.querySelector('.gs-form').addEventListener('submit', (e) => { e.preventDefault(); sendGuess(); });
      sheet.querySelector('#gs-close').addEventListener('click', () => { inp.blur(); guess.open = false; guess.closed = true; hideSheet(); });
    }
    drawGuessState();
  }
  // Nur Texte tauschen: Wer gerade tippt, behält Feld und Tastatur
  function drawGuessState() {
    const own = sheet.querySelector('#gs-own');
    if (!own) return;
    const has = guess.value !== null;
    own.hidden = !has;
    if (has) own.innerHTML = `<span class="eyebrow">Euer Tipp</span><span class="num">${fmtNum(guess.value)}</span>`;
    sheet.querySelector('#gs-send').textContent = has ? 'Tipp ändern' : 'Tipp abgeben';
    sheet.querySelector('#gs-send').disabled = guess.busy;
    const note = sheet.querySelector('#gs-note');
    note.textContent = guess.note || 'Ein Tipp je Team. Ändern geht, bis die Zeit um ist.';
    note.classList.toggle('bad', !!guess.note && guess.bad);
    drawGuessTime();
  }
  function drawGuessTime() {
    const L = cup?.live;
    if (L?.kind !== 'guess' || sheet.hidden) return;
    const { ms } = clockNow(L);
    sheet.querySelector('#sh-bar')?.style.setProperty('--w', `${ms / (L.seconds * 10)}%`);
    const num = sheet.querySelector('#sh-left');
    if (num) num.textContent = fmtLeft(ms);
  }
  // Der Timer läuft hier ab, ohne Nachricht vom Server
  let wasOpen = false;
  setInterval(() => {
    if (cup?.live?.kind !== 'guess') { wasOpen = false; return; }
    const open = guessOpen();
    if (open) drawGuessTime();
    if (wasOpen && !open) { drawCard(); drawSheet(); }
    wasOpen = open;
  }, 250);

  function drawSheet() {
    const team = cup?.on ? myTeam(cup, playerId) : null;
    const L = cup?.live;
    // Beim Start geht das Blatt von selbst auf, danach nur noch über die Karte;
    // der Zähler bleibt frei (D-145)
    if (team && guessOpen() && (guess.open || (!guess.closed && !(team.id in L.locked)))) {
      guess.open = true;
      drawGuess(team);
      return;
    }
    if (team && L?.kind === 'quiz' && L.phase === 'countdown') { drawCountdown(team); tickSoon(); return; }
    // Pause (D-145): die Auflösung bleibt nur ihre 8 s stehen, dann gibt das
    // Blatt den Zähler wieder frei, bis es weitergeht
    clearTimeout(pauseTimer);
    const left = L?.kind === 'quiz' && L.phase === 'reveal' && L.hold ? L.endsAt - serverNow() : null;
    if (left > 0) pauseTimer = setTimeout(drawSheet, left + 50);
    if (team && L?.kind === 'quiz' && (L.phase === 'question' || (L.phase === 'reveal' && (left === null || left > 0)))) {
      drawQuiz(team); tickSoon(); return;
    }
    if (team && L?.kind === 'timestop' && L.playerId === playerId && L.phase !== 'idle'
      && !(L.phase === 'stopped' && dismissed === L.attemptId)) { drawTimestop(team); return; }
    hideSheet();
  }

  function tick() {
    raf = 0;
    const L = cup?.live;
    if (sheet.hidden || L?.kind !== 'quiz') return;
    if (L.phase === 'countdown') {
      const el = sheet.querySelector('#sh-cd');
      const n = String(Math.max(1, Math.ceil((L.endsAt - serverNow()) / 1000)));
      if (el && el.textContent !== n) { el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      raf = requestAnimationFrame(tick);
      return;
    }
    const bar = sheet.querySelector('#sh-bar'), num = sheet.querySelector('#sh-left');
    const q = L.phase === 'question' ? quizLeft(L) : { frac: 0, num: '' };
    if (bar) bar.style.setProperty('--w', `${q.frac * 100}%`);
    if (num && num.textContent !== q.num) num.textContent = q.num;
    if (L.phase === 'question') raf = requestAnimationFrame(tick);
  }
  const tickSoon = () => { if (!raf) raf = requestAnimationFrame(tick); };

  return {
    update(next) {
      cup = next;
      syncClock(cup);
      const L = cup.live;
      const team = myTeam(cup, playerId);
      if (resend && team && picked && L?.phase === 'question' && L.idx === picked.idx && !L.locked?.includes(team.id)) {
        send({ type: 'cupQuizAnswer', a: picked.a, ref: 'quiz' });
      }
      resend = false;
      syncGuess();
      drawCard();
      drawSheet();
    },
    disconnected() { resend = true; },
    // Antwort abgelehnt (jemand aus dem Team war schneller): nicht als eigene zeigen
    rejected() { picked = null; sheetSig = ''; if (cup) drawSheet(); },
  };
}
