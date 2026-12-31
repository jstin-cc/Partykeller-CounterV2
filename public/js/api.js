import { AREA } from './area.js';

// Storage-Keys mit Bereichs-Prefix 'pk_*' (unverändert zu vorher — Logins
// überleben das Update).
const TOKEN_KEY = `${AREA.keyPrefix}_token`;
const PLAYER_KEY = `${AREA.keyPrefix}_player_id`;
// Wer sich an diesem Handy zuletzt angemeldet hat — überlebt das Abmelden
// bewusst, damit die Anmeldeliste den eigenen Namen oben zeigen kann (D-041).
const LAST_PLAYER_KEY = `${AREA.keyPrefix}_last_player_id`;
// Name des angemeldeten Kontos: Das Dashboard zeigt ihn damit schon im ersten
// Bild, noch vor dem WebSocket — Voraussetzung für den Übergang (D-068).
const NAME_KEY = `${AREA.keyPrefix}_player_name`;

export function getSession() {
  return {
    token: localStorage.getItem(TOKEN_KEY),
    playerId: localStorage.getItem(PLAYER_KEY),
  };
}

export function setSession(token, playerId, name) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(PLAYER_KEY, playerId);
  localStorage.setItem(LAST_PLAYER_KEY, playerId);
  if (name) rememberName(name);
}

export function rememberName(name) {
  localStorage.setItem(NAME_KEY, name);
}

export function getPlayerName() {
  return localStorage.getItem(NAME_KEY);
}

// Abmelden löscht die Sitzung, nicht die Erinnerung ans letzte Konto.
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(PLAYER_KEY);
  localStorage.removeItem(NAME_KEY);
}

export function getLastPlayerId() {
  return localStorage.getItem(LAST_PLAYER_KEY);
}

export async function post(path, body) {
  const res = await fetch(AREA.base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Fehler ${res.status}`);
  return data;
}

// Mit dem Token des angemeldeten Kontos; Fehler vom Server haben err.status
export async function authed(path, body) {
  const res = await fetch(AREA.base + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout?.(8000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Fehler ${res.status}`), { status: res.status });
  return data;
}

export async function get(path) {
  return fetch(AREA.base + path);
}

// Anmeldeliste: nur die Konten, nicht der ganze State (D-047)
export async function fetchPlayers() {
  const res = await get('/api/players');
  if (!res.ok) throw new Error('Konten konnten nicht geladen werden');
  return res.json();
}
