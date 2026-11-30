import { Controller } from '../core/Controller.js';
import { ShellView } from '../views/ShellView.js';
import { Router } from '../core/Router.js';
import { bus } from '../core/EventBus.js';
import { ROUTES, menuPara } from '../config/routes.js';
import { TareaModel } from '../models/TareaModel.js';
import { NoConformidadModel } from '../models/NoConformidadModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { CalibracionModel } from '../models/CalibracionModel.js';
import { InventarioModel } from '../models/InventarioModel.js';
import { ColectoresModel } from '../models/ColectoresModel.js';

/**
 * Controlador de la estructura principal (una vez iniciada la sesión):
 * pinta el menú según el rol, arranca el router y mantiene los contadores.
 */
export class ShellController extends Controller {
  async mount(container) {
    const { session, appName, demo } = this.ctx;

    this.view = new ShellView(container).bind({
      logout: () => this.ctx.logout(),
      password: () => this.cambiarPassword(),
      'reset-demo': async () => {
        if (await this.ctx.modal.confirm('Se borrarán los cambios y se cargarán de nuevo los datos de ejemplo.', { titulo: 'Reiniciar demostración', ok: 'Reiniciar' })) {
          await this.ctx.resetDemo();
          location.reload();
        }
      },
    });
    this.view.render({
      appName,
      planta: session.config?.nombre || 'Gestión de calidad',
      nav: menuPara(session),
      demo,
      user: { nombre: session.nombre, email: session.user.email, rol: session.rol, rolNombre: session.rolInfo.nombre, rolColor: session.rolInfo.color },
    });

    // Configuración en tiempo real (nombre, plantas, límites)
    const cfg = this.use(new ConfigModel(this.ctx.db));
    cfg.on('change', (c) => { if (c) { session.setConfig(c); this.view.setPlanta(c.nombre || ''); } });
    cfg.watchDoc();

    // Contadores del menú
    const tareas = this.use(new TareaModel(this.ctx.db));
    tareas.on('change', () => {
      const uid = session.rol === 'operador' ? session.uid : null;
      this.view.setCount('tareas', tareas.pendientes(uid).length, !tareas.vencidas(uid).length);
    });
    tareas.watchTodas();
    const nc = this.use(new NoConformidadModel(this.ctx.db));
    nc.on('change', () => this.view.setCount('nc', nc.abiertas().length));
    nc.watchTodas();
    if (session.can('calibraciones.ver')) {
      const cal = this.use(new CalibracionModel(this.ctx.db));
      cal.on('change', () => this.view.setCount('calibraciones', cal.pendientesYa()));
      cal.watchTodo();
    }
    if (session.can('inventario.ver')) {
      const inv = this.use(new InventarioModel(this.ctx.db));
      inv.on('change', () => this.view.setCount('inventario', inv.alertas()));
      inv.watchTodo({ conMovimientos: false });
    }
    if (session.can('colectores.ver')) {
      const col = this.use(new ColectoresModel(this.ctx.db));
      col.on('change', () => this.view.setCount('colectores', col.averias()));
      col.watchTodo();
    }

    this.offRoute = bus.on('route', ({ path, route }) => this.view.setActive(path, route.titulo, route.grupo));

    this.router = new Router({ routes: ROUTES, outlet: this.view.outlet, ctx: this.ctx });
    this.ctx.router = this.router;
    this.router.start();
  }

  async cambiarPassword() {
    const d = await this.ctx.modal.form({
      titulo: 'Cambiar contraseña', ancho: 440, textoEnviar: 'Cambiar',
      campos: [
        { name: 'actual', label: 'Contraseña actual', type: 'password', required: true, full: true, autocomplete: 'current-password' },
        { name: 'nueva', label: 'Nueva contraseña', type: 'password', required: true, full: true, autocomplete: 'new-password', help: 'Mínimo 8 caracteres.' },
        { name: 'repite', label: 'Repite la nueva contraseña', type: 'password', required: true, full: true, autocomplete: 'new-password' },
      ],
      validar: (x) => (x.nueva.length < 8 ? 'La nueva contraseña debe tener al menos 8 caracteres.' : x.nueva !== x.repite ? 'Las contraseñas no coinciden.' : null),
    });
    if (d) await this.run(() => this.ctx.auth.changePassword(d.actual, d.nueva), 'Contraseña actualizada.');
  }

  destroy() {
    this.offRoute?.();
    this.router?.stop();
    super.destroy();
  }
}
