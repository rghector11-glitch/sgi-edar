import { Model } from '../core/Model.js';
import { isoDate } from '../utils/format.js';

/**
 * Datos del reactor biológico de una línea.
 *  - Datos diarios: explotacion/{linea}_{fecha} (reactor, caudales) + analiticas/{linea}_{fecha} (DBO, SST salida…)
 *  - Parámetros fijos de la instalación: reactor_param/{linea} (volumen, edad objetivo, decantador)
 */
export const PARAM_DEFECTO = { volumen: null, edadObjetivo: 15, supDec: null, altDec: null };
/** Número > 0, o null (0, vacío o texto = sin dato). */
const pos = (v) => { const x = v == null || v === '' ? NaN : Number(v); return Number.isFinite(x) && x > 0 ? x : null; };
/** Número ≥ 0, o null. */
const num0 = (v) => { const x = v == null || v === '' ? NaN : Number(v); return Number.isFinite(x) && x >= 0 ? x : null; };
/** Sólidos en mg/L: si viene en g/L (p. ej. 3,2) se pasa a mg/L. */
const ss = (v) => { const x = pos(v); return x != null && x < 30 ? x * 1000 : x; };

const DIAS_DBO = 7; // si no hay DBO₅ del día, se usa la última de esta ventana

export class ReactorModel extends Model {
  async parametros(linea) {
    const p = await this.db.get(`reactor_param/${linea}`);
    return { ...PARAM_DEFECTO, ...(p || {}) };
  }

  guardarParametros(linea, p, firma) {
    return this.db.set(`reactor_param/${linea}`, { ...p, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
  }

  /**
   * Días del periodo con los datos del reactor ya unidos (más antiguo primero).
   * Cada día: { fecha, d:{q,qSal,qRec,qPur,ssr,…}, dboDe?:fecha }
   */
  async periodo(linea, dias = 60, hasta = isoDate()) {
    const fin = new Date(hasta + 'T12:00:00').getTime();
    const desde = isoDate(new Date(fin - (dias + DIAS_DBO) * 864e5));
    const q = { where: [['planta', '==', linea], ['fecha', '>=', desde], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'] };
    const [ex, an] = await Promise.all([this.db.query('explotacion', q), this.db.query('analiticas', q)]);
    const porFecha = {};
    ex.forEach((e) => ((porFecha[e.fecha] ||= {}).ex = e));
    an.forEach((a) => ((porFecha[a.fecha] ||= {}).an = a));
    const fechas = Object.keys(porFecha).sort();
    const corte = isoDate(new Date(fin - dias * 864e5));

    const out = [];
    let ultDbo = null;
    for (const f of fechas) {
      const { ex: e = {}, an: a = {} } = porFecha[f];
      const r = e.reactor || {};
      if (pos(a.entrada?.dbo5) != null) ultDbo = { v: pos(a.entrada.dbo5), ef: pos(a.salida?.dbo5), fecha: f };
      const dboValido = ultDbo && (Date.parse(f) - Date.parse(ultDbo.fecha)) / 864e5 <= DIAS_DBO ? ultDbo : null;
      if (f < corte) continue;
      // 0 o vacío = sin dato (una celda vacía del Excel no es un caudal o una concentración real).
      // La purga sí puede ser 0 (día sin purgar).
      const dboHoy = pos(a.entrada?.dbo5);
      const d = {
        q: pos(r.caudalBiologico) ?? pos(e.caudalEntrada) ?? pos(a.caudal),
        qSal: pos(e.caudalSalida) ?? pos(a.caudalSalida),
        qRec: pos(r.caudalRecirculacion), qPur: num0(r.caudalPurga),
        ssr: ss(r.ssReactor), ssrec: ss(r.ssRecirculacion), sse: num0(a.salida?.sst),
        volumen: pos(r.volumen), od: num0(r.od), v30: pos(r.v30), temp: pos(r.temperatura), hlf: pos(r.lechoFangos),
        dboIn: dboHoy ?? dboValido?.v ?? null, dboEf: pos(a.salida?.dbo5) ?? (dboHoy == null ? dboValido?.ef : null) ?? null,
        dqoIn: pos(a.entrada?.dqo), dqoEf: pos(a.salida?.dqo),
        ntIn: pos(a.entrada?.nt), ntEf: pos(a.salida?.nt), ptIn: pos(a.entrada?.pt), ptEf: pos(a.salida?.pt),
      };
      const tieneReactor = d.ssr != null || d.qPur != null || d.qRec != null || d.v30 != null;
      if (!tieneReactor && d.q == null) continue;
      out.push({ fecha: f, d, dboDe: a.entrada?.dbo5 == null && dboValido ? dboValido.fecha : null, tieneReactor });
    }
    return out;
  }
}
