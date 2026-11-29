import { Model } from '../core/Model.js';
import { valoresDesdeDatos, textoSms } from './sms/formato.js';

/**
 * SMS diario de explotación.
 * Lee los datos del día (analiticas + explotacion, que llegan desde la
 * Carga de datos o se registran a mano) y guarda cada parte enviado en
 * sms/{AAAA-MM-DD}, con los valores y el texto exacto de cada línea.
 */
export class SmsModel extends Model {
  watchHistorial(n = 60) {
    return this.watch('sms', { orderBy: ['fecha', 'desc'], limit: n });
  }

  /** Datos guardados en la app para una fecha: { [linea]: { valores, origen:{an,ex} } } */
  async datosDia(fecha, lineas) {
    const out = {};
    await Promise.all(lineas.map(async (l) => {
      const [an, ex] = await Promise.all([
        this.db.get(`analiticas/${l.id}_${fecha}`),
        this.db.get(`explotacion/${l.id}_${fecha}`),
      ]);
      out[l.id] = { valores: valoresDesdeDatos(an, ex), origen: { an: !!an, ex: !!ex } };
    }));
    return out;
  }

  getParte(fecha) { return this.db.get(`sms/${fecha}`); }

  /** ¿Qué fechas recientes tienen datos? Para proponer la fecha por defecto. */
  async ultimaFechaConDatos(lineas, desde) {
    for (let i = 0; i < 7; i++) {
      const f = new Date(desde + 'T12:00:00');
      f.setDate(f.getDate() - i);
      const iso = f.toISOString().slice(0, 10);
      const d = await this.datosDia(iso, lineas);
      if (Object.values(d).some((x) => Object.keys(x.valores).length)) return iso;
    }
    return desde;
  }

  async guardar(fecha, lineas, valores, firma) {
    const datos = {};
    lineas.forEach((l) => {
      datos[l.id] = { nombre: l.nombre, valores: valores[l.id] || {}, texto: textoSms(l, fecha, valores[l.id] || {}) };
    });
    await this.db.set(`sms/${fecha}`, { fecha, lineas: datos, guardadoPor: firma, guardadoEn: this.db.now() });
  }

  borrar(fecha) { return this.db.remove(`sms/${fecha}`); }
}
