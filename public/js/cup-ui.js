// Gemeinsame Bausteine des Silvester Cups (D-133) für TV, Dashboard und die
// Spielleitung: Team-Zeichen, Zahlenformat, Tabellenstand.

// Strich-Icons je Team-Farbe (1–6), im Kreis in der Teamfarbe
const ICONS = {
  1: '<path d="M8 4h8l-1.5 16h-5z"/><path d="M8.6 9h6.8M9.1 14h5.8"/>',
  2: '<path d="M4 20 9 7l8 8z"/><path d="M14 4l1 2M19 6l-2 1M18 10h2M12 3v1"/>',
  3: '<path d="M5 20V8l3-4 2 4h4l2-4 3 4v12z"/><path d="M9 13h.01M15 13h.01M10.5 16.5 12 17.5l1.5-1"/>',
  4: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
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

export const KIND_LABEL = { result: 'Ergebnis', quiz: 'Quiz', timestop: 'Time Stop' };
export const SCORING_LABEL = { place: 'Platzierung', high: 'Höher gewinnt', low: 'Weniger gewinnt' };

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
export const fmtNum = (n) => (n == null ? '' : nf.format(n));
// Sekunden mit zwei Nachkommastellen: 13,70
export const fmtSec = (ms) => (ms / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Zielzeit in ganzen Sekunden: 13
export const fmtTarget = (ms) => (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 });
export const pad2 = (n) => String(n).padStart(2, '0');

// Wert eines Ergebnisses mit Einheit („87 cm", „12.450 Punkte", „0,42 s")
export function fmtValue(game, value) {
  if (value == null) return '';
  return game.unit ? `${fmtNum(value)} ${game.unit}` : fmtNum(value);
}

// Tabellenstand: nach Gesamtpunkten, bei Gleichstand gleicher Platz
export function standings(cup) {
  const sorted = [...cup.teams].sort((a, b) => b.total - a.total || a.pos - b.pos);
  let place = 0;
  let prev = null;
  return sorted.map((t, i) => {
    if (t.total !== prev) place = i + 1;
    prev = t.total;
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
  return standings({ ...cup, teams: cup.teams.map((t) => ({ ...t, total: t.total - (gain.get(t.id) ?? 0) })) });
}

export const myTeam = (cup, playerId) => cup?.teams?.find((t) => t.members.some((m) => m.id === playerId)) ?? null;
export const currentGame = (cup) => cup?.games?.find((g) => g.id === cup.current) ?? null;

// Uhrversatz zum Server: laufende Zeiten (Time Stop, Quiz-Timer) rechnen
// alle Geräte gegen dieselbe Uhr
let offset = 0;
export function syncClock(cup) { if (cup?.serverNow) offset = cup.serverNow - Date.now(); }
export const serverNow = () => Date.now() + offset;
