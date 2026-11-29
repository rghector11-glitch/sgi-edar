import { Model } from '../core/Model.js';

/**
 * Perfiles de usuario (usuarios/{uid}). La cuenta y la contraseña viven en
 * Firebase Authentication; aquí solo se guarda nombre, rol y si está activo.
 */
export class UsuarioModel extends Model {
  constructor(db, auth) {
    super(db);
    this.auth = auth;
  }

  watchTodos() {
    return this.watch('usuarios', { orderBy: ['nombre', 'asc'] });
  }

  perfil(uid) { return this.db.get(`usuarios/${uid}`); }

  activos() { return this.items.filter((u) => u.activo !== false); }

  async crear({ nombre, email, password, rol }, firma) {
    const cuenta = await this.auth.createAccount(email, password);
    await this.db.set(`usuarios/${cuenta.uid}`, {
      nombre, email: cuenta.email, rol, activo: true, creadoPor: firma, creadoEn: this.db.now(),
    });
    return cuenta;
  }

  actualizar(uid, { nombre, rol, activo }) {
    return this.db.update(`usuarios/${uid}`, { nombre, rol, activo });
  }

  /** Primer arranque: crea el administrador y la configuración en una sola operación. */
  async instalar({ nombre, email, password, instalacion }) {
    const cuenta = await this.auth.createFirstAccount(email, password);
    await this.db.batch([
      { type: 'set', path: `usuarios/${cuenta.uid}`, data: { nombre, email: cuenta.email, rol: 'admin', activo: true, creadoEn: this.db.now() } },
      { type: 'set', path: 'config/instalacion', data: { nombre: instalacion, instaladoPor: cuenta.uid, instaladoEn: this.db.now() } },
      { type: 'set', path: 'config/publico', data: { instalado: true, nombre: instalacion } },
    ]);
    return cuenta;
  }
}
