import { Controller } from '../core/Controller.js';
import { AnaliticasView } from '../views/AnaliticasView.js';
import { AnaliticaModel } from '../models/AnaliticaModel.js';
import { umbralesDe, nivel } from '../config/umbrales.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { evaluarAnalitica, conformidadSerie, ESTADOS } from '../models/calidad.js';
import { PARAMETROS_EXTRA } from '../config/app.config.js';
import { editarAnalitica } from './shared/analiticaForm.js';
import { num, fechaHora, escapeHtml as e } from '../utils/format.js';
import { estadoTag } from '../ui/partials.js';
import { imprimirInformeCalidad } from '../ui/informeCalidad.js';

export class AnaliticasController extends Controller {
  async mount(container) {
    const { db, session } = this.ctx;
    const plantas = ConfigModel.plantas(session.config);
    this.planta = plantas.find((p) => p.id === localStorage.getItem('sgi-planta')) || plantas[0];
    this.dias = 30;
    this.filtro = 'todas';
    this.param = null;

    this.view = new AnaliticasView(container).bind({
      planta: (id) => { this.planta = plantas.find((p) => p.id === id); localStorage.setItem('sgi-planta', id); this.param = null; this.cargar(); },
      dias: (d) => { this.dias = d; this.cargar(); },
      param: (id) => { this.param = id; this.pintar(); },
      filtro: (f) => { this.filtro = f; this.pintar(); },
      nueva: () => editarAnalitica(this, { planta: this.planta.id }),
      editar: (id) => editarAnalitica(this, { existente: this.buscar(id) }),
      validar: (id) => this.run(() => this.model.validar(id, session.firma()), 'Analítica validada.'),
      borrar: (id) => this.borrar(id),
      ver: (id) => this.ver(id),
      csv: () => this.exportar(),
      informe: () => this.informe(),
    });
    this.view.render({ plantas, planta: this.planta.id, dias: this.dias, puedeCrear: this.can('analiticas.crear') });

    this.model = this.use(new AnaliticaModel(db));
    this.model.on('change', () => this.pintar());
    this.cargar();
  }

  cargar() { this.model.watchPlanta(this.planta.id, this.dias); }

  buscar(id) { return this.model.items.find((a) => a.id === id); }

  get params() {
    const lim = ConfigModel.limites(this.session.config, this.planta.id);
    return (this.planta.parametros || Object.keys(lim)).filter((id) => lim[id]).map((id) => lim[id]);
  }

  pintar() {
    const params = this.params;
    const lim = ConfigModel.limites(this.session.config, this.planta.id);
    const ids = params.map((p) => p.id);
    if (!this.param || !ids.includes(this.param)) this.param = ids[0];

    const items = this.model.items;
    this.view.renderResumen(params, conformidadSerie(items, lim, ids));
    this.view.renderParamTabs(params, this.param);
    this.view.renderChart(lim[this.param], items);

    let filas = items.map((a) => ({ a, ev: evaluarAnalitica(a, lim, ids) }));
    if (this.filtro === 'pendientes') filas = filas.filter((f) => !f.a.validado);
    if (this.filtro === 'incumple') filas = filas.filter((f) => f.ev.estado === 'incumple');
    const s = this.session;
    this.view.renderTabla({
      filas, params, total: items.length,
      puede: {
        validar: this.can('analiticas.validar'),
        borrar: this.can('analiticas.borrar'),
        // El operador solo corrige lo suyo y mientras no esté validado
        editar: (a) => this.can('analiticas.validar') || (this.can('analiticas.crear') && !a.validado && a.creadoPor?.uid === s.uid),
      },
    });
  }

  /** Informe PDF del periodo y la línea seleccionados. */
  informe() {
    if (!this.model.items.length) return this.ctx.toast.warn('No hay analíticas en el periodo seleccionado.');
    imprimirInformeCalidad({
      instalacion: this.session.config?.nombre, planta: this.planta.nombre, params: this.params,
      limites: ConfigModel.limites(this.session.config, this.planta.id), items: this.model.items, dias: this.dias, autor: this.session.nombre,
    });
  }

  ver(id) {
    const a = this.buscar(id);
    if (!a) return;
    const lim = ConfigModel.limites(this.session.config, this.planta.id);
    const ev = evaluarAnalitica(a, lim, this.params.map((p) => p.id));
    const filas = ev.parametros.map((p) => `<tr><td><b>${e(p.nombre)}</b></td><td class="num">${num(p.entrada, p.decimales)}</td><td class="num ${p.alertaConc === 'bad' || p.estado === 'incumple' ? 'bad' : p.alertaConc === 'warn' ? 'warn' : ''}">${num(p.salida, p.decimales)}</td><td class="num">${num(p.limite, p.decimales)}</td><td class="num ${p.alertaRend === 'bad' ? 'bad' : p.alertaRend === 'warn' ? 'warn' : ''}">${p.rendimiento === null ? '—' : num(p.rendimiento, 1) + ' %'}</td><td>${estadoTag(p.estado)}</td></tr>`).join('');
    const umb = umbralesDe(this.session.config, this.planta.id);
    const extra = PARAMETROS_EXTRA.filter((p) => a.extra?.[p.id] !== undefined).map((p) => { const nv = nivel(umb[p.id], a.extra[p.id]); return `${p.nombre}: <b class="${nv === 'bad' ? 'c-bad' : nv === 'warn' ? 'c-warn' : ''}">${num(a.extra[p.id], p.decimales)}</b> ${p.unidad}`; }).join(' · ');
    this.ctx.modal.open({
      titulo: `Analítica ${a.fecha}`, subtitulo: `${this.planta.nombre} · ${ESTADOS[ev.estado].texto}`, ancho: 720,
      body: `<div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="t"><thead><tr><th>Parámetro</th><th class="num">Entrada</th><th class="num">Salida</th><th class="num">Límite</th><th class="num">Rendimiento</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table></div>
        <dl class="kv" style="margin-top:16px">
          ${extra ? `<dt>Otros</dt><dd>${extra}</dd>` : ''}
          <dt>Caudal</dt><dd>${a.caudal ? num(a.caudal) + ' m³/d' : '—'}</dd>
          <dt>Observaciones</dt><dd>${e(a.observaciones || '—')}</dd>
          <dt>Registrada por</dt><dd>${e(a.creadoPor?.nombre || '—')} · ${fechaHora(a.creadoEn)}</dd>
          ${a.modificadoPor ? `<dt>Modificada por</dt><dd>${e(a.modificadoPor.nombre)} · ${fechaHora(a.modificadoEn)}</dd>` : ''}
          <dt>Validación</dt><dd>${a.validado ? `${e(a.validadoPor?.nombre || '')} · ${fechaHora(a.validadoEn)}` : 'Pendiente de validar'}</dd>
        </dl>`,
    });
  }

  async borrar(id) {
    const a = this.buscar(id);
    if (await this.ctx.modal.confirm(`Se eliminará la analítica del ${a.fecha}. Esta acción no se puede deshacer.`, { titulo: 'Eliminar analítica', peligro: true, ok: 'Eliminar' })) {
      await this.run(() => this.model.borrar(id), 'Analítica eliminada.');
    }
  }

  exportar() {
    const params = this.params;
    const cab = ['Fecha', ...params.flatMap((p) => [`${p.nombre} entrada`, `${p.nombre} salida`]), 'Caudal m3/d', 'Validada', 'Observaciones'];
    const filas = [...this.model.items].reverse().map((a) => [
      a.fecha, ...params.flatMap((p) => [a.entrada?.[p.id] ?? '', a.salida?.[p.id] ?? '']), a.caudal ?? '', a.validado ? 'Sí' : 'No', (a.observaciones || '').replace(/\s+/g, ' '),
    ]);
    const csv = [cab, ...filas].map((r) => r.map((v) => `"${(typeof v === 'number' ? String(v).replace('.', ',') : String(v)).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `analiticas_${this.planta.id}_${this.dias}d.csv` });
    link.click();
    URL.revokeObjectURL(link.href);
  }
}
