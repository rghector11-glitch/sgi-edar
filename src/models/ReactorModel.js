import { Model } from '../core/Model.js';
import { isoDate } from '../utils/format.js';

/**
 * Datos del reactor biológico de una línea.
 *  - Datos diarios: explotacion/{linea}_{fecha} (reactor, caudales) + analiticas/{linea}_{fecha} (DBO, SST salida…)
 *  - Parámetros fijos de la instalación: reactor_param/{linea} (volumen, edad objetivo, decantador)
 */
export const PARAM_DEFECTO = { volumen: null, edadObjetivo: 15, supDec: null, altDec: null };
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
  async periodo(linea, dias = 60) {
    const hasta = isoDate();
    const desde = isoDate(new Date(Date.now() - (dias + DIAS_DBO) * 864e5));
    const q = { where: [['planta', '==', linea], ['fecha', '>=', desde], ['fecha', '<=', hasta]], orderBy: ['fecha', 'desc'] };
    const [ex, an] = await Promise.all([this.db.query('explotacion', q), this.db.query('analiticas', q)]);
    const porFecha = {};
    ex.forEach((e) => ((porFecha[e.fecha] ||= {}).ex = e));
    an.forEach((a) => ((porFecha[a.fecha] ||= {}).an = a));
    const fechas = Object.keys(porFecha).sort();
    const corte = isoDate(new Date(Date.now() - dias * 864e5));

    const out = [];
    let ultDbo = null;
    for (const f of fechas) {
      const { ex: e = {}, an: a = {} } = porFecha[f];
      const r = e.reactor || {};
      if (a.entrada?.dbo5 != null) ultDbo = { v: a.entrada.dbo5, ef: a.salida?.dbo5, fecha: f };
      const dboValido = ultDbo && (Date.parse(f) - Date.parse(ultDbo.fecha)) / 864e5 <= DIAS_DBO ? ultDbo : null;
      if (f < corte) continue;
      const d = {
        q: r.caudalBiologico ?? e.caudalEntrada ?? a.caudal ?? null,
        qSal: e.caudalSalida ?? a.caudalSalida ?? null,
        qRec: r.caudalRecirculacion ?? null, qPur: r.caudalPurga ?? null,
        ssr: r.ssReactor ?? null, ssrec: r.ssRecirculacion ?? null, sse: a.salida?.sst ?? null,
        volumen: r.volumen ?? null, od: r.od ?? null, v30: r.v30 ?? null, temp: r.temperatura ?? null, hlf: r.lechoFangos ?? null,
        dboIn: a.entrada?.dbo5 ?? dboValido?.v ?? null, dboEf: a.salida?.dbo5 ?? (a.entrada?.dbo5 == null ? dboValido?.ef : null) ?? null,
        dqoIn: a.entrada?.dqo ?? null, dqoEf: a.salida?.dqo ?? null,
        ntIn: a.entrada?.nt ?? null, ntEf: a.salida?.nt ?? null, ptIn: a.entrada?.pt ?? null, ptEf: a.salida?.pt ?? null,
      };
      const tieneReactor = d.ssr != null || d.qPur != null || d.qRec != null || d.v30 != null;
      if (!tieneReactor && d.q == null) continue;
      out.push({ fecha: f, d, dboDe: a.entrada?.dbo5 == null && dboValido ? dboValido.fecha : null, tieneReactor });
    }
    return out;
  }
}
