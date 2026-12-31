import { WebSocketServer } from 'ws';
import { config } from './config.js';
import { verifyToken, tokenArea, hashPin, checkPassword } from './auth.js';
import { loginLimiter } from './ratelimit.js';
import { validName, validPin, validFactTitle, validFactText, validNightName, validTapId, normalizeJoinUrl } from './validate.js';
import { validDayString, partyDayStartMs } from './db.js';
import { hideGames } from './cup-spoiler.js';

// Ältester Tipp, den ein Handy noch nachreichen darf (D-120)
const MAX_TAP_AGE_MS = 12 * 3600 * 1000;

// Nachrichten-Contract siehe PLAN.md §5; Server validiert alles.
// Ein Handler-Satz pro Bereich (D-019): db und Increment-Buckets hängen am
// jeweiligen Bereich (D-110).
function createHandlers(area) {
  const db = area.db;

  return {
    // Silvester Cup (D-133): eigene Handler, schicken selbst den Cup-Stand
    ...area.cup.handlers,

    // Ein Getränk zählen: nur Gäste, nur der eigene Zähler, nur +1 (D-004).
    // Admins korrigieren seit D-104 ausschließlich im Getränke-Protokoll
    // (editLog/deleteLog/addLog) — so bleiben Zähler und Protokoll gleich.
    // Ohne WLAN getippt (D-120): das Handy reicht den Tipp später mit seiner
    // Kennung (tapId) und seinem Alter (ago, ms) nach; gezählt wird er zur
    // Tippzeit und nur einmal.
    increment(auth, { playerId, drink, delta, tapId, ago }) {
      if (!['beer', 'shot', 'mix'].includes(drink)) throw new Error('Unbekanntes Getränk');
      if (auth?.role !== 'player') throw new Error('Korrekturen bitte im Getränke-Protokoll');
      if (auth.sub !== playerId) throw new Error('Nur der eigene Zähler ist erlaubt');
      if (delta !== 1) throw new Error('Nutzer dürfen nur +1 zählen (D-004)');
      if (tapId != null && !validTapId(tapId)) throw new Error('Ungültige Tipp-Kennung');
      const age = Number.isFinite(ago) ? Math.min(Math.max(ago, 0), MAX_TAP_AGE_MS) : 0;
      // Zähler und Log-Eintrag als eine Transaktion (D-046): nie das eine
      // ohne das andere, auch nicht bei einem Absturz genau dazwischen.
      const counted = db.logDrink(playerId, drink, Date.now() - age, tapId ?? null);
      if (counted === null) return false;   // schon gezählt, nur quittieren
      if (!counted) throw new Error('Nutzer nicht gefunden');
      area.backups.afterDrink();
    },

    addPlayer(auth, { name, pin }) {
      requireAdmin(auth);
      if (!validName(name)) throw new Error('Ungültiger Name (1-24 Zeichen)');
      // PIN optional (D-018): leer => Konto ohne PIN
      const hasPin = pin != null && pin !== '';
      if (hasPin && !validPin(pin)) throw new Error('PIN muss 4 Ziffern haben');
      if (db.getPlayerByName(name.trim())) throw new Error('Name ist schon vergeben');
      db.createPlayer(name.trim(), hasPin ? hashPin(pin) : '');
    },

    renamePlayer(auth, { id, name }) {
      requireAdmin(auth);
      if (!validName(name)) throw new Error('Ungültiger Name (1-24 Zeichen)');
      const existing = db.getPlayerByName(name.trim());
      if (existing && existing.id !== id) throw new Error('Name ist schon vergeben');
      if (!db.renamePlayer(id, name.trim())) throw new Error('Nutzer nicht gefunden');
    },

    setPin(auth, { id, pin }) {
      requireAdmin(auth);
      // leer => PIN entfernen (Konto danach ohne PIN, D-018); sonst 4 Ziffern
      const hasPin = pin != null && pin !== '';
      if (hasPin && !validPin(pin)) throw new Error('PIN muss 4 Ziffern haben');
      if (!db.setPinHash(id, hasPin ? hashPin(pin) : '')) throw new Error('Nutzer nicht gefunden');
    },

    setHidden(auth, { id, hidden }) {
      requireAdmin(auth);
      if (typeof hidden !== 'boolean') throw new Error('hidden muss boolean sein');
      if (!db.setHidden(id, hidden)) throw new Error('Nutzer nicht gefunden');
    },

    // 'archive' zeigt einen vergangenen Party-Tag auf dem TV (day Pflicht)
    setBoardMode(auth, { mode, day }) {
      requireAdmin(auth);
      if (!['alltime', 'today', 'archive'].includes(mode)) throw new Error('Unbekannter Anzeigemodus');
      if (mode === 'archive') {
        if (!validDayString(day)) throw new Error('Ungültiger Archiv-Tag');
        db.setSetting('board_day', day);
      }
      db.setSetting('board_mode', mode);
    },

    // Rotationsgeschwindigkeit der TV-Rangliste: Sekunden pro Scroll-Schritt
    setScrollSpeed(auth, { seconds }) {
      requireAdmin(auth);
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 1 || seconds > 30) {
        throw new Error('Geschwindigkeit muss zwischen 1 und 30 Sekunden liegen');
      }
      db.setSetting('scroll_seconds', String(seconds));
    },

    // Wechseltakt des Fun-Fact-Bands: 30 s (kürzeste) bis 300 s = 5 min (längste)
    setFunfactSpeed(auth, { seconds }) {
      requireAdmin(auth);
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 30 || seconds > 300) {
        throw new Error('Fun-Fact-Takt muss zwischen 30 und 300 Sekunden liegen');
      }
      db.setSetting('funfact_seconds', String(seconds));
      // Neuer Takt heißt neue Restzeit — sonst zählt die Admin-Übersicht
      // gegen die alte Dauer (D-043).
      area.setFactIndex(area.factIndex);
    },

    // Saison-Akzente an/aus (D-071)
    setSeasonal(auth, { on }) {
      requireAdmin(auth);
      if (typeof on !== 'boolean') throw new Error('on muss boolean sein');
      db.setSetting('seasonal', on ? '1' : '0');
    },

    // Schnitt-Vergleich im Dashboard an/aus (D-075)
    setPaceCompare(auth, { on }) {
      requireAdmin(auth);
      if (typeof on !== 'boolean') throw new Error('on muss boolean sein');
      db.setSetting('pace_compare', on ? '1' : '0');
    },

    addFact(auth, { title, text }) {
      requireAdmin(auth);
      if (!validFactTitle(title)) throw new Error('Titel: 1-30 Zeichen');
      if (!validFactText(text)) throw new Error('Text: 1-160 Zeichen');
      db.addFact(title.trim(), text.trim());
    },

    updateFact(auth, { id, title, text }) {
      requireAdmin(auth);
      if (!Number.isInteger(id)) throw new Error('Ungültige Meldung');
      if (!validFactTitle(title)) throw new Error('Titel: 1-30 Zeichen');
      if (!validFactText(text)) throw new Error('Text: 1-160 Zeichen');
      if (!db.updateFact(id, title.trim(), text.trim())) throw new Error('Meldung nicht gefunden');
    },

    deleteFact(auth, { id }) {
      requireAdmin(auth);
      if (!Number.isInteger(id)) throw new Error('Ungültige Meldung');
      if (!db.deleteFact(id)) throw new Error('Meldung nicht gefunden');
    },

    // Getränke-Protokoll (D-073): einzelne Log-Einträge ändern, löschen,
    // nachtragen — die Zähler ziehen in db.js mit
    editLog(auth, { id, playerId, drink, ts }) {
      requireAdmin(auth);
      if (!Number.isSafeInteger(id)) throw new Error('Ungültiger Eintrag');
      checkLogFields(playerId, drink, ts);
      area.db.editLogEntry(id, playerId, drink, ts);
    },

    deleteLog(auth, { id }) {
      requireAdmin(auth);
      if (!Number.isSafeInteger(id)) throw new Error('Ungültiger Eintrag');
      area.db.deleteLogEntry(id);
    },

    addLog(auth, { playerId, drink, ts }) {
      requireAdmin(auth);
      checkLogFields(playerId, drink, ts);
      area.db.addLogAdmin(playerId, drink, ts);
    },

    setNightName(auth, { day, name }) {
      requireAdmin(auth);
      if (!validDayString(day)) throw new Error('Ungültiger Archiv-Tag');
      const clean = String(name ?? '').trim();
      if (!validNightName(clean)) throw new Error('Abend-Name: höchstens 40 Zeichen');
      db.setNightName(day, clean);
    },

    deletePlayer(auth, { id }) {
      requireAdmin(auth);
      if (!db.deletePlayer(id)) throw new Error('Nutzer nicht gefunden');
    },

    reset(auth, { confirm, password }, { ip }) {
      requireAdmin(auth);
      if (confirm !== 'RESET') throw new Error('Reset braucht confirm: "RESET"');
      // Eigenes Lösch-Passwort (RESET_PASSWORD, getrennt vom Admin-Login),
      // zeitkonstant verglichen und mit demselben Fehlversuch-Limit wie die
      // Logins und der Backup-Import.
      const limitKey = `${ip}|reset`;
      const wait = loginLimiter.blockedFor(limitKey);
      if (wait !== null) throw new Error(`Zu viele Fehlversuche – bitte ${wait} Sekunden warten.`);
      if (!checkPassword(password, config.resetPassword)) {
        loginLimiter.fail(limitKey);
        throw new Error('Falsches Passwort');
      }
      loginLimiter.clear(limitKey);
      db.resetAll();
    },

    setJoinUrl(auth, { url }) {
      requireAdmin(auth);
      db.setSetting('join_url', normalizeJoinUrl(url));
    },

    // Fun-Fact-Band von Hand weiterschalten (D-043). Der Server hält nur eine
    // laufende Nummer; welcher Fact das ist, rechnen die Clients mit ihrer
    // eigenen Liste modulo aus — deshalb reicht hier eine Zahl.
    setFactIndex(auth, { index }) {
      requireAdmin(auth);
      if (!Number.isInteger(index) || index < 0 || index > 100000) {
        throw new Error('Ungültige Fact-Nummer');
      }
      area.setFactIndex(index);
    },

    // Effekt-Demo (D-099): spielt einen Effekt einmal auf den Fernsehern ab.
    // Ändert nichts an Daten oder Einstellungen, deshalb kein State-Broadcast.
    demoEffect(auth, { effect, season }) {
      requireAdmin(auth);
      if (!DEMO_EFFECTS.includes(effect)) throw new Error('Unbekannter Effekt');
      if (effect === 'season' && !DEMO_SEASONS.includes(season)) throw new Error('Unbekannte Saison');
      area.broadcastDemo(effect === 'season' ? { effect, season } : { effect });
      return false;
    },
  };
}

const DEMO_EFFECTS = ['poster', 'milestone', 'confetti', 'bat', 'bubbles', 'fireworks', 'snow', 'countdown', 'season', 'clear'];
const DEMO_SEASONS = ['oktoberfest', 'halloween', 'winter', 'silvester', 'fasching'];

function checkLogFields(playerId, drink, ts) {
  if (typeof playerId !== 'string' || !playerId) throw new Error('Ungültiges Konto');
  if (!['beer', 'shot', 'mix'].includes(drink)) throw new Error('Unbekanntes Getränk');
  if (!Number.isSafeInteger(ts) || ts <= 0) throw new Error('Ungültige Uhrzeit');
}

function requireAdmin(auth) {
  if (auth?.role !== 'admin') throw new Error('Nur für Admins erlaubt');
}

// Fehler und Quittungen an den Absender. `ref` ist eine frei wählbare Kennung
// aus der Nachricht: Damit ordnet der Client Antwort und Aktion einander zu
// (z. B. „Reset geklappt" statt irgendeines State-Broadcasts, D-101).
// `code: 'auth'` heißt: Token taugt nicht, neu anmelden.
function reply(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

// Increment-Throttle pro SPIELER (nicht pro Verbindung), damit Neu-Verbinden den
// Schutz nicht aushebelt: Token-Bucket mit im Schnitt ~1 Getränk/Sekunde und
// kurzem Burst bis 5. Map ist durch die Teilnehmerzahl begrenzt (Deckel 200).
function createIncrementThrottle() {
  const buckets = new Map(); // playerId -> { tokens, last }
  return function allow(playerId) {
    const now = Date.now();
    let b = buckets.get(playerId);
    if (!b) { b = { tokens: 5, last: now }; buckets.set(playerId, b); }
    b.tokens = Math.min(5, b.tokens + (now - b.last) / 1000);
    b.last = now;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}

// Ein WebSocketServer pro Bereich: /partykeller/ws
// (Alt-Pfad /ws bleibt für den Partykeller erhalten). Broadcasts gehen nur an
// die Clients des eigenen Bereichs; area.broadcast wird hier gesetzt.
export function setupWs(server, areas, { build } = {}) {
  for (const area of areas) {
    // maxPayload: die größte legitime Nachricht (Fact-Text) ist unter 1 KB;
    // Standard wären 100 MB, die ein Client dem Server aufdrücken könnte.
    const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
    wss.on('error', (err) => console.error(`[${area.id}] WebSocket-Server: ${err.message}`));
    const handlers = createHandlers(area);
    const allowIncrement = createIncrementThrottle();
    area.wss = wss;

    // Verbundene Geräte nach Art (D-123): TV und Admin melden sich in der
    // WS-Adresse (?kind=…), alles andere sind Handys
    area.clients = () => {
      const n = { tv: 0, handy: 0, admin: 0 };
      for (const client of wss.clients) n[client.kind] += 1;
      return n;
    };

    // Cup-Stand je Geräteart: Bei eingeschaltetem Spoilerschutz bekommt nur der
    // Fernseher die Namen kommender Spiele (D-166)
    const cupMessages = () => {
      const cup = area.cup.snapshot();
      const full = JSON.stringify(cup);
      const safe = cup.spoiler ? JSON.stringify(hideGames(cup)) : full;
      return (client) => (client.kind === 'tv' ? full : safe);
    };

    // Broadcasts bündeln (D-066): Der erste geht sofort raus, alles was in
    // den nächsten 100 ms dazukommt, als EIN Stand hinterher. Sonst rechnet
    // bei einer Runde (alle tippen gleichzeitig) der Server den State für
    // jedes Getränk einzeln aus und schickt ihn jedes Mal an alle Geräte.
    const BROADCAST_GAP_MS = 100;
    let broadcastTimer = null;
    let lastBroadcast = 0;
    const sendState = () => {
      broadcastTimer = null;
      lastBroadcast = Date.now();
      const msg = JSON.stringify({ type: 'state', ...area.db.getState() });
      // Läuft der Cup, kommt sein Stand mit (Umbenennen/Löschen von Konten)
      const cup = area.cup.isOn() ? cupMessages() : null;
      for (const client of wss.clients) {
        if (client.readyState !== client.OPEN) continue;
        client.send(msg);
        if (cup) client.send(cup(client));
      }
    };

    // Cup-Stand an alle (D-133): nach jeder Cup-Aktion und Zeitablauf
    area.broadcastCup = () => {
      const msg = cupMessages();
      for (const client of wss.clients) {
        if (client.readyState === client.OPEN) client.send(msg(client));
      }
    };
    area.broadcast = () => {
      if (broadcastTimer) return;
      const wait = lastBroadcast + BROADCAST_GAP_MS - Date.now();
      if (wait <= 0) sendState();
      else broadcastTimer = setTimeout(sendState, wait);
    };

    // --- Fun-Fact-Uhr (D-043) ---------------------------------------------
    // Der Server zählt eine laufende Nummer hoch; Fernseher und Admin rechnen
    // daraus mit ihrer eigenen (identischen) Liste den aktuellen Fact aus.
    // Damit zeigen zwei Fernseher dasselbe, und der Admin kann springen.
    // Die Position ist reine Anzeige und steht bewusst nicht in der DB: nach
    // einem Neustart fängt das Band wieder vorn an.
    area.factIndex = 0;
    area.factSince = Date.now();
    let factTimer = null;

    const factSeconds = () => {
      const s = Number(area.db.getSetting('funfact_seconds', '30'));
      return Number.isFinite(s) && s >= 5 ? s : 30;
    };

    const factMessage = () => JSON.stringify({
      type: 'fact', index: area.factIndex, since: area.factSince, seconds: factSeconds(),
    });

    area.broadcastFact = () => {
      const msg = factMessage();
      for (const client of wss.clients) {
        if (client.readyState === client.OPEN) client.send(msg);
      }
    };

    function armFactTimer() {
      clearTimeout(factTimer);
      factTimer = setTimeout(() => {
        area.factIndex += 1;
        area.factSince = Date.now();
        area.broadcastFact();
        armFactTimer();
      }, factSeconds() * 1000);
      // Der Takt darf den Prozess nicht am Leben halten
      factTimer.unref?.();
    }

    area.setFactIndex = (index) => {
      area.factIndex = index;
      area.factSince = Date.now();
      armFactTimer();
      area.broadcastFact();
    };

    armFactTimer();

    // Tageswechsel: Um 06:00 beginnt ein neuer Party-Tag, und alle Heute-Werte
    // springen auf 0. Ohne eigenen Broadcast sähen TV und Handys das erst beim
    // nächsten Getränk.
    let dayTimer = null;
    function armDayTimer() {
      clearTimeout(dayTimer);
      // 06:00 des Folgetags per Datum, nicht +24 h (Zeitumstellung)
      const next = new Date(partyDayStartMs());
      next.setDate(next.getDate() + 1);
      // eine Sekunde Luft, damit der Stand sicher schon zum neuen Tag gehört
      dayTimer = setTimeout(() => { area.broadcast(); armDayTimer(); }, next.getTime() - Date.now() + 1000);
      dayTimer.unref?.();
    }
    armDayTimer();

    area.broadcastDemo = (demo) => {
      const msg = JSON.stringify({ type: 'demo', ...demo });
      for (const client of wss.clients) {
        if (client.readyState === client.OPEN) client.send(msg);
      }
    };

    // Heartbeat (D-046): Handys im Standby oder ohne WLAN verschwinden nicht
    // von selbst aus wss.clients — erst das TCP-Timeout nach Minuten räumt sie
    // weg, bis dahin füllt jeder Broadcast ihre Sendepuffer. Deshalb alle 30 s
    // ein Ping; wer bis zum nächsten nicht geantwortet hat, fliegt raus.
    const HEARTBEAT_MS = 30_000;
    const heartbeat = setInterval(() => {
      for (const client of wss.clients) {
        if (client.isAlive === false) { client.terminate(); continue; }
        client.isAlive = false;
        client.ping();
      }
    }, HEARTBEAT_MS);
    heartbeat.unref?.();

    wss.on('connection', (ws, req) => {
      const ip = req?.socket?.remoteAddress ?? '';
      // Ohne 'error'-Listener wirft Node bei einem kaputten Frame (ungültiges
      // UTF-8, zu große Nachricht) eine unbehandelte Exception und der ganze
      // Server stirbt (D-046). ws schließt die Verbindung danach selbst.
      ws.on('error', (err) => console.warn(`[${area.id}] WebSocket-Client: ${err.message}`));
      let kind = null;
      try { kind = new URL(req?.url ?? '', 'http://localhost').searchParams.get('kind'); } catch { /* egal */ }
      ws.kind = kind === 'tv' || kind === 'admin' ? kind : 'handy';
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });

      ws.send(JSON.stringify({ type: 'build', id: build }));
      ws.send(JSON.stringify({ type: 'state', ...area.db.getState() }));
      ws.send(factMessage());
      ws.send(cupMessages()(ws));

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          reply(ws, { type: 'error', message: 'Ungültiges JSON' });
          return;
        }
        if (!msg || typeof msg !== 'object') {
          reply(ws, { type: 'error', message: 'Ungültige Nachricht' });
          return;
        }
        const ref = typeof msg.ref === 'string' ? msg.ref.slice(0, 40) : undefined;
        const fail = (message, code) => reply(ws, { type: 'error', message, code, ref });

        // Nur eigene Handler, keine geerbten Objekt-Methoden (toString & Co.)
        const handler = typeof msg.type === 'string' && Object.hasOwn(handlers, msg.type) ? handlers[msg.type] : null;
        if (!handler) {
          fail(`Unbekannter Nachrichtentyp: ${msg.type}`);
          return;
        }

        const auth = verifyToken(msg.token);
        if (!auth) {
          fail('Nicht angemeldet oder Token ungültig', 'auth');
          return;
        }
        // Bereichs-Stempel prüfen: fremde Tokens gelten hier nicht (D-019)
        if (tokenArea(auth) !== area.id) {
          fail('Token gehört zum anderen Bereich', 'auth');
          return;
        }
        // Spieler-Token eines gelöschten Kontos: neu anmelden
        if (auth.role === 'player' && !area.db.getPlayer(auth.sub)) {
          fail('Konto nicht gefunden', 'auth');
          return;
        }

        // Spieler-Increments drosseln (pro Spieler; Admins bleiben ungedrosselt)
        if (msg.type === 'increment' && auth.role === 'player' && !allowIncrement(auth.sub)) {
          fail('Immer mit der Ruhe – gleich geht’s weiter. 🍺', 'throttle');
          return;
        }

        try {
          // false = Handler hat nichts am Zustand geändert (Effekt-Demo).
          // Quittung vor dem Stand (D-120): das Dashboard nimmt den Tipp so
          // aus seiner Warteschlange, bevor der neue Stand ihn mitzählt.
          const changed = handler(auth, msg, { ip }) !== false;
          if (ref) reply(ws, { type: 'ack', ref });
          if (changed) area.broadcast();
        } catch (err) {
          fail(err.message);
        }
      });
    });
  }

  server.on('upgrade', (req, socket, head) => {
    // Kaputte Adresse (z. B. „GET http://[") wirft in new URL und riss sonst
    // den ganzen Server mit
    let pathname;
    try {
      ({ pathname } = new URL(req.url, 'http://localhost'));
    } catch {
      socket.destroy();
      return;
    }
    const area =
      areas.find((a) => pathname === `${a.base}/ws`) ??
      (pathname === '/ws' ? areas[0] : null);   // Alt-Pfad => Partykeller
    if (!area) {
      socket.destroy();
      return;
    }
    area.wss.handleUpgrade(req, socket, head, (ws) => area.wss.emit('connection', ws, req));
  });
}
