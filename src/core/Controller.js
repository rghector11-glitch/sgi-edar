/**
 * Controlador base (la «C» de MVC).
 * - Recibe las acciones de la Vista, valida permisos y llama al Modelo.
 * - Escucha los cambios del Modelo y le pide a la Vista que se repinte.
 * El router crea un controlador al entrar en una ruta y llama a
 * destroy() al salir, para cortar suscripciones de Firebase.
 */
export class Controller {
  /**
   * @param {object} ctx  contexto compartido: { db, auth, session, toast, modal, router }
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.models = [];
    this.view = null;
  }

  get session() { return this.ctx.session; }
  can(permiso) { return this.ctx.session.can(permiso); }

  /** Registra modelos para liberarlos automáticamente al salir. */
  use(model) { this.models.push(model); return model; }

  /** Ejecuta una acción con aviso de error unificado. */
  async run(fn, okMsg) {
    try {
      const r = await fn();
      if (okMsg) this.ctx.toast.ok(okMsg);
      return r;
    } catch (e) {
      console.error(e);
      this.ctx.toast.error(traducirError(e));
      return undefined;
    }
  }

  // eslint-disable-next-line no-unused-vars
  async mount(container, params) {}

  destroy() {
    this.models.forEach((m) => m.dispose());
    this.models = [];
    this.view?.destroy();
  }
}

export function traducirError(e) {
  const code = e?.code || '';
  const mapa = {
    'permission-denied': 'No tienes permiso para esta acción.',
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'Correo o contraseña incorrectos.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
    'auth/email-already-in-use': 'Ya existe un usuario con ese correo.',
    'auth/weak-password': 'La contraseña debe tener al menos 8 caracteres.',
    'auth/invalid-email': 'El correo no es válido.',
    'auth/network-request-failed': 'Sin conexión. Revisa la red.',
    'unavailable': 'Sin conexión con la base de datos.',
  };
  return mapa[code] || e?.message || 'Ha ocurrido un error.';
}
