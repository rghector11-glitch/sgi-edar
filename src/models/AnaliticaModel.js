import { Model } from '../core/Model.js';
import { isoDate } from '../utils/format.js';

/**
 * Analíticas diarias de entrada/salida por planta.
 * Documento: analiticas/{planta}_{AAAA-MM-DD}  → una por planta y día (sin duplicados).
 */
export class AnaliticaModel extends Model {
  static id(planta, fecha) { return `${planta}_${fecha}`; }

  /** Suscripción a los últimos `dias` días de una planta hasta hoy (más reciente primero; sin fechas futuras). */
  watchPlanta(planta, dias = 60) {
    const desde = isoDate(new Date(Date.now() - dias * 864e5));
    this.stop();
    return this.watch('analiticas', {
      where: [['planta', '==', planta], ['fecha', '>=', desde], ['fecha', '<=', isoDate()]],
      orderBy: ['fecha', 'desc'],
    });
  }

  /** Últimas `n` analíticas cargadas de una planta, sean de la fecha que sean. */
  watchUltimas(planta, n = 60) {
    this.stop();
    return this.watch('analiticas', {
      where: [['planta', '==', planta], ['fecha', '<=', isoDate()]],
      orderBy: ['fecha', 'desc'], limit: n,
    });
  }

  get ultima() { return this.items[0] || null; }

  async guardar({ planta, fecha, entrada, salida, extra, caudal, observaciones }, firma, existente) {
    const path = `analiticas/${AnaliticaModel.id(planta, fecha)}`;
    const base = { planta, fecha, entrada, salida, extra, caudal: caudal ?? null, observaciones: observaciones || '' };
    if (existente) {
      // Modificar una analítica invalida su validación anterior
      await this.db.set(path, { ...base, modificadoPor: firma, modificadoEn: this.db.now(), validado: false, validadoPor: null }, { merge: true });
    } else {
      await this.db.set(path, { ...base, creadoPor: firma, creadoEn: this.db.now(), validado: false });
    }
  }

  async validar(id, firma) {
    await this.db.update(`analiticas/${id}`, { validado: true, validadoPor: firma, validadoEn: this.db.now() });
  }

  async borrar(id) { await this.db.remove(`analiticas/${id}`); }
}
