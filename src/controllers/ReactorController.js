import { Controller } from '../core/Controller.js';
import { ReactorView, METRICAS } from '../views/ReactorView.js';
import { ReactorModel } from '../models/ReactorModel.js';
import { umbralesDe } from '../config/umbrales.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { calcular, consejoPurga, aplicarMediaEdad, desglose, rangosDeUmbrales } from '../models/reactor/calculos.js';
import { escapeHtml as e } from '../utils/format.js';
import { imprimirInformeReactor } from '../ui/informeReactor.js';
import { isoDate } from '../utils/format.js';

const toNum = (v) => { if (v == null || String(v).trim() === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };

/** Reactor biológico: indicadores diarios, purga, decantador, simulador y tendencias. */
export class ReactorController extends Controller {
  async mount(container) {
    this.model = this.use(new ReactorModel(this.ctx.db));
    this.lineas = ConfigModel.plantas(this.session.config);
    this.linea = localStorage.getItem('sgi-planta-reactor') || this.lineas[0].id;
    if (!this.lineas.some((l) => l.id === this.linea)) this.linea = this.lineas[0].id;
    this.dias = 60;
    this.metrica = 'edad';

    this.view = new ReactorView(container).bind({
      linea: (id) => { this.linea = id; localStorage.setItem('sgi-planta-reactor', id); this.cargar(); },
      dias: (d) => { this.dias = d; this.cargar(); },
      dia: (f) => this.irDia(f),
      irDia: (f) => { this.irDia(f); window.scrollTo({ top: 0, behavior: 'smooth' }); },
      diaAnt: () => this.seleccionar(Math.max(0, this.idx - 1)),
      diaSig: () => this.seleccionar(Math.min(this.lista.length - 1, this.idx + 1)),
      sim: (k, v, tipo) => this.simular(k, v, tipo),
      simReset: () => this.reiniciarSim(),
      metrica: (m) => { this.metrica = m; this.view.renderGrafica(this.lista, this.res, m, this.inst); },
      parametros: () => this.editarParametros(),
      csv: () => this.csv(),
      informe: () => this.informe(),
      desglose: (k) => this.verDesglose(k),
    });
    this.view.render({ lineas: this.lineas, linea: this.linea, dias: this.dias, puedeConfigurar: this.can('reactor.configurar') });
    await this.cargar();
  }

  async cargar() {
    const [inst, lista] = await Promise.all([this.model.parametros(this.linea), this.model.periodo(this.linea, this.dias)]);
    this.inst = inst;
    inst.rangos = rangosDeUmbrales(umbralesDe(this.session.config, this.linea));
    this.lista = lista;
    this.view.renderAviso({ ...inst, volumen: inst.volumen || lista.find((x) => x.d.volumen)?.d.volumen }, this.can('reactor.configurar'));
    if (!lista.length) return this.view.renderVacio();
    this.res = aplicarMediaEdad(lista.map((x) => calcular(x.d, inst)));
    // Día por defecto: el último con datos del reactor
    let idx = lista.length - 1;
    while (idx > 0 && !lista[idx].tieneReactor) idx--;
    this.view.renderCuerpo({ lista, idx, inst });
    this.view.renderTabla(lista, this.res, idx);
    this.view.renderGrafica(lista, this.res, this.metrica, inst);
    this.seleccionar(idx);
  }

  /** Cómo se calcula un indicador, con los números del día y avisos de datos raros. */
  verDesglose(k) {
    const r = this.res?.[this.idx];
    const x = this.lista?.[this.idx];
    if (!r) return;
    const dz = desglose(k, r);
    if (!dz) return;
    this.ctx.modal.open({
      titulo: dz.titulo, subtitulo: `Día ${x.fecha.split('-').reverse().join('/')}${x.dboDe && ['fm', 'cv'].includes(k) ? ` · DBO₅ del ${x.dboDe.split('-').reverse().join('/')}` : ''}`, ancho: 620,
      body: `<p class="rx-f">${e(dz.formula)}</p>
        <ol class="rx-pasos">${dz.pasos.map((p) => `<li>${e(p)}</li>`).join('')}</ol>
        ${dz.avisos.length ? `<div class="alerta warn" style="margin-top:14px"><div><b>Revisa estos datos</b><ul style="margin:4px 0 0;padding-left:18px">${dz.avisos.map((a) => `<li>${e(a)}</li>`).join('')}</ul></div></div>` : '<p class="muted sm" style="margin-top:12px">Los datos de entrada están dentro de lo normal.</p>'}
        <p class="muted sm" style="margin-top:12px">Los datos salen del Excel diario (Carga de datos) y de «Instalación». Un 0 o una celda vacía se trata como «sin dato».</p>`,
    });
  }

  irDia(f) { const i = this.lista.findIndex((x) => x.fecha === f); if (i >= 0) this.seleccionar(i); }

  seleccionar(i) {
    this.idx = i;
    const x = this.lista[i], r = this.res[i];
    const sel = this.view.$('[data-dia]');
    if (sel) sel.value = x.fecha;
    this.view.$$('tr[data-v]').forEach((tr) => tr.classList.toggle('sel', tr.dataset.v === x.fecha));
    this.view.renderDia(x, r, this.inst);
    this.view.renderPurga(r, consejoPurga(r));
    this.view.renderDecantador(r, this.inst);
    this.reiniciarSim();
  }

  /* ── Simulador ── */
  reiniciarSim() {
    const d = this.lista[this.idx].d;
    this.sim = { q: d.q, qPur: d.qPur, qRec: d.qRec, ssr: d.ssr, ssrec: d.ssrec, dboIn: d.dboIn, objetivo: this.inst.edadObjetivo ?? 15 };
    this.view.renderSimEntradas(this.sim, this.sim);
    this.pintarSim();
  }

  simular(k, v, tipo) {
    this.sim[k] = toNum(v);
    this.view.syncSim(k, v, tipo);
    this.pintarSim();
  }

  pintarSim() {
    const x = this.lista[this.idx];
    const { objetivo, ...cambios } = this.sim;
    const r = calcular({ ...x.d, ...cambios }, { ...this.inst, edadObjetivo: objetivo || 15 });
    const real = calcular(x.d, { ...this.inst, edadObjetivo: objetivo || 15 });
    this.view.renderSimResultado(real, r, consejoPurga(r));
  }

  /* ── Parámetros de la instalación ── */
  async editarParametros() {
    const l = this.lineas.find((x) => x.id === this.linea);
    const d = await this.ctx.modal.form({
      titulo: `Instalación · ${l.nombre}`, subtitulo: 'Datos fijos para los cálculos del reactor y del decantador', ancho: 520,
      valores: this.inst,
      campos: [
        { name: 'volumen', label: 'Volumen del reactor biológico', type: 'number', step: 'any', min: 0, unit: 'm³', full: true, help: 'Si lo dejas vacío se usa el que venga en el Excel diario.' },
        { name: 'edadObjetivo', label: 'Edad del fango objetivo', type: 'number', step: 0.5, min: 1, unit: 'd', required: true },
        { type: 'section', label: 'Decantador secundario' },
        { name: 'supDec', label: 'Superficie útil', type: 'number', step: 'any', min: 0, unit: 'm²' },
        { name: 'altDec', label: 'Altura útil', type: 'number', step: 'any', min: 0, unit: 'm' },
      ],
    });
    if (!d) return;
    await this.run(() => this.model.guardarParametros(this.linea, d, this.session.firma()), 'Parámetros guardados.');
    await this.cargar();
  }

  csv() {
    if (!this.lista?.length) return this.ctx.toast.warn('No hay datos.');
    const cols = [['Fecha', (x) => x.fecha], ['Q (m3/d)', (x) => x.d.q], ['SS reactor (mg/L)', (x) => x.d.ssr], ['SS recirculacion (mg/L)', (x) => x.d.ssrec], ['Q purga (m3/d)', (x) => x.d.qPur], ['Q recirculacion (m3/d)', (x) => x.d.qRec], ['DBO5 entrada (mg/L)', (x) => x.d.dboIn],
      ...METRICAS.map((m) => [`${m.t} (${m.u})`, (x, r) => (r[m.k] == null ? '' : +r[m.k].toFixed(m.dec))]), ['Purga necesaria (m3/d)', (x, r) => (r.qPurgaNec == null ? '' : Math.round(r.qPurgaNec))]];
    const filas = this.lista.map((x, i) => cols.map(([, f]) => { const v = f(x, this.res[i]); return `"${typeof v === 'number' ? String(v).replace('.', ',') : v ?? ''}"`; }).join(';'));
    const blob = new Blob(['﻿' + [cols.map(([t]) => t).join(';'), ...filas].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `reactor-${this.linea}-${isoDate()}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  informe() {
    if (!this.lista?.length) return this.ctx.toast.warn('No hay datos para el informe.');
    const l = this.lineas.find((x) => x.id === this.linea);
    imprimirInformeReactor({
      linea: l, inst: this.inst, lista: this.lista, res: this.res, idx: this.idx,
      instalacion: this.session.config?.nombre, appName: this.ctx.appName, autor: this.session.nombre,
    });
  }
}
