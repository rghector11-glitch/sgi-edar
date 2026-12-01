import { Controller, traducirError } from '../core/Controller.js';
import { LoginView } from '../views/LoginView.js';
import { UsuarioModel } from '../models/UsuarioModel.js';

/** Acceso a la aplicación y asistente de primera instalación. */
export class LoginController extends Controller {
  async mount(container) {
    const { db, auth, demo, appName } = this.ctx;
    let publico = null;
    try { publico = await db.get('config/publico'); } catch { /* sin red o sin permisos */ }
    const instalar = !demo && !publico?.instalado;

    this.view = new LoginView(container).bind({
      login: async ({ email, password }) => {
        if (!email || !password) return this.view.error('Introduce correo y contraseña.');
        try { await auth.login(email, password); } // App reacciona a auth.onChange
        catch (e) { this.view.error(traducirError(e)); }
      },
      reset: async (email) => {
        if (!email) return this.view.error('Escribe tu correo y vuelve a pulsar «¿Has olvidado la contraseña?».');
        await this.run(() => auth.resetPassword(email), 'Si el correo existe, recibirás un enlace para cambiar la contraseña.');
      },
      instalar: async (d) => {
        if (!d.instalacion || !d.nombre || !d.email) return this.view.error('Completa todos los campos.');
        if ((d.password || '').length < 8) return this.view.error('La contraseña debe tener al menos 8 caracteres.');
        try { await new UsuarioModel(db, auth).instalar(d); }
        catch (e) { this.view.error(traducirError(e)); }
      },
    });
    this.view.render({ appName, nombrePlanta: publico?.nombre, demo, instalar });
    try {
      if (sessionStorage.getItem('sgi-motivo-salida') === 'inactividad') {
        sessionStorage.removeItem('sgi-motivo-salida');
        this.view.error('Tu sesión se ha cerrado por inactividad. Vuelve a entrar.');
      }
    } catch { /* privado */ }
  }
}
