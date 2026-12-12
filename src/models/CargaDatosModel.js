import { Model } from '../core/Model.js';
import { COLUMNAS, COLBY } from './importacion/plantilla.js';
import { norm } from '../services/excel.js';

/**
 * Reparto de los datos del Excel diario:
 *   analiticas/{linea}_{fecha}   → Control de calidad, panel y SMS diario
 *   explotacion/{linea}_{fecha}  → caudales, energía y reactor biológico
 *   cargas/{auto}                → registro de cada carga (quién, cuándo, qué archivo)
 * Primero se calcula un «plan» (qué es nuevo, qué cambia, qué no) para
 * enseñarlo antes de escribir nada.
 */
const get = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
function put(o, path, v) {
  const ks = path.split('.');
  let t = o;
  ks.slice(0, -1).forEach((k) => (t = t[k] ||= {}));
  t[ks.at(-1)] = v;
}
const igual = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9);
const LOTE = 400; // Firestore admite 500 operaciones por lote

export class CargaDatosModel extends Model {
  watchCargas(n = 20) {
    return this.watch('cargas', { orderBy: ['en', 'desc'], limit: n });
  }

  /**
   * Días guardados sin datos reales (todo a 0 o vacío) o con fecha posterior a hoy.
   * Devuelve [{ col, id, fecha, planta, motivo }].
   */
  async diasVacios(hoy) {
    const meta = new Set(['planta', 'fecha', 'creadoEn', 'modificadoEn', 'validadoEn', 'actualizadoEn', 'creadoPor', 'modificadoPor', 'validadoPor', 'actualizadoPor', 'validado', 'origen', 'id', 'observaciones']);
    const hay = (v) => (typeof v === 'number' ? v !== 0 : typeof v === 'string' ? !!v.trim() : v && typeof v === 'object' ? Object.values(v).some(hay) : false);
    const out = [];
    for (const col of ['analiticas', 'explotacion']) {
      const docs = await this.db.query(col, {});
      docs.forEach((d) => {
        const futuro = d.fecha > hoy;
        const vacio = !Object.entries(d).some(([k, v]) => !meta.has(k) && hay(v)) && !(d.observaciones || '').trim();
        if (futuro || vacio) out.push({ col, id: d.id, fecha: d.fecha, planta: d.planta, motivo: futuro ? 'fecha futura' : 'sin datos' });
      });
    }
    return out.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  }

  async borrarDias(lista) {
    for (let i = 0; i < lista.length; i += LOTE) {
      await this.db.batch(lista.slice(i, i + LOTE).map((d) => ({ type: 'delete', path: `${d.col}/${d.id}` })));
    }
  }

  /** Asigna cada hoja a una línea: por código, id o nombre. */
  static asignar(hojas, lineas) {
    return hojas.map((h) => {
      const cand = [h.codigo, h.nombre].filter(Boolean).map(norm);
      const l = lineas.find((x) => cand.includes(norm(x.id))) || lineas.find((x) => cand.includes(norm(x.nombre)))
        || lineas.find((x) => cand.some((c) => norm(x.nombre).includes(c) || c.includes(norm(x.id))));
      return l ? l.id : '';
    });
  }

  /** Documentos existentes de una línea en un rango de fechas. */
  async existentes(linea, desde, hasta) {
    const q = { where: [['planta', '==', linea], ['fecha', '>=', desde], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'] };
    const [an, ex] = await Promise.all([this.db.query('analiticas', q), this.db.query('explotacion', q)]);
    return { an: Object.fromEntries(an.map((d) => [d.fecha, d])), ex: Object.fromEntries(ex.map((d) => [d.fecha, d])) };
  }

  /**
   * Calcula qué se va a escribir.
   * @returns {Promise<{lineas:PlanLinea[], totales}>}
   */
  async planificar(hojas, asignacion, lineas, session) {
    const esOperador = session.rol === 'operador';
    const plan = { lineas: [], totales: { dias: 0, anNuevas: 0, anCambian: 0, anValidadas: 0, exNuevas: 0, exCambian: 0, sinCambios: 0, bloqueadas: 0, avisos: 0 } };

    for (let i = 0; i < hojas.length; i++) {
      const h = hojas[i];
      const lineaId = asignacion[i];
      if (!lineaId || !h.filas.length) continue;
      const linea = lineas.find((l) => l.id === lineaId);
      const desde = h.filas[0].fecha, hasta = h.filas.at(-1).fecha;
      const prev = await this.existentes(lineaId, desde, hasta);
      const pl = { hoja: h.nombre, linea: lineaId, lineaNombre: linea?.nombre || lineaId, desde, hasta, dias: [], avisos: [...h.avisos] };

      for (const f of h.filas) {
        const dia = { fecha: f.fecha, valores: {}, an: null, ex: null, estado: 'igual' };
        const an = {}, ex = {};
        for (const [k, valor] of Object.entries(f.v)) {
          const c = COLBY[k];
          let v = valor;
          if (c.gL && typeof v === 'number' && v > 0 && v < 30) {
            v = Math.round(v * 1000);
            pl.avisos.push(`${f.fecha}: ${c.cab} ${valor} interpretado como g/L → ${v} mg/L.`);
          }
          if (c.pct && typeof v === 'number' && v > 0 && v <= 1) {
            pl.avisos.push(`${f.fecha}: ${c.cab} ${valor} interpretado como fracción → ${+(v * 100).toFixed(2)} %.`);
            v = +(v * 100).toFixed(2);
          }
          if (typeof v === 'number' && (v < (c.min ?? 0) || v > (c.max ?? Infinity))) pl.avisos.push(`${f.fecha}: ${c.cab} = ${v} está fuera de lo habitual. Revísalo.`);
          dia.valores[k] = v;
          if (c.a) an[c.a] = v;
          if (c.e) ex[c.e] = v;
        }

        // Analítica: solo si hay algún resultado de laboratorio (el caudal solo no crea analítica)
        const hayLab = Object.keys(an).some((p) => /^(entrada|salida|extra)\./.test(p));
        if (hayLab || prev.an[f.fecha]) {
          const actual = prev.an[f.fecha];
          const cambios = Object.keys(an).filter((p) => !igual(get(actual, p), an[p]));
          if (!actual && hayLab) dia.an = { nuevo: true, cambios: Object.keys(an), datos: an };
          else if (actual && cambios.length) {
            const bloqueo = esOperador && (actual.validado || actual.creadoPor?.uid !== session.uid)
              ? (actual.validado ? 'ya está validada por supervisión' : 'la registró otra persona') : null;
            dia.an = { nuevo: false, cambios, datos: Object.fromEntries(cambios.map((p) => [p, an[p]])), validada: !!actual.validado, bloqueo };
          }
        }
        // Explotación
        if (Object.keys(ex).length) {
          const actual = prev.ex[f.fecha];
          const cambios = Object.keys(ex).filter((p) => !igual(get(actual, p), ex[p]));
          if (!actual) dia.ex = { nuevo: true, cambios: Object.keys(ex), datos: ex };
          else if (cambios.length) dia.ex = { nuevo: false, cambios, datos: Object.fromEntries(cambios.map((p) => [p, ex[p]])) };
        }

        const t = plan.totales;
        if (dia.an?.bloqueo) { t.bloqueadas++; dia.estado = 'bloqueado'; }
        else if (dia.an?.nuevo || dia.ex?.nuevo) dia.estado = 'nuevo';
        else if (dia.an || dia.ex) dia.estado = 'cambia';
        if (dia.an && !dia.an.bloqueo) { dia.an.nuevo ? t.anNuevas++ : t.anCambian++; if (dia.an.validada) t.anValidadas++; }
        if (dia.ex) dia.ex.nuevo ? t.exNuevas++ : t.exCambian++;
        if (dia.estado === 'igual') t.sinCambios++;
        t.dias++;
        pl.dias.push(dia);
      }
      plan.totales.avisos += pl.avisos.length;
      plan.lineas.push(pl);
    }
    return plan;
  }

  /** Escribe el plan en lotes y deja constancia de la carga. */
  async aplicar(plan, { archivo, formato }, firma, onProgreso) {
    const ops = [];
    for (const pl of plan.lineas) {
      for (const d of pl.dias) {
        const id = `${pl.linea}_${d.fecha}`;
        if (d.an && !d.an.bloqueo) {
          const data = {};
          Object.entries(d.an.datos).forEach(([p, v]) => put(data, p, v));
          if (d.an.nuevo) {
            ops.push({ type: 'set', path: `analiticas/${id}`, data: { entrada: {}, salida: {}, extra: {}, observaciones: '', ...data, planta: pl.linea, fecha: d.fecha, validado: false, origen: 'excel', creadoPor: firma, creadoEn: this.db.now() } });
          } else {
            ops.push({ type: 'set', path: `analiticas/${id}`, merge: true, data: { ...data, modificadoPor: firma, modificadoEn: this.db.now(), validado: false, validadoPor: null } });
          }
        }
        if (d.ex) {
          const data = {};
          Object.entries(d.ex.datos).forEach(([p, v]) => put(data, p, v));
          ops.push({ type: 'set', path: `explotacion/${id}`, merge: true, data: { ...data, planta: pl.linea, fecha: d.fecha, origen: 'excel', actualizadoPor: firma, actualizadoEn: this.db.now(), ...(d.ex.nuevo ? { creadoPor: firma } : {}) } });
        }
      }
    }
    for (let i = 0; i < ops.length; i += LOTE) {
      await this.db.batch(ops.slice(i, i + LOTE));
      onProgreso?.(Math.min(ops.length, i + LOTE), ops.length);
    }
    const t = plan.totales;
    await this.db.add('cargas', {
      archivo, formato, por: firma, en: this.db.now(), operaciones: ops.length,
      lineas: plan.lineas.map((l) => ({ linea: l.linea, nombre: l.lineaNombre, desde: l.desde, hasta: l.hasta, dias: l.dias.length })),
      totales: { anNuevas: t.anNuevas, anCambian: t.anCambian, anValidadas: t.anValidadas, exNuevas: t.exNuevas, exCambian: t.exCambian, sinCambios: t.sinCambios, bloqueadas: t.bloqueadas },
    });
    return ops.length;
  }
}

/** Columnas que se muestran en la tabla de vista previa. */
export const COLUMNAS_PREVIA = ['q_ent', 'e_dqo', 's_dqo', 'e_sst', 's_sst', 'kwh', 'r_ssr'].map((k) => COLBY[k]);
export { COLUMNAS };
