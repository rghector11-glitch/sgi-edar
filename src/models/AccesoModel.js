import { Model } from '../core/Model.js';

/** Registro de accesos (quién entra y cuándo). Solo se puede añadir, nunca editar. */
export class AccesoModel extends Model {
  watchRecientes(n = 200) {
    return this.watch('accesos', { orderBy: ['en', 'desc'], limit: n });
  }

  registrar(firma, evento = 'login') {
    return this.db.add('accesos', {
      uid: firma.uid, nombre: firma.nombre, rol: firma.rol, evento,
      en: this.db.now(), agente: resumenAgente(),
    });
  }
}

function resumenAgente() {
  const ua = navigator.userAgent;
  const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Otro';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return `${nav} · ${so}`;
}
