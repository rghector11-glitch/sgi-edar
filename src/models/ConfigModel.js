import { Model } from '../core/Model.js';
import { PLANTAS_DEFECTO, PARAMETROS } from '../config/app.config.js';
import { limitesEfectivos } from './calidad.js';

/** Configuración de la instalación (config/instalacion): nombre, plantas y límites. */
export class ConfigModel extends Model {
  static PATH = 'config/instalacion';

  load() {
    return this.db.get(ConfigModel.PATH);
  }

  /** Apariencia por defecto de la instalación (solo administrador). */
  async guardarApariencia(apariencia, firma) {
    await this.db.set(ConfigModel.PATH, { apariencia, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
    return true;
  }

  /** Ajustes de seguridad de la instalación (solo administrador). */
  async guardarSeguridad(seguridad, firma) {
    await this.db.set(ConfigModel.PATH, { seguridad, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
    return true;
  }

  watchDoc() {
    this._unsubs.push(this.db.subscribeDoc(ConfigModel.PATH, (c) => {
      this.config = c;
      this.emit('change', c);
    }));
  }

  static plantas(config) {
    return config?.plantas?.length ? config.plantas : PLANTAS_DEFECTO;
  }

  static limites(config, plantaId) { return limitesEfectivos(config, plantaId); }

  async guardarGeneral({ nombre, titular }, firma) {
    await this.db.batch([
      { type: 'set', path: ConfigModel.PATH, merge: true, data: { nombre, titular, actualizadoPor: firma, actualizadoEn: this.db.now() } },
      { type: 'set', path: 'config/publico', merge: true, data: { instalado: true, nombre } },
    ]);
  }

  async guardarLimites(valores, firma) {
    const limites = {};
    PARAMETROS.forEach((p) => {
      limites[p.id] = { limite: valores[`${p.id}_lim`], reduccionMin: valores[`${p.id}_red`] };
    });
    await this.db.set(ConfigModel.PATH, { limites, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
  }

  /** Umbrales de alerta de una línea: solo se guardan los que difieren de los de por defecto. */
  async guardarUmbrales(plantaId, mapa, firma) {
    await this.db.update(ConfigModel.PATH, { [`umbrales.${plantaId}`]: mapa, actualizadoPor: firma, actualizadoEn: this.db.now() });
  }

  async guardarPlantas(plantas, firma) {
    await this.db.set(ConfigModel.PATH, { plantas, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
  }
}
