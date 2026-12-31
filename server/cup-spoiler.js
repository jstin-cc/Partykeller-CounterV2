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
