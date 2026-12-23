// Prüfungen der Spielleitung im Silvester Cup (D-146): Vorschau vor dem
// Werten und Startcheck vor dem ersten Spiel. Reine Funktionen ohne DOM,
// getestet in test/cup-check.test.js.

// Plätze mit Gleichstand (1, 1, 3), genau wie placesFrom in server/cup.js
function ranked(entries, dir) {
  const sorted = [...entries].sort((a, b) => (dir === 'low' ? a.value - b.value : b.value - a.value));
  let place = 0;
  return sorted.map((e, i) => {
    if (i === 0 || e.value !== sorted[i - 1].value) place = i + 1;
    return { ...e, place };
  });
}

// Eingetragenes eines Ergebnis-Spiels lesen: { entries } oder { error }.
// draft: Map(teamId -> Platz bzw. Text aus dem Feld)
export function readDraft(cup, g, draft) {
  const entries = [];
  for (const t of cup.teams) {
    const raw = String(draft.get(t.id) ?? '').trim();
    if (!raw) continue;
    const n = Number(raw.replace(',', '.'));
    if (!Number.isFinite(n) || Math.abs(n) >= 1e9) return { error: `Ungültiger Wert bei ${t.name}` };
    entries.push(g.scoring === 'place' ? { teamId: t.id, place: n } : { teamId: t.id, value: n });
  }
  if (!entries.length) return { error: 'Noch nichts eingetragen' };
  if (g.scoring === 'place') {
    // Vor Platz 3 müssen zwei Teams stehen, sonst wurde ein Platz vergessen
    const places = entries.map((e) => e.place).sort((a, b) => a - b);
    for (const p of places) {
      if (places.filter((x) => x < p).length >= p - 1) continue;
      let gap = 1;
      while (places.includes(gap)) gap += 1;
      return { error: `Platz ${gap} fehlt` };
    }
  }
  return { entries };
}

// So würde das Spiel gewertet: { rows, missing } oder { error }
export function previewResult(cup, g, draft) {
  const L = cup.live?.gameId === g.id ? cup.live : null;
  const playing = cup.teams.filter((t) => t.members.length);
  let rows;
  let expected = cup.teams;
  if (g.kind === 'result') {
    const { entries, error } = readDraft(cup, g, draft);
    if (error) return { error };
    rows = g.scoring === 'place'
      ? entries.map((e) => ({ ...e, value: null })).sort((a, b) => a.place - b.place)
      : ranked(entries, g.scoring);
  } else if (g.kind === 'quiz') {
    expected = playing;
    rows = ranked(cup.teams.filter((t) => t.members.length || L?.scores[t.id] != null)
      .map((t) => ({ teamId: t.id, value: L?.scores[t.id] ?? 0 })), 'high');
  } else {
    expected = playing;
    const by = new Map();
    for (const a of L?.attempts ?? []) by.set(a.teamId, [...(by.get(a.teamId) ?? []), Math.abs(a.ms - a.target)]);
    rows = ranked([...by].map(([teamId, d]) => ({ teamId, value: Math.round(d.reduce((s, x) => s + x, 0) / d.length) / 1000 })), 'low');
  }
  const seen = new Set(rows.map((r) => r.teamId));
  return {
    rows: rows.map((r) => ({ ...r, points: cup.points[r.place - 1] ?? 0 })),
    missing: expected.filter((t) => !seen.has(t.id)).map((t) => t.id),
  };
}

// Vor dem ersten Spiel: noch nichts gewertet, gefragt oder gestoppt
export const beforeStart = (cup) => !cup.games.some((g) => g.done)
  && !cup.live?.asked && !cup.live?.attempts?.length
  && (cup.live?.phase ?? 'idle') === 'idle'
  && cup.view !== 'intro' && cup.view !== 'game';

// Punkte des Startchecks: level 'ok' | 'warn' | 'bad', tab = dort beheben
export function startChecks(cup, players, tvUrl) {
  const out = [{
    key: 'tv', label: 'Fernseher', level: cup.tv ? 'ok' : 'bad',
    text: cup.tv ? 'Verbunden' : `Nicht verbunden\n${tvUrl}`,
  }];

  const empty = cup.teams.filter((t) => !t.members.length).map((t) => t.name);
  const inTeam = new Set(cup.teams.flatMap((t) => t.members.map((m) => m.id)));
  const free = players.filter((p) => !p.hidden && !inTeam.has(p.id)).map((p) => p.name);
  const short = free.length > 4 ? `${free.slice(0, 3).join(', ')} +${free.length - 3}` : free.join(', ');
  out.push({
    key: 'teams', label: 'Teams', tab: 'teams', level: empty.length ? 'bad' : free.length ? 'warn' : 'ok',
    text: empty.length ? `Niemand in ${empty.join(', ')}` : free.length ? `Ohne Team: ${short}` : 'Alle zugeteilt',
  });

  if (!cup.games.length) out.push({ key: 'plan', label: 'Spielplan', tab: 'plan', level: 'bad', text: 'Kein Spiel' });
  for (const g of cup.games.filter((x) => x.kind === 'quiz')) {
    const set = cup.quizSets.find((s) => s.id === g.quizSet);
    const [level, text] = !set || !set.count ? ['bad', cup.quizBroken ? 'Fragendatei fehlerhaft' : 'Fragensatz fehlt']
      : set.id === 'probe' ? ['bad', 'Nur Probefragen']
      : set.bad ? ['warn', `${set.count} Fragen, ${set.bad} fehlerhaft`]
      : ['ok', `${set.count} Fragen`];
    out.push({ key: `quiz${g.id}`, label: g.name, tab: 'plan', level, text });
  }
  return out;
}
