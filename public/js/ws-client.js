import { AREA } from './area.js';

// WS-Client mit Auto-Reconnect: onState wird bei jedem State-Broadcast gerufen,
// onFact bei jedem Wechsel des Fun-Fact-Bands (D-043), onDemo bei einer
// Effekt-Demo aus dem Admin (D-099). Trägt eine gesendete Nachricht ein
// `ref`, kommt dazu genau eine Antwort: onAck(ref) bei Erfolg oder
// onError(text, { code, ref }) — code 'auth' heißt neu anmelden (D-101).
// onOpen/onClose melden Verbindung und Abriss (Tipp-Warteschlange, D-120),
// onBuild nach jedem Verbinden den Stand des Frontends (D-122), onCup den
// Stand des Silvester Cups (D-133). `kind`
// ('tv', 'admin') meldet die Art des Geräts für den Server-Status (D-123).
// Verbindet sich mit dem WS-Endpunkt des eigenen Bereichs (D-019).
// Kommt auf eine Nachricht mit `ref` binnen ACK_MS gar nichts zurück, ist die
// Verbindung nur noch scheinbar offen (Standby, WLAN-Wechsel): dann wird sie
// aufgegeben und neu aufgebaut, statt minutenlang auf onclose zu warten (D-145).
const ACK_MS = 5000;
export function connectState({ onState, onFact, onDemo, onCup, onError, onAck, onOpen, onClose, onBuild, kind } = {}) {
  let ws = null;
  let retryMs = 500;
  let retryTimer = null;
  let closed = false;
  let ackTimer = null;

  function answered() {
    clearTimeout(ackTimer);
    ackTimer = null;
  }
  function giveUp() {
    ackTimer = null;
    if (closed || ws?.readyState !== WebSocket.OPEN) return;
    ws.onmessage = ws.onclose = null;
    ws.close();
    onClose?.();
    retryMs = 500;
    open();
  }

  function open() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}${AREA.base}/ws${kind ? `?kind=${kind}` : ''}`);

    retryTimer = null;
    ws.onopen = () => { retryMs = 500; onOpen?.(); };

    ws.onmessage = (event) => {
      answered();
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.type === 'build') onBuild?.(msg.id);
      if (msg.type === 'state') onState?.(msg);
      if (msg.type === 'fact') onFact?.(msg);
      if (msg.type === 'demo') onDemo?.(msg);
      if (msg.type === 'cup') onCup?.(msg);
      if (msg.type === 'ack') onAck?.(msg.ref);
      if (msg.type === 'error') onError?.(msg.message, { code: msg.code, ref: msg.ref });
    };

    ws.onclose = () => {
      answered();
      if (closed) return;
      onClose?.();
      retryTimer = setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, 10000);
    };
  }

  // Handy aus der Tasche, WLAN wieder da (D-139): nicht bis zu 10 s auf den
  // nächsten Versuch warten, sondern sofort neu verbinden.
  function reconnectNow() {
    if (closed || document.hidden || !retryTimer) return;
    clearTimeout(retryTimer);
    retryTimer = null;
    retryMs = 500;
    open();
  }
  document.addEventListener('visibilitychange', reconnectNow);
  addEventListener('online', reconnectNow);

  open();

  return {
    isOpen: () => ws?.readyState === WebSocket.OPEN,
    send(msg) {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        if (msg.ref && !ackTimer) ackTimer = setTimeout(giveUp, ACK_MS);
      } else onError?.('Keine Verbindung zum Server', { ref: msg.ref });
    },
    close() {
      closed = true;
      answered();
      ws?.close();
    },
  };
}
