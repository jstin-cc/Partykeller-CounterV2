import { quizSets } from './cup-quiz.js';
import { geoPlaces } from './cup-geo.js';

// Spoilerschutz (D-165): Stand von „Spiele einrichten“ ohne Spielinhalte, so
// wie ihn die Seite beim Öffnen bekommt. Bewusst eine Liste dessen, was hinaus
// darf: Ein neues Feld bleibt geheim, bis es hier dazukommt. Auch Namen von
// Spielen und Fragensätzen fehlen, sie können schon verraten, worum es geht.
export function hideSolutions(dataDir, { quiz, geo, plan }) {
  const ready = new Map(quizSets(dataDir).map((s) => [s.id, s.questions.length]));
  const places = geoPlaces(dataDir);
  return {
    hidden: true,
    quiz: {
      broken: quiz.broken,
      sets: quiz.sets.map((s) => ({
        count: s.questions.length, open: s.questions.length - (ready.get(s.id) ?? 0), used: quiz.used.includes(s.id),
      })),
    },
    geo: { broken: geo.broken, count: geo.places.length, open: geo.places.length - (places.probe ? 0 : places.places.length) },
    plan: plan.map((g) => ({ kind: g.kind, done: g.done, bonus: g.bonus, ...(g.kind === 'guess' ? { ready: g.answer != null } : {}) })),
  };
}

// Stand für Handys und Spielleitung bei eingeschaltetem Schutz (D-166): Von
// Spielen, die noch nicht angesagt sind, gehen nur Art und Reihenfolge hinaus.
// Offen ist ein Spiel, sobald es angesagt, gestartet oder gewertet ist. Der Fernseher selbst bekommt den vollen Stand.
export function hideGames(cup) {
  if (!cup.on) return cup;
  const L = cup.live;
  const started = !!L && ((L.phase ?? 'idle') !== 'idle' || L.asked > 0 || L.attempts?.length > 0
    || [L.times, L.locked, L.ranks].some((x) => x && Object.keys(x).length > 0) || Object.values(L.points ?? {}).some((n) => n > 0));
  const open = (g) => g.done || g.announced || (g.id === cup.current && (started || cup.view === 'intro' || cup.view === 'game'));
  const cover = (g) => (open(g) ? g : {
    id: g.id, pos: g.pos, kind: g.kind, hidden: true, done: false, doneAt: null, results: [],
    ...('ready' in g ? { ready: g.ready } : {}), ...(g.bonus ? { bonus: true, teams: g.teams, tie: g.tie } : {}),
  });
  const cur = cup.games.find((g) => g.id === cup.current);
  const setNo = (id) => cup.quizSets.findIndex((s) => s.id === id) + 1;
  const live = !cur || !open(cur) ? null : L?.setName ? { ...L, setName: `Fragensatz ${setNo(cur.quizSet)}` } : L;
  return {
    ...cup, live, games: cup.games.map(cover), spare: cup.spare.map(cover),
    quizSets: cup.quizSets.map((s, i) => ({ id: s.id, name: `Fragensatz ${i + 1}`, count: s.count, bad: s.bad })),
  };
}
