import { Model } from '../core/Model.js';
import { isoDate } from '../utils/format.js';

/**
 * Datos diarios de explotación por línea (caudales, energía, reactor).
 * Documento: explotacion/{planta}_{AAAA-MM-DD} — se cargan desde «Carga de datos».
 */
export class ExplotacionModel extends Model {
  /**
   * Últimos `n` días cargados de una planta (más reciente primero), sean de la
   * fecha que sean. Usa el mismo índice que el reactor (planta ↑, fecha ↓).
   */
  watchUltimos(planta, n = 60) {
    this.stop();
    return this.watch('explotacion', {
      where: [['planta', '==', planta], ['fecha', '<=', isoDate()]],
      orderBy: ['fecha', 'desc'], limit: n,
    });
  }
}
