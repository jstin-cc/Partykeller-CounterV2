// Gemeinsame Bausteine des Silvester Cups (D-133) für TV, Dashboard und die
// Spielleitung: Team-Zeichen, Zahlenformat, Tabellenstand.

// Strich-Icons je Team-Farbe (1–6), im Kreis in der Teamfarbe. Für die
// kräftige Linie (D-140) mit wenig Details: ein Schaumrand, zwei Funken, kürzere Strahlen,
// Katze ohne Mund.
const ICONS = {
  1: '<path d="M7.5 3.5h9l-1.6 17h-5.8z"/><path d="M8.2 9.5h7.6"/>',
  2: '<path d="M4 20 9 7l8 8z"/><path d="M14.5 3.5l.8 2.2M20.5 9.5h-2.2"/>',
  3: '<path d="M5 20V8l3-4 2 4h4l2-4 3 4v12z"/><path d="M9.5 13.5h.01M14.5 13.5h.01"/>',
  4: '<path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  5: '<path d="M12 3c3 2 5 6 5 10l-2 3H9l-2-3c0-4 2-8 5-10z"/><path d="M9 16l-2 4M15 16l2 4M12 9h.01"/>',
  6: '<path d="M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10"/>',
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function teamMark(team, cls = '') {
  return `<span class="tmark ${cls}" data-team="${team.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[team.color] ?? ICONS[1]}</svg></span>`;
}

// Haken und Kreuz für die Quiz-Auflösung (Strichstärke über CSS .vk)
export const ICON_OK = '<svg class="vk" viewBox="0 0 24 24" aria-label="Richtig"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
export const ICON_BAD = '<svg class="vk" viewBox="0 0 24 24" aria-label="Falsch"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';

export const KIND_LABEL = { result: 'Ergebnis', quiz: 'Quiz', timestop: 'Time Stop', geo: 'Geo Guesser', music: 'Musik', guess: 'Schätzen' };
// Diese Arten wertet die Spielleitung von Hand, die anderen rechnen selbst
export const byHand = (g) => g.kind === 'result' || g.kind === 'geo' || g.kind === 'music';
export const SCORING_LABEL = { place: 'Platzierung', high: 'Höher gewinnt', low: 'Weniger gewinnt' };

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
export const fmtNum = (n) => (n == null ? '' : nf.format(n));
// Sekunden mit zwei Nachkommastellen: 13,70
export const fmtSec = (ms) => (ms / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Zielzeit in ganzen Sekunden: 13
export const fmtTarget = (ms) => (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 });
export const pad2 = (n) => String(n).padStart(2, '0');

// Uhren der Ergebnis-Spiele (D-154)
export const CLOCK_LABEL = { none: 'Keine Uhr', down: 'Timer', watch: 'Stoppuhr', person: 'Stoppuhr je Person', teams: 'Stoppuhr je Team' };
// Spiel, dessen Ergebnis eine gestoppte Zeit ist (gespeichert in Sekunden)
export const isTimed = (g) => g.kind === 'result' && g.scoring !== 'place' && (g.clock === 'person' || g.clock === 'teams');
// Dauer als 1:23,45
export function fmtDur(ms) {
  const cs = Math.round(ms / 10);
  return `${Math.floor(cs / 6000)}:${pad2(Math.floor(cs / 100) % 60)},${pad2(cs % 100)}`;
}
// Eingetippte Zeit in Sekunden: „1:23,45“ oder „83,45“, sonst NaN
export function parseDur(txt) {
  const m = /^\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(txt);
  return m ? Math.round((Number(m[1] ?? 0) * 60 + Number(m[2].replace(',', '.'))) * 100) / 100 : NaN;
}
// Rest eines Timers als 9:59
export function fmtLeft(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
}
// Was die Uhr gerade zeigt. Timer: Rest, gestoppte Teams: die längste Zeit
export function clockNow(L) {
  const run = L.base + (L.from ? Math.max(0, serverNow() - L.from) : 0);
  if (L.mode === 'down') {
    const left = Math.max(0, L.seconds * 1000 - run);
    return { ms: left, phase: left ? L.phase : 'over', running: !!L.from && left > 0 };
  }
  if (L.mode === 'teams' && L.phase === 'stopped') return { ms: Math.max(...L.teams.map((id) => L.times[id] ?? 0)), phase: L.phase, running: false };
  return { ms: run, phase: L.phase, running: !!L.from };
}

// Wert eines Ergebnisses mit Einheit („87 cm", „12.450 Punkte", „0,42 s")
export function fmtValue(game, value) {
  if (value == null) return '';
  if (isTimed(game)) return fmtDur(value * 1000);
  return game.unit ? `${fmtNum(value)} ${game.unit}` : fmtNum(value);
}

// Wann jedes Team seinen Punktestand erreicht hat (doneAt des Spiels, das
// zuletzt Punkte brachte); skip: dieses Spiel nicht mitrechnen
function reachedAt(cup, skip) {
  const at = new Map();
  for (const g of cup.games.filter((x) => x.done && x.id !== skip).sort((a, b) => a.doneAt - b.doneAt)) {
    for (const r of g.results) if (r.points) at.set(r.teamId, g.doneAt);
  }
  return at;
}

// Tabellenstand: nach Gesamtpunkten, bei Gleichstand gleicher Platz; vorne
// steht, wer den Stand zuerst erreicht hat (der Aufholende überholt nicht).
// Ein gewertetes Bonusspiel entscheidet den Gleichstand an der Spitze (D-151),
// ohne Gleichstand gespielt den auf den Plätzen dahinter (D-163).
export function standings(cup, skip = null) {
  const at = reachedAt(cup, skip);
  const bonus = cup.games.find((g) => g.bonus && g.done && g.id !== skip);
  const bp = new Map((bonus?.results ?? []).map((r) => [r.teamId, r.place]));
  const rank = (t) => bp.get(t.id) ?? 0;
  const sorted = [...cup.teams].sort((a, b) => b.total - a.total || rank(a) - rank(b)
    || (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0) || a.pos - b.pos);
  let place = 0;
  let prev = null;
  return sorted.map((t, i) => {
    const key = `${t.total}|${rank(t)}`;
    if (key !== prev) place = i + 1;
    prev = key;
    return { ...t, place };
  });
}

// Zuletzt gewertetes Spiel (für Zuwachs und Platzwechsel)
export function lastDone(cup) {
  return cup.games.filter((g) => g.done).sort((a, b) => b.doneAt - a.doneAt)[0] ?? null;
}

// Stand vor dem letzten Spiel (Platzwechsel auf dem TV)
export function standingsBefore(cup) {
  const last = lastDone(cup);
  if (!last) return null;
  const gain = new Map(last.results.map((r) => [r.teamId, r.points]));
  return standings({ ...cup, teams: cup.teams.map((t) => ({ ...t, total: t.total - (gain.get(t.id) ?? 0) })) }, last.id);
}

// Große Titel ohne Wortbruch („TURMBA / U“): Elemente mit data-fit
// schrumpfen, bis das längste Wort in ihre Breite passt (Zeilenumbruch nur
// zwischen Wörtern, CSS [data-fit] in cup.css)
export function fitText(root) {
  for (const el of root.querySelectorAll('[data-fit]')) {
    el.style.fontSize = '';
    if (!el.clientWidth) continue;
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = size * 0.35;
    while (el.scrollWidth > el.clientWidth + 1 && size > min) {
      size *= 0.95;
      el.style.fontSize = `${size}px`;
    }
  }
}

// „Spiel 3“ bzw. „Bonus“; das Bonusspiel zählt nicht als eigene Nummer
export const gameNo = (cup, g) => (g?.bonus ? 'Bonus' : `Spiel ${cup.games.indexOf(g) + 1}`);
export const gameCount = (cup) => cup.games.filter((g) => !g.bonus).length;
export const gameOf = (cup, g) => (g?.bonus ? 'Bonus' : `${gameNo(cup, g)} von ${gameCount(cup)}`);
// Teams, die mitspielen: beim Bonus nur die im Gleichstand, ohne Gleichstand alle
export const teamsIn = (cup, g) => (g?.bonus ? cup.teams.filter((t) => g.teams.includes(t.id)) : cup.teams);

// Alle Spiele gewertet: aus dem Zwischenstand wird der Endstand
export const allDone = (cup) => cup.games.length > 0 && cup.games.every((g) => g.done);

// Restzeit der offenen Quizfrage als Anteil (Ring, Balken) und Zahl. Haben
// alle Teams geantwortet, springt die Uhr nicht auf 1: die Zahl verschwindet
// und der Ring schließt sich vom Stand davor schnell (0,45 s).
export function quizLeft(L) {
  const total = L.phase === 'question' ? L.seconds : L.revealSeconds;
  const left = Math.max(0, (L.endsAt - serverNow()) / 1000);
  if (L.phase === 'question' && L.allIn) {
    const p = Math.min(1, Math.max(0, (serverNow() - L.allIn.at) / 450));
    return { frac: L.allIn.frac * (1 - p) ** 2, num: '' };
  }
  return { frac: Math.min(1, left / total), num: String(Math.ceil(left)) };
}

export const myTeam = (cup, playerId) => cup?.teams?.find((t) => t.members.some((m) => m.id === playerId)) ?? null;
export const currentGame = (cup) => cup?.games?.find((g) => g.id === cup.current) ?? null;

// Uhrversatz zum Server: laufende Zeiten (Time Stop, Quiz-Timer) rechnen
// alle Geräte gegen dieselbe Uhr
let offset = 0;
export function syncClock(cup) { if (cup?.serverNow) offset = cup.serverNow - Date.now(); }
export const serverNow = () => Date.now() + offset;
