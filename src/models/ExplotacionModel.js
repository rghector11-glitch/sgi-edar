import { Model } from '../core/Model.js';
import { isoDate } from '../utils/format.js';

/**
 * Datos diarios de explotación por línea (caudales, energía, reactor).
 * Documento: explotacion/{planta}_{AAAA-MM-DD} — se cargan desde «Carga de datos».
 */
export class ExplotacionModel extends Model {
  /** Últimos `dias` días de una planta (más reciente primero). Usa el mismo índice que el reactor. */
  watchPlanta(planta, dias = 30) {
    const desde = isoDate(new Date(Date.now() - dias * 864e5));
    this.stop();
    return this.watch('explotacion', {
      where: [['planta', '==', planta], ['fecha', '>=', desde]],
      orderBy: ['fecha', 'desc'],
    });
  }
}
