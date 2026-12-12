import { Controller } from '../core/Controller.js';
import { SinopticoView } from '../views/SinopticoView.js';
import { ReactorModel } from '../models/ReactorModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { calcular, aplicarMediaEdad, rangosDeUmbrales, rangoDe, estadoRango } from '../models/reactor/calculos.js';
import { umbralesDe, nivel } from '../config/umbrales.js';
import { evaluarAnalitica } from '../models/calidad.js';
import { PARAMETROS } from '../config/app.config.js';
import { isoDate } from '../utils/format.js';

/**
 * Sinóptico de planta: esquema del proceso con los valores del último día de cada etapa,
 * coloreados con los umbrales de alerta de la línea.
 */
export class SinopticoController extends Controller {
  async mount(container, params) {
    this.lineas = ConfigModel.plantas(this.session.config);
    this.linea = params?.query?.linea || this.lineas[0]?.id;
    this.model = new ReactorModel(this.ctx.db);
    this.fecha = params?.query?.fecha && params.query.fecha <= isoDate() ? params.query.fecha : isoDate();
    this.elegida = !!params?.query?.fecha; // los avisos de «dato anterior» solo si se eligió una fecha
    this.view = new SinopticoView(container).bind({
      linea: (id) => { this.linea = id; this.cargar(); },
      fecha: (f) => { this.elegida = true; this.fecha = f && f <= isoDate() ? f : isoDate(); this.cargar(); },
      dia: (n) => { this.elegida = true; const d = new Date(this.fecha + 'T12:00:00'); d.setDate(d.getDate() + n); this.fecha = isoDate(d) > isoDate() ? isoDate() : isoDate(d); this.cargar(); },
      ir: (ruta) => this.ctx.router.go(ruta),
    });
    this.view.render({ lineas: this.lineas, linea: this.linea, fecha: this.fecha, hoy: isoDate() });
    await this.cargar();
  }

  async cargar() {
    const linea = this.linea, fecha = this.fecha;
    const config = this.session.config;
    const umb = umbralesDe(config, linea);
    const hasta = fecha;
    this.view.setFecha(fecha, isoDate());
    const q = { where: [['planta', '==', linea], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'], limit: 20 };
    const [inst, lista, analiticas, explot] = await Promise.all([
      this.model.parametros(linea), this.model.periodo(linea, 30, hasta),
      this.ctx.db.query('analiticas', q), this.ctx.db.query('explotacion', { ...q, limit: 60 }),
    ]);
    if (linea !== this.linea || fecha !== this.fecha) return; // se cambió de línea o de fecha mientras cargaba
    inst.rangos = rangosDeUmbrales(umb);

    // Reactor: último día con datos del biológico
    const res = lista.length ? aplicarMediaEdad(lista.map((x) => calcular(x.d, inst))) : [];
    let i = lista.length - 1;
    while (i > 0 && !lista[i].tieneReactor) i--;
    const r = res[i] || null, dia = lista[i] || null;
    const est = (k, v) => estadoRango(v, rangoDe(k, inst));

    // Calidad: última analítica con resultados de laboratorio
    const ids = PARAMETROS.map((p) => p.id);
    const an = analiticas.find((a) => ids.some((id) => Number(a?.salida?.[id]) || Number(a?.entrada?.[id]))) || null;
    const ev = an ? evaluarAnalitica(an, ConfigModel.limites(config, linea)) : null;

    // Energía: último día con caudal y consumo
    const ex = explot.find((x) => Number(x.caudalEntrada) && Number(x.consumoKwh)) || null;
    const kwh = ex ? Number(ex.consumoKwh) / Number(ex.caudalEntrada) : null;

    // Fangos: última sequedad del fango deshidratado y media de los últimos 30 días con dato
    const conSeq = explot.filter((x) => Number(x.fangos?.sequedad) > 0);
    const desde30 = isoDate(new Date(new Date(hasta + 'T12:00:00').getTime() - 30 * 864e5));
    const ult30 = conSeq.filter((x) => x.fecha >= desde30).map((x) => Number(x.fangos.sequedad));
    const seq = conSeq[0] ? Number(conSeq[0].fangos.sequedad) : null;
    const fangos = seq == null ? null : { sequedad: seq, fecha: conSeq[0].fecha, nivel: nivel(umb.sequedad, seq), media30: ult30.length ? ult30.reduce((a, b) => a + b, 0) / ult30.length : null, n30: ult30.length };

    this.view.renderEsquema({
      fecha, avisarAtraso: !!this.elegida, fangos,
      linea: this.lineas.find((l) => l.id === linea),
      dia: dia?.fecha || null,
      reactor: r && {
        q: r.q ?? dia?.d.q, od: r.od ?? dia?.d.od, mlss: r.mlss, edad: r.edad, fm: r.fm, ivf: r.ivf, ir: r.ir, trh: r.trh,
        qPur: r.entradas?.Qw, qRec: r.entradas?.Qr, salPurga: r.salPurga, lecho: r.lecho, chs: r.chs, css: r.css,
        est: { od: est('od', r.od ?? dia?.d.od), mlss: est('mlss', r.mlss), edad: est('edad', r.edad), fm: est('fm', r.fm), ivf: est('ivf', r.ivf), ir: est('ir', r.ir), trh: est('trh', r.trh), cv: est('cv', r.cv) },
        cv: r.cv,
      },
      calidad: an && {
        fecha: an.fecha, estado: ev.estado,
        params: ev.parametros,
        extra: { ph: an.extra?.ph, turb: an.extra?.turb },
        nivelExtra: { ph: nivel(umb.ph, an.extra?.ph), turb: nivel(umb.turb, an.extra?.turb) },
        entrada: an.entrada || {},
      },
      energia: ex && { fecha: ex.fecha, kwh, nivel: nivel(umb.kwh, kwh), consumo: Number(ex.consumoKwh), caudal: Number(ex.caudalEntrada) },
    });
  }
}
