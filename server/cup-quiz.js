import fs from 'node:fs';
import path from 'node:path';
import { setIds } from './cup-config.js';

// Fragen fürs Cup-Quiz (D-133). Im Repo liegt nur der Probesatz — dieselben
// Wegwerf-Fragen wie im Probelauf (docs/inspiration/quiz-probelauf.html).
// Die echten Sätze liegen geheim in data/cup-quiz.json (gitignored) und
// werden bei jedem Zugriff frisch gelesen, ohne Neustart; bearbeiten lassen
// sie sich auf der Seite „Spiele einrichten“ (cup-config.js) oder von Hand. Ein laufendes Quiz behält seinen Satz (cup.js).
//
// Format data/cup-quiz.json:
//   { "sets": [ { "name": "Satz A", "questions": [
//       { "q": "Frage?", "a": ["A", "B", "C", "D"], "ok": 2 } ] } ] }

const PROBE = {
  id: 'probe',
  name: 'Probe',
  questions: [
    { q: 'Wie viele Bundesländer hat Deutschland?', a: ['14', '15', '16', '17'], ok: 2 },
    { q: 'Wie heißt die Hauptstadt von Australien?', a: ['Sydney', 'Canberra', 'Melbourne', 'Perth'], ok: 1 },
    { q: 'Wie hoch ist die Zugspitze?', a: ['2.462 m', '3.262 m', '3.798 m', '2.962 m'], ok: 3 },
    { q: 'Welcher Planet ist der Sonne am nächsten?', a: ['Merkur', 'Venus', 'Mars', 'Erde'], ok: 0 },
    { q: 'In welchem Jahr fiel die Berliner Mauer?', a: ['1987', '1990', '1989', '1991'], ok: 2 },
    { q: 'Wie heißt die Hauptstadt der Mongolei?', a: ['Astana', 'Ulaanbaatar', 'Bischkek', 'Taschkent'], ok: 1 },
    { q: 'In welcher Stadt steht der Schiefe Turm?', a: ['Florenz', 'Rom', 'Neapel', 'Pisa'], ok: 3 },
    { q: 'Wer malte „Die Sternennacht“?', a: ['Vincent van Gogh', 'Claude Monet', 'Pablo Picasso', 'Edvard Munch'], ok: 0 },
    { q: 'Wie viele Tasten hat ein normales Klavier?', a: ['76', '96', '88', '108'], ok: 2 },
    { q: 'Wie lange dauert ein Fußballspiel ohne Nachspielzeit?', a: ['80 Minuten', '90 Minuten', '100 Minuten', '120 Minuten'], ok: 1 },
    { q: 'Wie viele Knochen hat ein erwachsener Mensch ungefähr?', a: ['106', '306', '406', '206'], ok: 3 },
    { q: 'Welches Element hat das chemische Zeichen W?', a: ['Wolfram', 'Wismut', 'Vanadium', 'Wasserstoff'], ok: 0 },
    { q: 'Welches Element hat das chemische Zeichen O?', a: ['Gold', 'Stickstoff', 'Sauerstoff', 'Osmium'], ok: 2 },
    { q: 'Welcher Komponist wurde in Bonn geboren?', a: ['Mozart', 'Beethoven', 'Bach', 'Brahms'], ok: 1 },
    { q: 'Wie viele Herzen hat ein Oktopus?', a: ['1', '2', '4', '3'], ok: 3 },
  ],
};

const validQuestion = (x) => x && typeof x.q === 'string' && x.q.trim().length > 0 && x.q.length <= 200
  && Array.isArray(x.a) && x.a.length === 4 && x.a.every((s) => typeof s === 'string' && s.trim() && s.length <= 60)
  && Number.isInteger(x.ok) && x.ok >= 0 && x.ok < 4;

// Alle Sätze: Probe plus die aus der Datei. Unvollständige Fragen fallen raus,
// `bad` zählt sie je Satz; eine kaputte Datei meldet sich einmal im Log und
// steht als `broken` am Ergebnis (D-145).
export function quizSets(dataDir) {
  const file = path.join(dataDir, 'cup-quiz.json');
  const sets = [PROBE];
  sets.broken = false;
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return sets; }
  try {
    const data = JSON.parse(raw.replace(/^\uFEFF/, ''));
    if (!Array.isArray(data?.sets)) throw new Error('„sets“ fehlt');
    const ids = setIds(data.sets);
    data.sets.forEach((s, i) => {
      const all = Array.isArray(s?.questions) ? s.questions : [];
      const questions = all.filter(validQuestion);
      const name = typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 30) : `Satz ${i + 1}`;
      sets.push({ id: ids[i], name, questions, bad: all.length - questions.length });
    });
  } catch (err) {
    sets.broken = true;
    if (!quizSets.warned) console.warn(`cup-quiz.json lässt sich nicht lesen: ${err.message}`);
    quizSets.warned = true;
  }
  return sets;
}
