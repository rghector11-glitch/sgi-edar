import { Controller } from '../core/Controller.js';
import { View, raw } from '../core/View.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { PARAMETROS, APP_VERSION } from '../config/app.config.js';
import { icon } from '../ui/icons.js';
import { tag } from '../ui/partials.js';
import { num, escapeHtml as e } from '../utils/format.js';

class AjustesView extends View {
  render({ config, plantas, limites, demo }) {
    this.root.innerHTML = this.html`
      <div class="page-head"><div class="t"><h2>Ajustes</h2><p>Configuración de la instalación (solo administrador)</p></div></div>
      <div class="grid g-2e">
        <section class="card">
          <div class="card-h"><div><h3>Instalación</h3><p>Nombre que aparece en la app y en los informes</p></div><button class="r btn btn-ghost btn-sm" data-act="general">${raw(icon('edit', 14))} Editar</button></div>
          <div class="card-b"><dl class="kv"><dt>Nombre</dt><dd><b>${config?.nombre || '—'}</b></dd><dt>Titular / cliente</dt><dd>${config?.titular || '—'}</dd><dt>Versión</dt><dd>${APP_VERSION}${demo ? ' · modo demostración' : ''}</dd></dl></div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3>Líneas / plantas</h3><p>Cada línea tiene sus propios parámetros controlados</p></div><button class="r btn btn-ghost btn-sm" data-act="planta-nueva">${raw(icon('plus', 14))} Añadir</button></div>
          <div class="card-b flush"><div class="list">${raw(plantas.map((p) => `<div class="li" data-id="${e(p.id)}"><div class="main-t"><b>${e(p.nombre)}</b><span>${(p.parametros || []).map((id) => PARAMETROS.find((x) => x.id === id)?.nombre).filter(Boolean).join(' · ')}</span></div>
            <button class="icon-btn sm" data-planta="editar" title="Editar">${icon('edit', 15)}</button>${plantas.length > 1 ? `<button class="icon-btn sm" data-planta="borrar" title="Quitar">${icon('trash', 15)}</button>` : ''}</div>`).join(''))}</div></div>
        </section>
      </div>
      <section class="card">
        <div class="card-h"><div><h3>Límites de vertido</h3><p>Por defecto, RD 509/1996. Ajústalos a la autorización de vertido de la planta.</p></div><button class="r btn btn-ghost btn-sm" data-act="limites">${raw(icon('edit', 14))} Editar límites</button></div>
        <div class="card-b flush"><div class="table-wrap"><table class="t"><thead><tr><th>Parámetro</th><th class="num">Concentración máx.</th><th class="num">% reducción mín.</th><th>Origen</th></tr></thead><tbody>
          ${raw(PARAMETROS.map((p) => { const l = limites[p.id]; const mod = l.limite !== p.limite || l.reduccionMin !== p.reduccionMin; return `<tr><td><b>${e(p.nombre)}</b></td><td class="num">${num(l.limite, p.decimales)} ${e(p.unidad)}</td><td class="num">${num(l.reduccionMin)} %</td><td>${mod ? tag('Autorización propia', 'info', true) : tag('RD 509/1996', 'mute', true)}</td></tr>`; }).join(''))}
        </tbody></table></div></div>
      </section>`;
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    this.on('click', '[data-planta]', (ev, b) => this.fire('planta-' + b.dataset.planta, b.closest('[data-id]').dataset.id));
  }
}

export class AjustesController extends Controller {
  async mount(container) {
    this.model = this.use(new ConfigModel(this.ctx.db));
    this.view = new AjustesView(container).bind({
      general: () => this.general(),
      limites: () => this.limites(),
      'planta-nueva': () => this.planta(),
      'planta-editar': (id) => this.planta(id),
      'planta-borrar': (id) => this.borrarPlanta(id),
    });
    this.model.on('change', (c) => this.pintar(c));
    this.model.watchDoc();
  }

  pintar(config) {
    this.config = config;
    this.view.render({ config, plantas: ConfigModel.plantas(config), limites: ConfigModel.limites(config), demo: this.ctx.demo });
  }

  async general() {
    const d = await this.ctx.modal.form({
      titulo: 'Datos de la instalación', ancho: 480, valores: this.config || {},
      campos: [
        { name: 'nombre', label: 'Nombre de la instalación', required: true, full: true },
        { name: 'titular', label: 'Titular / cliente', full: true },
      ],
    });
    if (d) await this.run(() => this.model.guardarGeneral(d, this.session.firma()), 'Datos guardados.');
  }

  async limites() {
    const lim = ConfigModel.limites(this.config);
    const valores = {};
    PARAMETROS.forEach((p) => { valores[`${p.id}_lim`] = lim[p.id].limite; valores[`${p.id}_red`] = lim[p.id].reduccionMin; });
    const d = await this.ctx.modal.form({
      titulo: 'Límites de vertido', subtitulo: 'Se cumple si la salida ≤ límite o la reducción ≥ mínimo', ancho: 560, valores,
      campos: PARAMETROS.flatMap((p) => [
        { name: `${p.id}_lim`, label: `${p.nombre} · máx.`, type: 'number', step: 'any', min: 0, unit: p.unidad, required: true },
        { name: `${p.id}_red`, label: `${p.nombre} · reducción mín.`, type: 'number', step: 'any', min: 0, max: 100, unit: '%', required: true },
      ]),
    });
    if (d) await this.run(() => this.model.guardarLimites(d, this.session.firma()), 'Límites actualizados.');
  }

  async planta(id) {
    const plantas = ConfigModel.plantas(this.config);
    const p = plantas.find((x) => x.id === id);
    const valores = { nombre: p?.nombre || '', smsTitulo: p?.smsTitulo || '' };
    PARAMETROS.forEach((x) => (valores[`p_${x.id}`] = p ? (p.parametros || []).includes(x.id) : true));
    const d = await this.ctx.modal.form({
      titulo: p ? 'Editar línea' : 'Nueva línea', ancho: 460, valores,
      campos: [
        { name: 'nombre', label: 'Nombre', required: true, full: true, placeholder: 'Ej.: EDAR industrial' },
        { name: 'smsTitulo', label: 'Encabezado del SMS diario', full: true, placeholder: 'Ej.: SAR VALLE GUIMAR EDARI', help: 'Primera línea del mensaje. Si lo dejas vacío se usa el nombre en mayúsculas.' },
        { type: 'section', label: 'Parámetros que se controlan' },
        ...PARAMETROS.map((x) => ({ name: `p_${x.id}`, label: x.nombre, type: 'checkbox' })),
      ],
      validar: (x) => (!PARAMETROS.some((q) => x[`p_${q.id}`]) ? 'Selecciona al menos un parámetro.' : null),
    });
    if (!d) return;
    const nueva = {
      id: p?.id || d.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'linea-' + Date.now(),
      nombre: d.nombre,
      ...(d.smsTitulo ? { smsTitulo: d.smsTitulo } : {}),
      parametros: PARAMETROS.filter((q) => d[`p_${q.id}`]).map((q) => q.id),
    };
    if (!p && plantas.some((x) => x.id === nueva.id)) nueva.id += '-' + Date.now().toString(36).slice(-3);
    const lista = p ? plantas.map((x) => (x.id === p.id ? nueva : x)) : [...plantas, nueva];
    await this.run(() => this.model.guardarPlantas(lista, this.session.firma()), 'Líneas actualizadas.');
  }

  async borrarPlanta(id) {
    const plantas = ConfigModel.plantas(this.config);
    const p = plantas.find((x) => x.id === id);
    if (await this.ctx.modal.confirm(`Se quitará «${p.nombre}» del menú. Sus analíticas no se borran.`, { peligro: true, ok: 'Quitar' })) {
      await this.run(() => this.model.guardarPlantas(plantas.filter((x) => x.id !== id), this.session.firma()), 'Línea eliminada.');
    }
  }
}
