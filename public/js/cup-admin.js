import { AREA } from './area.js';
import { post } from './api.js';
import { initNotches } from './lando.js';

// Silvester Cup: gemeinsame Bausteine von Spielleitung (cup.html) und
// „Spiele einrichten“ (spiele.html). Beide Seiten haben #login, #board, #toast.

const $ = (id) => document.getElementById(id);
const TOKEN_KEY = `${AREA.keyPrefix}_admin_token`;

export const savedToken = () => sessionStorage.getItem(TOKEN_KEY);

// Anmeldung mit dem Admin-Passwort; show() verwirft ein ungültiges Token
export function mountLogin(onToken) {
  $('login').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { token } = await post('/api/admin/login', { password: $('login-pw').value });
      sessionStorage.setItem(TOKEN_KEY, token);
      $('login').hidden = true;
      onToken(token);
    } catch (err) {
      $('login-error').textContent = err.message === 'Falsches Passwort' ? 'Falsches Passwort.' : err.message;
      $('login-error').hidden = false;
    }
  });
  return {
    show() {
      sessionStorage.removeItem(TOKEN_KEY);
      $('board').hidden = true;
      $('login').hidden = false;
      initNotches($('login').parentElement);
      $('login-pw').focus();
    },
  };
}

// Rückfrage im Knopf selbst statt confirm()/prompt() — die fehlen in
// manchen Browsern (z. B. eingebetteten) und liefern dort sofort „Abbrechen“.
// Erster Tipp schärft den Knopf, ein zweiter binnen 4 s führt aus.
export function armed(btn, label) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = '1';
  const old = btn.innerHTML;
  if (label) btn.innerHTML = label;
  btn.classList.add('armed');
  setTimeout(() => {
    if (!btn.isConnected) return;
    delete btn.dataset.armed;
    btn.innerHTML = old;
    btn.classList.remove('armed');
  }, 4000);
  return false;
}

let toastTimer;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}

// Ganzen Cup löschen (D-159): nach dem ersten Tipp dreimal bestätigen, der
// Knopf zählt mit. Zu schnelle Tipps zählen nicht, nach 5 s Ruhe ist er wieder aus.
export function mountWipe(btn, getToken, onDone) {
  const label = btn.textContent;
  let left = 0, last = 0, timer = 0, busy = false;
  const off = () => { left = 0; btn.textContent = label; btn.classList.remove('armed'); };
  btn.addEventListener('click', async () => {
    if (busy || Date.now() - last < 400) return;
    last = Date.now();
    clearTimeout(timer);
    left = left ? left - 1 : 3;
    if (left) {
      btn.classList.add('armed');
      btn.textContent = left === 3 ? 'Wirklich? Noch 3-mal tippen' : `Noch ${left}-mal tippen`;
      timer = setTimeout(off, 5000);
      return;
    }
    busy = true;
    try {
      const res = await fetch(`${AREA.base}/api/cup-wipe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ confirm: 'CUP' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Fehler ${res.status}`);
      toast('Der Cup ist gelöscht');
      onDone?.();
    } catch (err) {
      toast(err instanceof TypeError ? 'Keine Verbindung, nichts gelöscht' : err.message);
    }
    busy = false;
    off();
  });
}
