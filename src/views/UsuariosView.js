import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { tag } from '../ui/partials.js';
import { ROLES } from '../config/app.config.js';
import { iniciales, fechaHora, escapeHtml as e } from '../utils/format.js';

export class UsuariosView extends View {
  render() {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Usuarios</h2><p>Altas, roles y bajas del personal</p></div>
        <div class="actions"><button class="btn btn-primary" data-act="nuevo">${raw(icon('plus', 16))} Nuevo usuario</button></div>
      </div>
      <div class="grid g-kpi">${raw(Object.values(ROLES).map((r) => `
        <div class="card kpi"><div class="top"><div class="ico ${r.id === 'admin' ? 'info' : ''}">${icon(r.id === 'admin' ? 'shield' : r.id === 'supervisor' ? 'users' : 'flask', 18)}</div><div class="lbl">${r.nombre}</div></div>
        <div class="val" data-n="${r.id}">0</div><div class="sub">${{ admin: 'Usuarios, ajustes y todo lo demás', supervisor: 'Valida analíticas, asigna tareas, gestiona NC', operador: 'Registra analíticas, completa tareas, abre NC' }[r.id]}</div></div>`).join(''))}
      </div>
      <section class="card"><div class="card-b flush"><div class="table-wrap" data-tabla></div></div></section>`;
    this.on('click', '[data-act="nuevo"]', () => this.fire('nuevo'));
    this.on('click', '[data-row]', (ev, b) => this.fire(b.dataset.row, b.closest('tr').dataset.id));
  }

  renderTabla(usuarios, yo) {
    Object.keys(ROLES).forEach((r) => (this.$(`[data-n="${r}"]`).textContent = usuarios.filter((u) => u.rol === r && u.activo !== false).length));
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Alta</th><th></th></tr></thead><tbody>
      ${usuarios.map((u) => `<tr data-id="${e(u.id)}" style="${u.activo === false ? 'opacity:.55' : ''}">
        <td><div style="display:flex;gap:10px;align-items:center"><span class="avatar r-${e(u.rol)}">${e(iniciales(u.nombre))}</span><div><b>${e(u.nombre)}</b>${u.id === yo ? ' <span class="muted">(tú)</span>' : ''}<div class="muted" style="font-size:12px">${e(u.email || '')}</div></div></div></td>
        <td>${tag(ROLES[u.rol]?.nombre || u.rol, ROLES[u.rol]?.color || 'mute', true)}</td>
        <td>${u.activo === false ? tag('Desactivado', 'mute') : tag('Activo', 'ok')}</td>
        <td class="muted nowrap">${fechaHora(u.creadoEn)}</td>
        <td class="acts">${u.id === yo ? '' : `<button class="btn btn-ghost btn-sm" data-row="editar">${icon('edit', 14)} Editar</button>`}</td>
      </tr>`).join('')}</tbody></table>`;
  }
}
