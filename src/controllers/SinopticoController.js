import { Controller } from '../core/Controller.js';
import { SinopticoView } from '../views/SinopticoView.js';
import { ReactorModel } from '../models/ReactorModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { calcular, aplicarMediaEdad, rangosDeUmbrales, rangoDe, estadoRango, consejoPurga } from '../models/reactor/calculos.js';
import { umbralesDe, nivel } from '../config/umbrales.js';
import { evaluarAnalitica } from '../models/calidad.js';
import { PARAMETROS } from '../config/app.config.js';
import { isoDate, num, fechaCorta } from '../utils/format.js';

const ROTAR_S = 20;              // segundos que se muestra cada línea al alternar
const REFRESCO_MS = 5 * 60e3;    // vuelve a leer los datos cada 5 min si se está viendo hoy
const PREF = 'sgi.sala.';
const uC = (u) => String(u || '').split(' ')[0];
const leerPref = (k, def) => { try { const v = localStorage.getItem(PREF + k); return v == null ? def : v === '1'; } catch { return def; } };
const guardarPref = (k, v) => { try { localStorage.setItem(PREF + k, v ? '1' : '0'); } catch { /* sin almacenamiento */ } };

/** Indicadores del reactor que generan alertas, con qué revisar si salen bajos o altos. */
const RX = {
  od: { t: 'Oxígeno disuelto', u: 'mg/L', d: 1, bajo: 'Revisar consigna y funcionamiento de las soplantes.', alto: 'Posible exceso de aireación: ajustar la consigna.' },
  mlss: { t: 'SS reactor', u: 'mg/L', d: 0, bajo: 'Reducir la purga para recuperar biomasa.', alto: 'Aumentar la purga.' },
  edad: { t: 'Edad del fango', u: 'd', d: 1, bajo: 'Reducir la purga.', alto: 'Aumentar la purga.' },
  fm: { t: 'Carga másica F/M', u: '', d: 3, bajo: 'Carga baja: valorar reducir la biomasa con la purga.', alto: 'Carga alta: vigilar el efluente y la aireación.' },
  ivf: { t: 'IVF', u: 'mL/g', d: 0, bajo: 'Fango muy denso: revisar la edad del fango.', alto: 'Riesgo de bulking: observar filamentosas al microscopio.' },
  ir: { t: 'Recirculación', u: '%', d: 0, bajo: 'Revisar el caudal de recirculación.', alto: 'Revisar el caudal de recirculación.' },
  trh: { t: 'Tiempo de retención', u: 'h', d: 1, bajo: 'Revisar el caudal de entrada.', alto: 'Revisar el caudal de entrada.' },
};

/**
 * Sala de control: pantalla para dejar abierta (por ejemplo en un segundo monitor).
 * Rodea el sinóptico del proceso con la arqueta de salida, las alertas, la energía,
 * lo que toca hoy y el resumen del mes. Alterna entre líneas y avisa con sonido
 * cuando aparece una alarma nueva.
 */
export class SinopticoController extends Controller {
  async mount(container, params) {
    this.lineas = ConfigModel.plantas(this.session.config);
    this.linea = params?.query?.linea || this.lineas[0]?.id;
    this.model = new ReactorModel(this.ctx.db);
    this.fecha = params?.query?.fecha && params.query.fecha <= isoDate() ? params.query.fecha : isoDate();
    this.elegida = !!params?.query?.fecha; // los avisos de «dato anterior» solo si se eligió una fecha
    this.rotar = this.lineas.length > 1 && leerPref('rotar', true);
    this.sonido = leerPref('sonido', true);
    this.vista3d = leerPref('vista3d', false);
    this.monitor = false;
    this.vistos = {};          // alarmas ya conocidas por línea (para sonar solo con las nuevas)
    this.vistosGlobal = null;  // alarmas del centro de avisos ya conocidas
    this.restante = ROTAR_S;

    this.view = new SinopticoView(container).bind({
      linea: (id) => { this.linea = id; this.restante = ROTAR_S; this.cargar(); },
      fecha: (f) => { this.elegida = f !== isoDate(); this.fecha = f && f <= isoDate() ? f : isoDate(); this.cargar(); },
      dia: (n) => { const d = new Date(this.fecha + 'T12:00:00'); d.setDate(d.getDate() + n); this.fecha = isoDate(d) > isoDate() ? isoDate() : isoDate(d); this.elegida = this.fecha !== isoDate(); this.cargar(); },
      rotar: () => { this.rotar = !this.rotar; guardarPref('rotar', this.rotar); this.restante = ROTAR_S; this.tick(); },
      sonido: () => { this.sonido = !this.sonido; guardarPref('sonido', this.sonido); this.view.setSonido(this.sonido); if (this.sonido) this.pitar(1); },
      completa: () => this.view.pantallaCompleta(),
      vista: (v) => { this.vista3d = v === '3d'; guardarPref('vista3d', this.vista3d); this.view.setVista(this.vista3d); if (this.datos) this.pintar(); },
      // Modo monitor: pantalla completa con la maqueta 3D encuadrando toda la planta, para verla de lejos
      monitor: (on) => { this.monitor = typeof on === 'boolean' ? on : !this.monitor; if (this.datos) this.pintar(); this.view.setMonitor(this.monitor); },
      ir: (ruta) => this.ctx.router.go(ruta),
    });
    this.view.render({ lineas: this.lineas, linea: this.linea, fecha: this.fecha, hoy: isoDate(), rotar: this.rotar, sonido: this.sonido, multi: this.lineas.length > 1, vista3d: this.vista3d });

    this._onAvisos = () => this.avisosCambiados();
    window.addEventListener('sgi:avisos', this._onAvisos);
    this._reloj = setInterval(() => this.tick(), 1000);
    this._refresco = setInterval(() => { if (this.fecha === isoDate() && !document.hidden) this.cargar(); }, REFRESCO_MS);
    this.tick();
    await this.cargar();
  }

  destroy() {
    clearInterval(this._reloj);
    clearInterval(this._refresco);
    window.removeEventListener('sgi:avisos', this._onAvisos);
    super.destroy();
  }

  /** Cada segundo: reloj y cuenta atrás del cambio de línea. */
  tick() {
    if (this.rotar && this.lineas.length > 1 && !this._cargando) {
      this.restante -= 1;
      if (this.restante <= 0) {
        const i = this.lineas.findIndex((l) => l.id === this.linea);
        this.linea = this.lineas[(i + 1) % this.lineas.length].id;
        this.restante = ROTAR_S;
        this.cargar();
      }
    }
    this.view.setReloj({ ahora: new Date(), rotar: this.rotar, restante: this.restante, total: ROTAR_S, linea: this.linea });
  }

  /** Avisos del centro de avisos (los mantiene la barra superior en tiempo real). */
  get avisos() { return this.ctx.avisos?.lista || []; }
  get fuentes() { return this.ctx.avisos?.fuentes || {}; }

  avisosCambiados() {
    const malos = new Set(this.avisos.filter((a) => a.nivel === 'bad').map((a) => a.grupo + '|' + a.titulo + '|' + a.detalle));
    if (this.vistosGlobal && [...malos].some((k) => !this.vistosGlobal.has(k))) this.pitar();
    this.vistosGlobal = malos;
    if (this.datos) this.pintar();
  }

  async cargar() {
    const linea = this.linea, fecha = this.fecha;
    const config = this.session.config;
    const umb = umbralesDe(config, linea);
    const hasta = fecha;
    const mes0 = fecha.slice(0, 8) + '01';
    this._cargando = true;
    this.view.setLinea(linea);
    this.view.setFecha(fecha, isoDate());
    const q = { where: [['planta', '==', linea], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'], limit: 20 };
    let inst, lista, analiticas, explot, delMes;
    try {
      [inst, lista, analiticas, explot, delMes] = await Promise.all([
        this.model.parametros(linea), this.model.periodo(linea, 30, hasta),
        this.ctx.db.query('analiticas', q), this.ctx.db.query('explotacion', { ...q, limit: 62 }),
        this.ctx.db.query('analiticas', { where: [['planta', '==', linea], ['fecha', '>=', mes0], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'], limit: 62 }),
      ]);
    } catch (e) {
      console.error(e);
      this._cargando = false;
      if (linea === this.linea) this.view.error('No se pudieron leer los datos. Se volverá a intentar en unos minutos.');
      return;
    }
    this._cargando = false;
    if (linea !== this.linea || fecha !== this.fecha) return; // se cambió de línea o de fecha mientras cargaba
    inst.rangos = rangosDeUmbrales(umb);
    const limites = ConfigModel.limites(config, linea);

    // Reactor: último día con datos del biológico
    const res = lista.length ? aplicarMediaEdad(lista.map((x) => calcular(x.d, inst))) : [];
    let i = lista.length - 1;
    while (i > 0 && !lista[i].tieneReactor) i--;
    const r = res[i] || null, dia = lista[i] || null;
    const est = (k, v) => estadoRango(v, rangoDe(k, inst));

    // Calidad: última analítica con resultados de laboratorio
    const ids = PARAMETROS.map((p) => p.id);
    const conLab = (a) => ids.some((id) => Number(a?.salida?.[id]) || Number(a?.entrada?.[id]));
    const an = analiticas.find(conLab) || null;
    const ev = an ? evaluarAnalitica(an, limites) : null;

    // Energía: último día con caudal y consumo, y media de 30 días
    const conE = explot.filter((x) => Number(x.caudalEntrada) && Number(x.consumoKwh));
    const ex = conE[0] || null;
    const kwh = ex ? Number(ex.consumoKwh) / Number(ex.caudalEntrada) : null;
    const desde30 = isoDate(new Date(new Date(hasta + 'T12:00:00').getTime() - 30 * 864e5));
    const e30 = conE.filter((x) => x.fecha >= desde30).map((x) => Number(x.consumoKwh));

    // Fangos: última sequedad y media de 30 días
    const conSeq = explot.filter((x) => Number(x.fangos?.sequedad) > 0);
    const ult30 = conSeq.filter((x) => x.fecha >= desde30).map((x) => Number(x.fangos.sequedad));
    const seq = conSeq[0] ? Number(conSeq[0].fangos.sequedad) : null;
    const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

    // Resumen del mes
    const anMes = delMes.filter(conLab).map((a) => ({ a, ev: evaluarAnalitica(a, limites) })).filter((x) => x.ev.estado !== 'sin_dato');
    const fallos = anMes.filter((x) => x.ev.estado === 'incumple');
    const exMes = explot.filter((x) => x.fecha >= mes0);
    const qMes = exMes.map((x) => Number(x.caudalEntrada)).filter((x) => x > 0);
    const eMes = exMes.filter((x) => Number(x.caudalEntrada) && Number(x.consumoKwh));
    const tMes = exMes.filter((x) => Number(x.fangos?.toneladas) > 0);
    const seqMes = exMes.map((x) => Number(x.fangos?.sequedad)).filter((x) => x > 0);
    const rDqo = anMes.map((x) => x.ev.parametros.find((p) => p.id === 'dqo')?.rendimiento).filter((x) => x != null);
    const ncLista = this.fuentes.nc?.items || null;
    const msDe = (t) => (typeof t === 'number' ? t : t?.toMillis?.() ?? (t?.seconds ? t.seconds * 1000 : null));
    const ncMes = ncLista?.filter((n) => { const ms = msDe(n.abiertaEn); return ms && isoDate(new Date(ms)) >= mes0 && isoDate(new Date(ms)) <= hasta; }) || null;
    const finMes = new Date(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), 0).getDate();

    this.datos = {
      fecha, dia: dia?.fecha || null, avisarAtraso: !!this.elegida, umb,
      linea: this.lineas.find((l) => l.id === linea),
      reactor: r && {
        q: r.q ?? dia?.d.q, od: r.od ?? dia?.d.od, mlss: r.mlss, edad: r.edad, fm: r.fm, ivf: r.ivf, ir: r.ir, trh: r.trh,
        qPur: r.entradas?.Qw, qRec: r.entradas?.Qr, salPurga: r.salPurga, lecho: r.lecho, chs: r.chs, css: r.css,
        est: { od: est('od', r.od ?? dia?.d.od), mlss: est('mlss', r.mlss), edad: est('edad', r.edad), fm: est('fm', r.fm), ivf: est('ivf', r.ivf), ir: est('ir', r.ir), trh: est('trh', r.trh) },
        rango: Object.fromEntries(Object.keys(RX).map((k) => [k, rangoDe(k, inst)])),
        purga: consejoPurga(r),
      },
      calidad: an && {
        fecha: an.fecha, estado: ev.estado, params: ev.parametros,
        extra: { ph: an.extra?.ph, turb: an.extra?.turb },
        nivelExtra: { ph: nivel(umb.ph, an.extra?.ph), turb: nivel(umb.turb, an.extra?.turb) },
        entrada: an.entrada || {},
      },
      energia: ex && { fecha: ex.fecha, kwh, nivel: nivel(umb.kwh, kwh), consumo: Number(ex.consumoKwh), caudal: Number(ex.caudalEntrada), media30: media(e30) },
      fangos: seq == null ? null : { sequedad: seq, fecha: conSeq[0].fecha, nivel: nivel(umb.sequedad, seq), media30: media(ult30), n30: ult30.length },
      mes: {
        nombre: new Date(fecha + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long' }),
        dia: Number(fecha.slice(8, 10)), dias: finMes,
        muestras: anMes.length, conformes: anMes.length - fallos.length,
        fallo: fallos[0] ? { fecha: fallos[0].a.fecha, params: fallos[0].ev.parametros.filter((p) => p.estado === 'incumple').map((p) => p.nombre).join(', ') } : null,
        agua: qMes.length ? qMes.reduce((s, x) => s + x, 0) : null, aguaMedia: media(qMes),
        kwh: eMes.length ? eMes.reduce((s, x) => s + Number(x.consumoKwh), 0) / eMes.reduce((s, x) => s + Number(x.caudalEntrada), 0) : null,
        kwhTotal: eMes.length ? eMes.reduce((s, x) => s + Number(x.consumoKwh), 0) : null,
        toneladas: tMes.length ? tMes.reduce((s, x) => s + Number(x.fangos.toneladas), 0) : null, retiradas: tMes.length,
        seqMedia: media(seqMes),
        nc: ncLista ? { abiertas: this.fuentes.nc.abiertas().length, mes: ncMes.length, cerradasMes: ncMes.filter((n) => n.estado === 'cerrada').length } : null,
        rendDqo: media(rDqo), rendMin: limites.dqo?.reduccionMin ?? null,
      },
    };
    this.pintar(true);
  }

  /** Alertas de la línea mostrada: reactor, efluente, fangos, energía y el resto del centro de avisos. */
  alertas() {
    const d = this.datos, out = [];
    const R = d.reactor;
    if (R) Object.entries(RX).forEach(([k, x]) => {
      const n = R.est[k];
      if (n !== 'warn' && n !== 'bad') return;
      const v = R[k], rg = R.rango[k];
      const bajo = rg && v < rg.min;
      out.push({ nivel: n, clave: 'rx|' + k + '|' + n, titulo: `${x.t} ${num(v, x.d)}${x.u ? ' ' + x.u : ''}`, detalle: `${bajo ? 'Por debajo' : 'Por encima'} de ${rg?.txt || 'su banda'}. ${bajo ? x.bajo : x.alto}`, ruta: '/reactor' });
    });
    const C = d.calidad;
    if (C) C.params.filter((p) => ['incumple', 'alarma', 'vigilar'].includes(p.estado)).forEach((p) => {
      const n = p.estado === 'vigilar' ? 'warn' : 'bad';
      const pct = p.ratio != null ? Math.round(p.ratio * 100) : null;
      const txt = p.estado === 'incumple'
        ? `Supera el límite${p.limite ? ` de ${num(p.limite, p.decimales)} ${uC(p.unidad)}`.trimEnd() : ''}${pct != null ? ` (${pct} %)` : ''}. Registrar la NC y revisar el proceso.`
        : p.alertaRend && p.alertaRend !== 'ok' && p.alertaConc === 'ok' ? `Rendimiento ${num(p.rendimiento, 1)} % por debajo del umbral.` : `${p.estado === 'alarma' ? 'En umbral rojo' : 'En umbral de aviso'}${pct != null ? ` · ${pct} % del límite` : ''}.`;
      out.push({ nivel: n, clave: 'cal|' + p.id + '|' + p.estado, titulo: `${p.nombre} ${num(p.salida, p.decimales)} ${uC(p.unidad)}`.trimEnd(), detalle: txt, ruta: '/analiticas', fuerte: p.estado === 'incumple' });
    });
    if (C) [['ph', 'pH', ''], ['turb', 'Turbidez', 'NTU']].forEach(([k, t, u]) => {
      const n = C.nivelExtra[k];
      if (n === 'warn' || n === 'bad') out.push({ nivel: n, clave: 'cal|' + k + '|' + n, titulo: `${t} ${num(Number(C.extra[k]), 1)} ${u}`.trimEnd(), detalle: 'Fuera del umbral de la arqueta de salida.', ruta: '/analiticas' });
    });
    if (d.fangos && (d.fangos.nivel === 'warn' || d.fangos.nivel === 'bad')) out.push({ nivel: d.fangos.nivel, clave: 'seq|' + d.fangos.nivel, titulo: `Sequedad ${num(d.fangos.sequedad, 1)} %`, detalle: 'Fuera de la banda del fango deshidratado. Revisar polielectrolito y centrífuga.', ruta: '/procedimientos/sequedad' });
    if (d.energia && (d.energia.nivel === 'warn' || d.energia.nivel === 'bad')) out.push({ nivel: d.energia.nivel, clave: 'kwh|' + d.energia.nivel, titulo: `Consumo ${num(d.energia.kwh, 2)} kWh/m³`, detalle: 'Por encima del umbral de consumo específico.', ruta: '/panel' });
    // Resto del centro de avisos (calibraciones y tareas van a «Hoy toca»; la calidad de esta línea ya está arriba)
    this.avisos.filter((a) => !['calibraciones', 'tareas'].includes(a.grupo) && !(a.grupo === 'calidad' && a.planta === d.linea?.id))
      .forEach((a) => out.push({ ...a, clave: 'av|' + a.grupo + '|' + a.titulo }));
    // Primero las alarmas, y dentro de cada nivel las de esta línea antes que las generales
    const peso = (a) => (a.nivel === 'bad' ? 0 : 2) + (a.clave.startsWith('av|') ? 1 : 0) - (a.fuerte ? 0.5 : 0);
    return out.sort((a, b) => peso(a) - peso(b));
  }

  /** Lo pendiente para hoy: calibraciones a punto de vencer, tareas y la purga recomendada. */
  hoyToca() {
    const out = [];
    const { calibraciones, tareas, uid } = this.fuentes;
    calibraciones?.lista?.().filter((x) => ['vencido', 'critico', 'proximo'].includes(x.est.venc.k))
      .sort((a, b) => a.est.venc.orden - b.est.venc.orden).slice(0, 4)
      .forEach((x) => out.push({ nivel: x.est.venc.k === 'proximo' ? 'warn' : 'bad', titulo: `Calibrar ${x.tag}${x.descripcion ? ' · ' + x.descripcion : ''}`, detalle: x.est.venc.texto, ruta: '/calibraciones' }));
    const manana = isoDate(new Date(Date.now() + 864e5));
    tareas?.pendientes?.(uid).filter((t) => t.vence && t.vence <= manana).slice(0, 4).forEach((t) => {
      const v = t.vence < isoDate() ? 'bad' : t.vence === isoDate() ? 'warn' : null;
      out.push({ nivel: v, titulo: t.titulo, detalle: t.vence < isoDate() ? `Vencida el ${fechaCorta(t.vence)}` : t.vence === isoDate() ? 'Vence hoy' : 'Vence mañana', ruta: '/tareas' });
    });
    const P = this.datos.reactor?.purga;
    if (P && P.nivel !== 'ok') out.push({ nivel: null, titulo: 'Ajustar la purga', detalle: P.texto, ruta: '/reactor' });
    return out.sort((a, b) => (a.nivel === 'bad' ? 0 : a.nivel === 'warn' ? 1 : 2) - (b.nivel === 'bad' ? 0 : b.nivel === 'warn' ? 1 : 2)).slice(0, 4);
  }

  pintar(nuevaCarga = false) {
    const d = this.datos;
    const alertas = this.alertas();
    // Estado de cada línea para los botones de arriba (la calidad de cada una y el detalle de la que se ve)
    const estadoLineas = Object.fromEntries(this.lineas.map((l) => {
      const propias = l.id === d.linea?.id ? alertas.filter((a) => !a.clave.startsWith('av|')) : this.avisos.filter((a) => a.grupo === 'calidad' && a.planta === l.id);
      return [l.id, propias.some((a) => a.nivel === 'bad') ? 'bad' : propias.some((a) => a.nivel === 'warn') ? 'warn' : 'ok'];
    }));
    // Sonido: solo con alarmas nuevas de esta línea, no en la primera lectura
    if (nuevaCarga && d.fecha === isoDate()) {
      const malas = new Set(alertas.filter((a) => a.nivel === 'bad' && !a.clave.startsWith('av|')).map((a) => a.clave));
      const antes = this.vistos[d.linea?.id];
      if (antes && [...malas].some((k) => !antes.has(k))) this.pitar();
      this.vistos[d.linea?.id] = malas;
    }
    this.view.renderSala({ ...d, alertas, hoy: this.hoyToca(), estadoLineas, sonido: this.sonido, vista3d: this.vista3d || this.monitor });
  }

  /** Aviso sonoro corto (dos tonos, tres veces). */
  pitar(veces = 3) {
    if (!this.sonido) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this._audio = this._audio || new AC();
      const ac = this._audio;
      if (ac.state === 'suspended') ac.resume();
      for (let k = 0; k < veces; k++) {
        [[880, 0], [660, 0.18]].forEach(([f, t0]) => {
          const o = ac.createOscillator(), g = ac.createGain();
          const t = ac.currentTime + k * 0.55 + t0;
          o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.17);
        });
      }
    } catch { /* el navegador no permite sonido todavía */ }
  }
}
