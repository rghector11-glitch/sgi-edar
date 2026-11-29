import { Controller } from '../core/Controller.js';
import { PanelView } from '../views/PanelView.js';
import { AnaliticaModel } from '../models/AnaliticaModel.js';
import { TareaModel } from '../models/TareaModel.js';
import { NoConformidadModel } from '../models/NoConformidadModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { evaluarAnalitica, evaluarParametro, conformidadSerie } from '../models/calidad.js';
import { editarAnalitica } from './shared/analiticaForm.js';
import { isoDate } from '../utils/format.js';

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
    this.analiticas.on('change', () => this.pintarCalidad());
    this.analiticas.watchPlanta(this.planta.id, 30);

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
    this.analiticas.watchPlanta(this.planta.id, 30);
  }

  pintarCalidad() {
    const limites = ConfigModel.limites(this.session.config);
    const ids = this.planta.parametros || Object.keys(limites);
    const items = this.analiticas.items; // desc
    const ultima = items[0] || null;
    const evaluacion = evaluarAnalitica(ultima, limites, ids);

    // Serie 30 días como % del límite
    const asc = [...items].reverse();
    const labels = [];
    for (let i = 29; i >= 0; i--) labels.push(isoDate(new Date(Date.now() - i * 864e5)));
    const porFecha = Object.fromEntries(asc.map((a) => [a.fecha, a]));
    const series = ids.filter((id) => limites[id]).map((id) => ({
      nombre: limites[id].nombre,
      data: labels.map((f) => {
        const a = porFecha[f];
        const ev = a ? evaluarParametro(limites[id], a.entrada?.[id], a.salida?.[id]) : null;
        return ev && ev.ratio !== null ? Math.round(ev.ratio * 1000) / 10 : null;
      }),
    }));

    const evals = items.map((a) => evaluarAnalitica(a, limites, ids)).filter((e) => e.estado !== 'sin_dato');
    const conformidad30 = evals.length ? (evals.filter((e) => e.estado !== 'incumple').length / evals.length) * 100 : null;
    const conf = conformidadSerie(items, limites, ids.filter((i) => ['dqo', 'dbo5'].includes(i)));

    this.view.renderCalidad({
      ultima, evaluacion, planta: this.planta, serie: { labels, series }, conformidad30,
      rendDQO: conf.dqo?.mediaRendimiento ?? null, rendDBO: conf.dbo5?.mediaRendimiento ?? null,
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
