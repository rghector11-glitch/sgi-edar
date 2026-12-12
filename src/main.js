import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/biologia.css';
import './styles/sinoptico.css';
import './styles/temas.css';
import { aplicar as aplicarApariencia, fijarInstalacion } from './ui/apariencia.js';

aplicarApariencia();

import { APP_NAME } from './config/app.config.js';
import { crearServicios } from './services/index.js';
import { Session } from './core/Session.js';
import { crearToast } from './ui/toast.js';
import { crearModal } from './ui/modal.js';
import { LoginController } from './controllers/LoginController.js';
import { ShellController } from './controllers/ShellController.js';
import { AccesoModel } from './models/AccesoModel.js';
import { ConfigModel } from './models/ConfigModel.js';
import { traducirError } from './core/Controller.js';

/**
 * Arranque de la aplicación:
 *  1. Crea los servicios (Firebase o demo)
 *  2. Escucha el estado de autenticación
 *  3. Sin sesión → LoginController · Con sesión → ShellController (+ router)
 */
class App {
  constructor(root) {
    this.root = root;
    this.actual = null;
  }

  async start() {
    const servicios = await crearServicios();
    this.ctx = {
      ...servicios,
      appName: APP_NAME,
      session: new Session(),
      toast: crearToast(),
      modal: crearModal(),
      logout: () => this.logout(),
    };
    this.ctx.auth.onChange((user) => this.onAuth(user));
    registrarSW();
  }

  async onAuth(user) {
    const { db, auth, session, toast } = this.ctx;
    if (!user) {
      session.clear();
      return this.mostrar(LoginController);
    }
    if (session.uid === user.uid && this.actual instanceof ShellController) return;

    try {
      const perfil = await leerPerfil(db, user.uid);
      if (!perfil) {
        toast.error('Tu cuenta no tiene perfil en esta instalación. Contacta con el administrador.');
        return auth.logout();
      }
      if (perfil.activo === false) {
        toast.error('Tu usuario está desactivado.');
        return auth.logout();
      }
      session.set({ user, perfil });
      session.setConfig(await db.get(ConfigModel.PATH).catch(() => null));
      fijarInstalacion(session.config?.apariencia);
      new AccesoModel(db).registrar(session.firma()).catch(() => {});
      if (!location.hash) location.hash = '/panel';
      this.mostrar(ShellController);
    } catch (e) {
      console.error(e);
      toast.error(traducirError(e));
      auth.logout();
    }
  }

  async logout() {
    const { db, session, auth } = this.ctx;
    if (session.logged) await new AccesoModel(db).registrar(session.firma(), 'logout').catch(() => {});
    await auth.logout();
    history.replaceState(null, '', location.pathname);
  }

  mostrar(Ctrl) {
    this.actual?.destroy();
    this.root.innerHTML = '';
    this.actual = new Ctrl(this.ctx);
    this.actual.mount(this.root);
  }
}

/** El perfil puede tardar un instante en existir justo tras la instalación. */
async function leerPerfil(db, uid) {
  for (let i = 0; i < 4; i++) {
    const p = await db.get(`usuarios/${uid}`).catch((e) => { if (i === 3) throw e; return null; });
    if (p) return p;
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

function registrarSW() {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  }
}

new App(document.getElementById('app')).start().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = `<div class="boot"><div class="in"><b>No se pudo iniciar la aplicación</b><span>${e.message}</span></div></div>`;
});
