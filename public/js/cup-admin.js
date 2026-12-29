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
