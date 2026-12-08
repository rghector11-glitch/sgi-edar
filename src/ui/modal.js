import { icon } from './icons.js';
import { escapeHtml } from '../utils/format.js';

/**
 * Ventanas modales reutilizables.
 *  - modal.open({ titulo, body (html), acciones }) → devuelve { el, close }
 *  - modal.form({ titulo, campos, valores, enviar }) → Promise con los datos o null
 *  - modal.confirm(texto, { peligro }) → Promise<boolean>
 */
export function crearModal() {
  let actual = null;

  function open({ titulo, subtitulo = '', body = '', ancho = 560, acciones = '' }) {
    close();
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(titulo)}" style="max-width:${ancho}px">
        <header class="modal-h">
          <div><h2>${escapeHtml(titulo)}</h2>${subtitulo ? `<p>${escapeHtml(subtitulo)}</p>` : ''}</div>
          <button class="icon-btn" data-close aria-label="Cerrar">${icon('x')}</button>
        </header>
        <div class="modal-b">${body}</div>
        ${acciones ? `<footer class="modal-f">${acciones}</footer>` : ''}
      </div>`;
    document.body.appendChild(back);
    requestAnimationFrame(() => back.classList.add('in'));
    const onKey = (e) => e.key === 'Escape' && api.close();
    back.addEventListener('mousedown', (e) => { if (e.target === back) api.close(); });
    back.querySelector('[data-close]').addEventListener('click', () => api.close());
    document.addEventListener('keydown', onKey);
    const api = {
      el: back.querySelector('.modal'),
      onClose: null,
      close() {
        document.removeEventListener('keydown', onKey);
        back.classList.remove('in');
        setTimeout(() => back.remove(), 180);
        if (actual === api) actual = null;
        api.onClose?.();
      },
    };
    actual = api;
    setTimeout(() => back.querySelector('input:not([type=hidden]),select,textarea')?.focus(), 60);
    return api;
  }

  function close() { actual?.close(); }

  /** Formulario declarativo. campos: [{ name, label, type, options, required, full, help, min, max, step }] */
  function form({ titulo, subtitulo, campos, valores = {}, textoEnviar = 'Guardar', ancho, validar }) {
    return new Promise((resolve) => {
      const body = `<form class="form-grid" novalidate>${campos.map((c) => campoHtml(c, valores[c.name])).join('')}
        <div class="form-err" hidden></div></form>`;
      const m = open({
        titulo, subtitulo, ancho, body,
        acciones: `<button class="btn btn-ghost" data-close-btn type="button">Cancelar</button>
                   <button class="btn btn-primary" data-submit type="button">${escapeHtml(textoEnviar)}</button>`,
      });
      let enviado = false;
      m.onClose = () => { if (!enviado) resolve(null); };
      const f = m.el.querySelector('form');
      const err = m.el.querySelector('.form-err');
      // Campos condicionales: { cuando: ['magnitud', 'masa'] } solo se ven con ese valor
      const condicionales = () => f.querySelectorAll('[data-cuando]').forEach((el) => {
        const ctl = f.elements[el.dataset.cuando];
        el.hidden = !ctl || String(ctl.value) !== el.dataset.cuandoV;
      });
      condicionales();
      f.addEventListener('change', condicionales);
      const submit = async () => {
        const datos = leerForm(f, campos);
        const falta = campos.find((c) => c.required && (datos[c.name] === '' || datos[c.name] === null));
        let msg = falta ? `Completa el campo «${falta.label}».` : validar?.(datos);
        if (msg) { err.textContent = msg; err.hidden = false; return; }
        enviado = true;
        m.close();
        resolve(datos);
      };
      m.el.querySelector('[data-submit]').addEventListener('click', submit);
      m.el.querySelector('[data-close-btn]').addEventListener('click', () => m.close());
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); submit(); } });
    });
  }

  function confirm(texto, { titulo = 'Confirmar', peligro = false, ok = 'Aceptar' } = {}) {
    return new Promise((resolve) => {
      const m = open({
        titulo, ancho: 420, body: `<p class="confirm-txt">${escapeHtml(texto)}</p>`,
        acciones: `<button class="btn btn-ghost" data-no>Cancelar</button>
                   <button class="btn ${peligro ? 'btn-danger' : 'btn-primary'}" data-si>${escapeHtml(ok)}</button>`,
      });
      let r = false;
      m.onClose = () => resolve(r);
      m.el.querySelector('[data-no]').onclick = () => m.close();
      m.el.querySelector('[data-si]').onclick = () => { r = true; m.close(); };
    });
  }

  return { open, close, form, confirm };
}

function campoHtml(c, v) {
  const html = campoHtmlBase(c, v);
  if (!c.cuando) return html;
  const [campo, valor] = c.cuando;
  return html.replace(/^<(label|div)/, `<$1 data-cuando="${escapeHtml(campo)}" data-cuando-v="${escapeHtml(valor)}"`);
}

function campoHtmlBase(c, v) {
  if (c.type === 'section') return `<div class="form-sec full">${escapeHtml(c.label)}</div>`;
  const val = v ?? c.default ?? '';
  const id = 'f_' + c.name.replace(/\W/g, '_');
  const req = c.required ? ' <i class="req">*</i>' : '';
  const cls = `field ${c.full ? 'full' : ''}`;
  const help = c.help ? `<small>${escapeHtml(c.help)}</small>` : '';
  if (c.type === 'select') {
    const opts = c.options.map((o) => `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
    return `<label class="${cls}" for="${id}"><span>${escapeHtml(c.label)}${req}</span><select id="${id}" name="${c.name}">${opts}</select>${help}</label>`;
  }
  if (c.type === 'textarea') {
    return `<label class="${cls}" for="${id}"><span>${escapeHtml(c.label)}${req}</span><textarea id="${id}" name="${c.name}" rows="${c.rows || 3}" placeholder="${escapeHtml(c.placeholder || '')}">${escapeHtml(val)}</textarea>${help}</label>`;
  }
  if (c.type === 'checkbox') {
    return `<label class="${cls} check"><input type="checkbox" name="${c.name}" ${val ? 'checked' : ''}><span>${escapeHtml(c.label)}</span></label>`;
  }
  const attrs = ['min', 'max', 'step', 'placeholder', 'autocomplete'].filter((k) => c[k] !== undefined).map((k) => `${k}="${escapeHtml(c[k])}"`).join(' ');
  const unit = c.unit ? `<em class="unit">${escapeHtml(c.unit)}</em>` : '';
  const dl = c.list?.length ? `<datalist id="${id}_dl">${c.list.map((o) => `<option value="${escapeHtml(o)}"></option>`).join('')}</datalist>` : '';
  return `<label class="${cls}" for="${id}"><span>${escapeHtml(c.label)}${req}</span><div class="input-wrap">
    <input id="${id}" name="${c.name}" type="${c.type || 'text'}" value="${escapeHtml(val)}" ${attrs} ${dl ? `list="${id}_dl"` : ''} ${c.type === 'number' ? 'inputmode="decimal"' : ''}>${unit}${dl}</div>${help}</label>`;
}

function leerForm(f, campos) {
  const out = {};
  campos.filter((c) => c.type !== 'section').forEach((c) => {
    const el = f.elements[c.name];
    if (!el) return;
    if (c.type === 'checkbox') out[c.name] = el.checked;
    else if (c.type === 'number') out[c.name] = el.value === '' ? null : Number(String(el.value).replace(',', '.'));
    else out[c.name] = el.value.trim();
  });
  return out;
}
