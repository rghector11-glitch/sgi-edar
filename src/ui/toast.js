import { icon } from './icons.js';
import { escapeHtml } from '../utils/format.js';

/** Avisos breves en la esquina (no bloquean). */
export function crearToast() {
  const host = document.createElement('div');
  host.className = 'toasts';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);

  const show = (tipo, msg, ms = 3200) => {
    const el = document.createElement('div');
    el.className = `toast toast-${tipo}`;
    const ic = { ok: 'check', error: 'alert', warn: 'alert', info: 'bell' }[tipo];
    el.innerHTML = `${icon(ic, 16)}<span>${escapeHtml(msg)}</span>`;
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => {
      el.classList.remove('in');
      setTimeout(() => el.remove(), 250);
    }, ms);
  };

  return {
    ok: (m) => show('ok', m),
    error: (m) => show('error', m, 5000),
    warn: (m) => show('warn', m, 4200),
    info: (m) => show('info', m),
  };
}
