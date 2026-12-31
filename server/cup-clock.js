// Uhren für Ergebnis-Spiele des Silvester Cups (D-154). Jedes Ergebnis-Spiel
// kann eine Uhr haben (cup_games.clock):
//   down    Timer, läuft von clock_s Sekunden herunter
//   watch   Stoppuhr mit Pause
//   person  Stoppuhr je Versuch: erst wer spielt, dann Start und Stopp
//   teams   gemeinsamer Start, jedes Team wird einzeln gestoppt; bauen die
//           Teams zwei verschiedene Sets (D-160), läuft je Set eine eigene Uhr
// Der Stand steht als JSON in cup_games.clock_state und damit in der DB: Ein
// Neustart mitten im Spiel hält die Uhr nicht an. Gerechnet wird mit
// Zeitpunkten, es tickt nichts auf dem Server.

export const CLOCKS = ['none', 'down', 'watch', 'person', 'teams'];
export const MAX_CLOCK_SECONDS = 180 * 60;
const MAX_MS = 24 * 3600_000;

// Uhren, die eine Zeit je Team liefern
export const isTimed = (clock) => clock === 'person' || clock === 'teams';

export function createClocks({ sqlite, attempts, addAttempt, teamsOf, setsOf, setTeam, findPerson }) {
  const read = sqlite.prepare('SELECT clock_state AS s FROM cup_games WHERE id = ?');
  const write = sqlite.prepare('UPDATE cup_games SET clock_state = ? WHERE id = ?');

  // { base: gezählt bis zur letzten Pause, from: läuft seit, stops: { teamId: ms },
  //   playerId, name, teamId, attemptId,
  //   set: gezeigtes Set, held: { set: base } Stand des anderen }
  function load(id) {
    try { return { base: 0, from: null, stops: {}, ...JSON.parse(read.get(id)?.s || '{}') }; } catch { return { base: 0, from: null, stops: {} }; }
  }
  const save = (id, s) => write.run(s ? JSON.stringify(s) : '', id);
  const clear = (id) => save(id, null);

  const elapsed = (s, at) => Math.min(MAX_MS, s.base + (s.from ? Math.max(0, at - s.from) : 0));
  // Teams an der Uhr: alle, bei zwei Sets die des gezeigten
  function atClock(g, s) {
    const sets = setsOf(g);
    return sets ? Object.keys(sets).map(Number).filter((id) => sets[id] === (s.set ?? 1)) : teamsOf(g);
  }
  // Stand beim Anhalten; sind alle gestoppt, zählt die Zeit danach nicht mit
  function held(g, s, at) {
    const times = g.clock === 'teams' ? atClock(g, s).map((id) => s.stops[id]) : [];
    return times.length && times.every((ms) => ms != null) ? Math.max(...times) : elapsed(s, at);
  }
  // idle, ready (Person gewählt), running, paused, stopped (alle bzw. Person
  // gestoppt), over (Timer abgelaufen)
  function phaseOf(g, s, now) {
    if (g.clock === 'down' && elapsed(s, now) >= g.clock_s * 1000) return 'over';
    if (g.clock === 'teams') {
      const teams = atClock(g, s);
      if (teams.length && teams.every((id) => s.stops[id] != null)) return 'stopped';
    }
    if (s.from) return 'running';
    if (g.clock === 'person') return s.attemptId ? 'stopped' : s.playerId ? 'ready' : 'idle';
    return s.base ? 'paused' : 'idle';
  }

  // Zeit je Team. Rennen: alle Fahrten des Teams zusammengezählt, je auf
  // Hundertstel gerundet, damit die Summe zu den angezeigten Zeiten passt
  function times(g, s) {
    if (g.clock === 'teams') return s.stops;
    if (g.clock !== 'person') return {};
    const sum = {};
    for (const a of attempts(g.id)) sum[a.teamId] = (sum[a.teamId] ?? 0) + Math.round(a.ms / 10) * 10;
    return sum;
  }

  function live(g) {
    const s = load(g.id);
    return {
      kind: 'clock', gameId: g.id, mode: g.clock, seconds: g.clock_s, phase: phaseOf(g, s, Date.now()),
      base: s.base, from: s.from, times: times(g, s),
      ...(g.clock === 'person' ? { teams: teamsOf(g) } : {}),
      ...(g.clock === 'teams' ? { teams: atClock(g, s), sets: setsOf(g), set: s.set ?? 1 } : {}),
      ...(g.clock === 'person' ? {
        playerId: s.playerId ?? null, name: s.name ?? null, teamId: s.teamId ?? null, attemptId: s.attemptId ?? null, attempts: attempts(g.id),
      } : {}),
    };
  }

  // Läuft gerade: anhalten. Ein begonnener Versuch einer Person verfällt.
  function halt(g, at = Date.now()) {
    const s = load(g.id);
    if (!s.from) return;
    if (g.clock === 'person') { clear(g.id); return; }
    save(g.id, { ...s, base: held(g, s, at), from: null });
  }

  // at: Zeitpunkt des Tipps nach der Uhr des Servers, vom Gerät mitgeschickt —
  // so zählt der Weg durchs WLAN nicht mit
  function act(g, { act: what, at, playerId, teamId, set }) {
    const now = Date.now();
    const t = Number.isFinite(at) && Math.abs(at - now) < 2000 ? Math.round(at) : now;
    const s = load(g.id);
    const phase = phaseOf(g, s, now);
    const only = (...clocks) => { if (!clocks.includes(g.clock)) throw new Error('Das kann diese Uhr nicht'); };
    if (what === 'start') {
      if (phase === 'running') return;   // doppelter Tipp
      if (phase === 'over') throw new Error('Die Zeit ist um');
      if (g.clock === 'person' && phase !== 'ready') throw new Error('Erst wählen, wer spielt');
      if (phase === 'stopped') throw new Error('Alle Teams sind gestoppt');
      save(g.id, { ...s, from: t });
    } else if (what === 'pause') {
      only('down', 'watch', 'teams');
      if (phase === 'running') halt(g, t);
    } else if (what === 'reset') {
      const sets = setsOf(g);
      if (!sets) clear(g.id);
      else {   // nur das gezeigte Set
        const mine = atClock(g, s);
        save(g.id, { ...s, base: 0, from: null, stops: Object.fromEntries(Object.entries(s.stops).filter(([id]) => !mine.includes(Number(id)))) });
      }
    } else if (what === 'set' || what === 'assign') {
      only('teams');
      const sets = setsOf(g);
      if (!sets || (set !== 1 && set !== 2)) throw new Error('Set 1 oder 2');
      if (phase === 'running') throw new Error('Die Uhr läuft noch');
      if (what === 'assign') {
        if (!(teamId in sets)) throw new Error('Team nicht gefunden');
        if (s.stops[teamId] != null) throw new Error('Das Team hat schon eine Zeit');
        setTeam(g, sets, teamId, set);
      } else if (set !== (s.set ?? 1)) {
        save(g.id, { ...s, set, base: s.held?.[set] ?? 0, from: null, held: { [s.set ?? 1]: held(g, s, t) } });
      }
    } else if (what === 'call') {
      only('person');
      if (phase === 'running') throw new Error('Es läuft gerade ein Versuch');
      save(g.id, { ...findPerson(playerId) });
    } else if (what === 'stop' && g.clock === 'person') {
      if (phase !== 'running') return;
      const ms = elapsed(s, t);
      const attemptId = addAttempt(g.id, s, ms);
      save(g.id, { ...s, base: ms, from: null, attemptId });
    } else if (what === 'stop' || what === 'resume') {
      only('teams');
      if (!atClock(g, s).includes(teamId)) throw new Error('Team nicht gefunden');
      const stops = { ...s.stops };
      if (what === 'resume') delete stops[teamId];   // Stopp war ein Versehen: Die Zeit lief weiter
      else {
        if (phase !== 'running' || stops[teamId] != null) return;
        stops[teamId] = elapsed(s, t);
      }
      save(g.id, { ...s, stops });
    } else {
      throw new Error('Unbekannte Aktion');
    }
  }

  // Versuch gelöscht: nicht mehr als Ergebnis anzeigen
  function dropAttempt(g, id) {
    if (load(g.id).attemptId === id) clear(g.id);
  }

  // So lange (ms) ist der Timer schon abgelaufen
  const overFor = (g) => elapsed(load(g.id), Date.now()) - g.clock_s * 1000;

  return { live, act, halt, clear, dropAttempt, overFor };
}
