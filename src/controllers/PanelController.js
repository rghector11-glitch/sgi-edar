import { Controller } from '../core/Controller.js';
import { PanelView } from '../views/PanelView.js';
import { AnaliticaModel } from '../models/AnaliticaModel.js';
import { TareaModel } from '../models/TareaModel.js';
import { NoConformidadModel } from '../models/NoConformidadModel.js';
import { umbralesDe, nivel } from '../config/umbrales.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { ExplotacionModel } from '../models/ExplotacionModel.js';
import { evaluarAnalitica, evaluarParametro, conformidadSerie } from '../models/calidad.js';
import { editarAnalitica } from './shared/analiticaForm.js';
import { rellenarHuecos, diasHasta, media, mesesHasta } from '../utils/series.js';

/** ¿Tiene el documento algún valor numérico distinto de 0? */
const CAMPOS_META = new Set(['planta', 'fecha', 'creadoEn', 'modificadoEn', 'validadoEn', 'actualizadoEn', 'creadoPor', 'modificadoPor', 'validadoPor', 'actualizadoPor', 'validado', 'origen', 'id']);
function conDatos(doc) {
  const hay = (v) => (typeof v === 'number' ? v !== 0 : v && typeof v === 'object' ? Object.values(v).some(hay) : false);
  return Object.entries(doc || {}).some(([k, v]) => !CAMPOS_META.has(k) && hay(v));
}

const DIAS = 30;          // días que se ven en las gráficas
const DIAS_CARGA = 60;    // últimos días cargados que se leen, sean de la fecha que sean

const PLANTA_KEY = 'sgi-planta';
const PERIODO_KEY = 'sgi-panel-periodo';
/** Periodos de las gráficas de caudal y energía (docs = días que se leen). */
export const PERIODOS = {
  30: { t: '30 días', docs: 60 },
  90: { t: '90 días', docs: 120 },
  365: { t: '1 año', docs: 400, mensual: true },
};

/** ¿Tiene la analítica algún resultado de laboratorio (distinto de 0) en los parámetros del panel? */
const conLab = (a, ids) => ids.some((id) => Number(a?.salida?.[id]) || Number(a?.entrada?.[id]));

export class PanelController extends Controller {
  async mount(container) {
    const { db, session } = this.ctx;
    const plantas = ConfigModel.plantas(session.config);
    this.planta = plantas.find((p) => p.id === localStorage.getItem(PLANTA_KEY)) || plantas[0];
    this.periodo = PERIODOS[localStorage.getItem(PERIODO_KEY)] ? localStorage.getItem(PERIODO_KEY) : '30';

    const h = new Date().getHours();
    this.view = new PanelView(container).bind({
      planta: (id) => this.cambiarPlanta(id),
      nueva: () => editarAnalitica(this, { planta: this.planta.id }),
      toggleTarea: (id) => this.toggleTarea(id),
      periodo: (p) => this.cambiarPeriodo(p),
    });
    this.view.render({
      saludo: h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches',
      nombre: session.nombre, plantas, planta: this.planta.id,
      puedeRegistrar: this.can('analiticas.crear'),
      periodos: Object.entries(PERIODOS).map(([k, v]) => ({ k, t: v.t })), periodo: this.periodo,
    });

    this.analiticas = this.use(new AnaliticaModel(db));
    this.explotacion = this.use(new ExplotacionModel(db));
    this.analiticas.on('change', () => this.pintarCalidad());
    this.explotacion.on('change', () => { this.pintarCalidad(); this.pintarExplotacion(); });
    this.analiticas.on('change', () => this.pintarExplotacion());
    const avisar = (que) => (e) => this.ctx.toast.error(`No se pudieron leer ${que}: ${e?.message || e}`);
    this.analiticas.on('error', avisar('las analíticas'));
    this.explotacion.on('error', avisar('los datos de explotación (caudal y energía)'));
    this.analiticas.watchUltimas(this.planta.id, DIAS_CARGA);
    this.explotacion.watchUltimos(this.planta.id, PERIODOS[this.periodo].docs);

    this.tareas = this.use(new TareaModel(db));
    this.nc = this.use(new NoConformidadModel(db));
    this.tareas.on('change', () => this.pintarTareas());
    this.nc.on('change', () => this.pintarTareas());
    this.tareas.watchTodas();
    this.nc.watchTodas();
  }

  cambiarPlanta(id) {
    const plantas = ConfigModel.plantas(this.session.config);
    this.planta = plantas.find((p) => p.id === id) || plantas[0];
    localStorage.setItem(PLANTA_KEY, this.planta.id);
    this.view.setPlanta(this.planta.id);
    this.analiticas.watchUltimas(this.planta.id, DIAS_CARGA);
    this.explotacion.watchUltimos(this.planta.id, PERIODOS[this.periodo].docs);
  }

  cambiarPeriodo(p) {
    if (!PERIODOS[p] || p === this.periodo) return;
    this.periodo = p;
    localStorage.setItem(PERIODO_KEY, p);
    this.view.setPeriodo(p);
    this.explotacion.watchUltimos(this.planta.id, PERIODOS[p].docs);
  }

  pintarCalidad() {
    const limites = ConfigModel.limites(this.session.config, this.planta.id);
    const ids = (this.planta.parametros || Object.keys(limites)).filter((id) => limites[id]);
    const items = this.analiticas.items; // desc
    const explot = this.explotacion.items; // desc

    // Último día con datos subidos (analítica o explotación)
    // (se ignoran días guardados con todo a 0 o vacío)
    const ultimoDia = [items.find(conDatos)?.fecha, explot.find(conDatos)?.fecha].filter(Boolean).sort().at(-1) || null;
    const porFecha = Object.fromEntries(items.map((a) => [a.fecha, a]));

    // Efluente: última analítica con resultados de laboratorio;
    // los parámetros que no se analizaron ese día se muestran a 0
    const ultima = items.find((a) => conLab(a, ids)) || null;
    const evaluacion = evaluarAnalitica(ultima, limites, ids);

    // Ventana de 30 días que termina en la última analítica (o en el último día cargado)
    const fin = ultima?.fecha || ultimoDia;
    const labels = fin ? diasHasta(fin, DIAS) : [];
    const desde = labels[0];
    const enVentana = items.filter((a) => a.fecha >= desde);

    // Tendencia como % del límite; huecos y ceros se interpolan
    const series = ids.map((id) => {
      const bruto = labels.map((f) => {
        const a = porFecha[f];
        const ev = a ? evaluarParametro(limites[id], a.entrada?.[id], a.salida?.[id]) : null;
        return ev && ev.ratio !== null ? Math.round(ev.ratio * 1000) / 10 : null;
      });
      return { nombre: limites[id].nombre, ...rellenarHuecos(bruto) };
    }).filter((s) => s.data.some((v) => v !== null));

    const evals = enVentana.map((a) => evaluarAnalitica(a, limites, ids)).filter((e) => e.estado !== 'sin_dato');
    const conformidad30 = evals.length ? (evals.filter((e) => e.estado !== 'incumple').length / evals.length) * 100 : null;
    const conf = conformidadSerie(enVentana, limites, ids.filter((i) => ['dqo', 'dbo5'].includes(i)));

    this.view.renderCalidad({
      ultima, ultimoDia: ultima?.fecha || null, evaluacion, planta: this.planta, serie: { labels, series }, conformidad30,
      rendDQO: conf.dqo?.mediaRendimiento ?? null, rendDBO: conf.dbo5?.mediaRendimiento ?? null,
    });
  }

  /** Gráficas de caudal de entrada y consumo eléctrico en el periodo elegido. */
  pintarExplotacion() {
    const P = PERIODOS[this.periodo];
    const explot = this.explotacion.items; // desc
    const porFecha = Object.fromEntries(this.analiticas.items.map((a) => [a.fecha, a]));
    const exPorFecha = Object.fromEntries(explot.map((x) => [x.fecha, x]));
    const ultimoDia = explot.find(conDatos)?.fecha || this.analiticas.items.find(conDatos)?.fecha || null;
    const dias = ultimoDia ? diasHasta(ultimoDia, Number(this.periodo)) : [];

    const num = (v) => (v ? Number(v) || null : null); // 0 = no medido
    const qDia = dias.map((f) => num(exPorFecha[f]?.caudalEntrada ?? porFecha[f]?.caudal));
    const eDia = dias.map((f) => num(exPorFecha[f]?.consumoKwh));
    const ratios = dias.map((_, i) => (qDia[i] && eDia[i] ? eDia[i] / qDia[i] : null));
    const resumen = { qMedia: media(qDia), qUlt: qDia.findLast((v) => v), eMedia: media(eDia), ratio: media(ratios) };
    resumen.ratioNivel = nivel(umbralesDe(this.session.config, this.planta.id).kwh, resumen.ratio);

    let labels, qSerie, eSerie;
    if (P.mensual && ultimoDia) {
      // 1 año: media diaria de cada mes (m³/d y kWh/d)
      const meses = mesesHasta(ultimoDia, 12);
      const mediaMes = (serie, m) => media(serie.filter((_, i) => dias[i].startsWith(m)));
      labels = meses.map((m) => ({ k: m, mes: true }));
      qSerie = meses.map((m) => mediaMes(qDia, m));
      eSerie = meses.map((m) => mediaMes(eDia, m));
    } else {
      labels = dias.map((f) => ({ k: f }));
      qSerie = qDia; eSerie = eDia;
    }
    this.view.renderExplotacion({
      labels, mensual: !!P.mensual, desde: dias[0], hasta: dias.at(-1),
      caudal: rellenarHuecos(qSerie), energia: rellenarHuecos(eSerie), resumen,
    });
  }

  pintarTareas() {
    const esOperador = this.session.rol === 'operador';
    const uid = esOperador ? this.session.uid : null;
    this.view.renderTareas({
      items: this.tareas.pendientes(uid),
      titulo: esOperador ? 'Mis tareas' : 'Tareas pendientes',
      puedeCompletar: (t) => this.puedeCompletar(t),
      pendientes: this.tareas.pendientes(uid).length,
      vencidas: this.tareas.vencidas(uid).length,
      ncAbiertas: this.nc.abiertas().length,
    });
  }

  puedeCompletar(t) {
    if (!this.can('tareas.completar')) return false;
    return this.session.rol !== 'operador' || t.asignadoA?.uid === this.session.uid;
  }

  async toggleTarea(id) {
    const t = this.tareas.items.find((x) => x.id === id);
    if (!t || !this.puedeCompletar(t)) return;
    if (t.estado === 'completada') await this.run(() => this.tareas.reabrir(id));
    else await this.run(() => this.tareas.completar(id, this.session.firma()), 'Tarea completada.');
  }
}
