import { PERMISOS, ROLES } from '../config/app.config.js';
import { bus } from './EventBus.js';

/**
 * Estado de la sesión: usuario autenticado, su perfil (rol) y la
 * configuración de la instalación. Es la única fuente de verdad sobre
 * «quién soy y qué puedo hacer» en la interfaz.
 */
export class Session {
  user = null;      // { uid, email }
  perfil = null;    // { nombre, rol, activo, ... } de usuarios/{uid}
  config = null;    // config/instalacion

  set({ user, perfil }) {
    this.user = user;
    this.perfil = perfil;
    bus.emit('session', this);
  }

  setConfig(config) {
    this.config = config;
    bus.emit('config', config);
  }

  clear() {
    this.user = null;
    this.perfil = null;
    bus.emit('session', this);
  }

  get logged() { return !!(this.user && this.perfil && this.perfil.activo !== false); }
  get rol() { return this.perfil?.rol || null; }
  get rolInfo() { return ROLES[this.rol] || null; }
  get nombre() { return this.perfil?.nombre || this.user?.email || ''; }
  get uid() { return this.user?.uid || null; }

  can(permiso) {
    if (!this.logged) return false;
    const roles = PERMISOS[permiso];
    if (!roles) { console.warn('Permiso no definido:', permiso); return false; }
    return roles.includes(this.rol);
  }

  /** Firma que se guarda en cada registro (trazabilidad ISO). */
  firma() {
    return { uid: this.uid, nombre: this.nombre, rol: this.rol };
  }
}
