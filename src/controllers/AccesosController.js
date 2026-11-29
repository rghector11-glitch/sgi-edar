import { Controller } from '../core/Controller.js';
import { View, raw } from '../core/View.js';
import { AccesoModel } from '../models/AccesoModel.js';
import { tag, vacio } from '../ui/partials.js';
import { ROLES } from '../config/app.config.js';
import { iniciales, fechaHora, haceTiempo, escapeHtml as e } from '../utils/format.js';

class AccesosView extends View {
  render() {
    this.root.innerHTML = this.html`
      <div class="page-head"><div class="t"><h2>Registro de accesos</h2><p>Últimas entradas y salidas · solo lectura</p></div></div>
      <section class="card"><div class="card-b flush"><div class="table-wrap" data-tabla>${raw('<div class="skeleton" style="height:200px;margin:16px"></div>')}</div></div></section>`;
  }

  renderTabla(items) {
    if (!items.length) { this.$('[data-tabla]').innerHTML = vacio('log', 'Sin accesos registrados'); return; }
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Usuario</th><th>Rol</th><th>Evento</th><th>Fecha y hora</th><th>Dispositivo</th></tr></thead><tbody>
      ${items.map((a) => `<tr><td><div style="display:flex;gap:10px;align-items:center"><span class="avatar r-${e(a.rol)}" style="width:28px;height:28px;font-size:11px">${e(iniciales(a.nombre))}</span><b>${e(a.nombre)}</b></div></td>
        <td>${tag(ROLES[a.rol]?.nombre || a.rol, ROLES[a.rol]?.color || 'mute', true)}</td>
        <td>${a.evento === 'logout' ? tag('Salida', 'mute') : tag('Entrada', 'ok')}</td>
        <td class="nowrap">${fechaHora(a.en)} <span class="muted">· ${haceTiempo(a.en)}</span></td>
        <td class="muted">${e(a.agente || '')}</td></tr>`).join('')}</tbody></table>`;
  }
}

/** Registro de accesos (administrador y supervisor). */
export class AccesosController extends Controller {
  async mount(container) {
    this.view = new AccesosView(container);
    this.view.render();
    const m = this.use(new AccesoModel(this.ctx.db));
    m.on('change', (items) => this.view.renderTabla(items));
    m.watchRecientes(200);
  }
}
