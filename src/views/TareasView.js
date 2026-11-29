import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { tareaItem, vacio } from '../ui/partials.js';
import { escapeHtml as e } from '../utils/format.js';

export class TareasView extends View {
  render({ puedeCrear, usuarios, verEquipo }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Tareas</h2><p>${verEquipo ? 'Asignación y seguimiento del equipo' : 'Tus tareas asignadas'}</p></div>
        <div class="actions">
          ${raw(verEquipo ? `<select class="select" data-persona aria-label="Persona"><option value="">Todo el equipo</option>${usuarios.map((u) => `<option value="${e(u.id)}">${e(u.nombre)}</option>`).join('')}</select>` : '')}
          <div class="seg">${raw(['pendientes', 'completadas'].map((t, i) => `<button data-tab="${t}" class="${i ? '' : 'on'}">${t === 'pendientes' ? 'Pendientes' : 'Completadas'}</button>`).join(''))}</div>
          ${raw(puedeCrear ? `<button class="btn btn-primary" data-act="nueva">${icon('plus', 16)} Nueva tarea</button>` : '')}
        </div>
      </div>
      <section class="card"><div class="card-b flush"><div class="list" data-lista></div></div></section>`;

    this.on('click', '[data-tab]', (ev, b) => { this.$$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('tab', b.dataset.tab); });
    this.on('change', '[data-persona]', (ev, s) => this.fire('persona', s.value));
    this.on('click', '[data-act="nueva"]', () => this.fire('nueva'));
    this.on('click', '[data-act="toggle"]', (ev, b) => this.fire('toggle', b.closest('[data-id]').dataset.id));
    this.on('click', '[data-act="borrar"]', (ev, b) => this.fire('borrar', b.closest('[data-id]').dataset.id));
    this.on('click', '.li .main-t', (ev, el) => this.fire('ver', el.closest('[data-id]').dataset.id));
  }

  setUsuarios(usuarios) {
    const sel = this.$('[data-persona]');
    if (!sel) return;
    const v = sel.value;
    sel.innerHTML = '<option value="">Todo el equipo</option>' + usuarios.map((u) => `<option value="${e(u.id)}">${e(u.nombre)}</option>`).join('');
    sel.value = v;
  }

  renderLista(items, { puedeCompletar, puedeBorrar, tab, verEquipo }) {
    this.$('[data-lista]').innerHTML = items.length
      ? items.map((t) => tareaItem(t, {
        puedeCompletar: puedeCompletar(t), mostrarAsignado: verEquipo,
        acciones: puedeBorrar ? `<button class="icon-btn sm" data-act="borrar" title="Eliminar">${icon('trash', 15)}</button>` : '',
      })).join('')
      : vacio('tasks', tab === 'pendientes' ? 'No hay tareas pendientes' : 'Aún no hay tareas completadas');
  }
}
