import { Controller } from '../core/Controller.js';
import { PanelView } from '../views/PanelView.js';
import { AnaliticaModel } from '../models/AnaliticaModel.js';
import { TareaModel } from '../models/TareaModel.js';
import { NoConformidadModel } from '../models/NoConformidadModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { ExplotacionModel } from '../models/ExplotacionModel.js';
import { evaluarAnalitica, evaluarParametro, conformidadSerie } from '../models/calidad.js';
import { editarAnalitica } from './shared/analiticaForm.js';
import { rellenarHuecos, diasHasta, media } from '../utils/series.js';

/** ¿Tiene el documento algún valor numérico distinto de 0? */
const CAMPOS_META = new Set(['planta', 'fecha', 'creadoEn', 'modificadoEn', 'validadoEn', 'actualizadoEn', 'creadoPor', 'modificadoPor', 'validadoPor', 'actualizadoPor', 'validado', 'origen', 'id']);
function conDatos(doc) {
  const hay = (v) => (typeof v === 'number' ? v !== 0 : v && typeof v === 'object' ? Object.values(v).some(hay) : false);
  return Object.entries(doc || {}).some(([k, v]) => !CAMPOS_META.has(k) && hay(v));
}

const DIAS = 30;          // días que se ven en las gráficas
const DIAS_CARGA = 60;    // últimos días cargados que se leen, sean de la fecha que sean

const PLANTA_KEY = 'sgi-planta';

export class PanelController extends Controller {
  async mount(container) {
    const { db, session } = this.ctx;
    const plantas = ConfigModel.plantas(session.config);
    this.planta = plantas.find((p) => p.id === localStorage.getItem(PLANTA_KEY)) || plantas[0];

    const h = new Date().getHours();
    this.view = new PanelView(container).bind({
      planta: (id) => this.cambiarPlanta(id),
      nueva: () => editarAnalitica(this, { planta: this.planta.id }),
      toggleTarea: (id) => this.toggleTarea(id),
    });
    this.view.render({
      saludo: h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches',
      nombre: session.nombre, plantas, planta: this.planta.id,
      puedeRegistrar: this.can('analiticas.crear'),
    });

    this.analiticas = this.use(new AnaliticaModel(db));
    this.explotacion = this.use(new ExplotacionModel(db));
    this.analiticas.on('change', () => this.pintarCalidad());
    this.explotacion.on('change', () => this.pintarCalidad());
    const avisar = (que) => (e) => this.ctx.toast.error(`No se pudieron leer ${que}: ${e?.message || e}`);
    this.analiticas.on('error', avisar('las analíticas'));
    this.explotacion.on('error', avisar('los datos de explotación (caudal y energía)'));
    this.analiticas.watchUltimas(this.planta.id, DIAS_CARGA);
    this.explotacion.watchUltimos(this.planta.id, DIAS_CARGA);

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
    this.explotacion.watchUltimos(this.planta.id, DIAS_CARGA);
  }

  pintarCalidad() {
    const limites = ConfigModel.limites(this.session.config);
    const ids = (this.planta.parametros || Object.keys(limites)).filter((id) => limites[id]);
    const items = this.analiticas.items; // desc
    const explot = this.explotacion.items; // desc

    // Último día con datos subidos (analítica o explotación)
    // (se ignoran días guardados con todo a 0 o vacío)
    const ultimoDia = [items.find(conDatos)?.fecha, explot.find(conDatos)?.fecha].filter(Boolean).sort().at(-1) || null;
    const porFecha = Object.fromEntries(items.map((a) => [a.fecha, a]));
    const exPorFecha = Object.fromEntries(explot.map((x) => [x.fecha, x]));

    // Efluente del último día: lo que no se analizó ese día se muestra a 0
    const ultima = ultimoDia ? porFecha[ultimoDia] || null : null;
    const evaluacion = evaluarAnalitica(ultima, limites, ids);

    // Ventana de 30 días que termina en el último día cargado
    const labels = ultimoDia ? diasHasta(ultimoDia, DIAS) : [];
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

    // Caudal de entrada y consumo eléctrico
    const qBruto = labels.map((f) => exPorFecha[f]?.caudalEntrada ?? porFecha[f]?.caudal ?? null);
    const eBruto = labels.map((f) => exPorFecha[f]?.consumoKwh ?? null);
    const caudal = rellenarHuecos(qBruto);
    const energia = rellenarHuecos(eBruto);
    const real = (arr) => arr.map((v) => (v ? Number(v) : null));
    const qReal = real(qBruto), eReal = real(eBruto);
    const ratios = labels.map((_, i) => (qReal[i] && eReal[i] ? eReal[i] / qReal[i] : null));

    const evals = enVentana.map((a) => evaluarAnalitica(a, limites, ids)).filter((e) => e.estado !== 'sin_dato');
    const conformidad30 = evals.length ? (evals.filter((e) => e.estado !== 'incumple').length / evals.length) * 100 : null;
    const conf = conformidadSerie(enVentana, limites, ids.filter((i) => ['dqo', 'dbo5'].includes(i)));

    this.view.renderCalidad({
      ultima, ultimoDia, evaluacion, planta: this.planta, serie: { labels, series }, conformidad30,
      rendDQO: conf.dqo?.mediaRendimiento ?? null, rendDBO: conf.dbo5?.mediaRendimiento ?? null,
    });
    this.view.renderExplotacion({
      labels, caudal, energia,
      resumen: {
        qMedia: media(qReal), qUlt: qReal.at(-1), eMedia: media(eReal), eUlt: eReal.at(-1),
        ratio: media(ratios), eTotal: eReal.some((v) => v) ? eReal.reduce((s, v) => s + (v || 0), 0) : null,
      },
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
