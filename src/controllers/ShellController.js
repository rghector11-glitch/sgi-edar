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
import { AnaliticaModel } from '../models/AnaliticaModel.js';
import { evaluarAnalitica } from '../models/calidad.js';
import { construirAvisos, GRUPOS_AVISO } from '../models/avisos.js';
import { OPCIONES, aplicar, efectiva, propia, guardarPropia, fijarInstalacion } from '../ui/apariencia.js';
import { icon } from '../ui/icons.js';
import { vigilarInactividad } from '../ui/inactividad.js';

/**
 * Controlador de la estructura principal (una vez iniciada la sesión):
 * pinta el menú según el rol, arranca el router y mantiene los contadores.
 */
export class ShellController extends Controller {
  async mount(container) {
    const { session, appName, demo } = this.ctx;

    this.view = new ShellView(container).bind({
      logout: () => this.ctx.logout(),
      avisos: () => this.view.toggleAvisos(this.listaAvisos || []),
      'aviso-ir': (ruta) => this.ctx.router.go(ruta),
      password: () => this.cambiarPassword(),
      apariencia: () => this.apariencia(),
      modo: () => { const oscuro = document.documentElement.dataset.modo === 'oscuro'; guardarPropia({ ...(propia() || efectiva()), modo: oscuro ? 'claro' : 'oscuro' }); this.repintar(); },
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
    cfg.on('change', (c) => {
      if (!c) return;
      session.setConfig(c);
      this.view.setPlanta(c.nombre || '');
      const antes = JSON.stringify(efectiva());
      fijarInstalacion(c.apariencia);
      if ((c.seguridad?.inactividadMin ?? 30) !== this.minInactividad) this.iniciarInactividad();
      if (JSON.stringify(efectiva()) !== antes) this.repintar();
      this.vigilarCalidad(c);
    });
    this._onAp = () => this.repintar();
    window.addEventListener('sgi-apariencia', this._onAp);
    cfg.watchDoc();

    // Contadores del menú
    const tareas = this.use(new TareaModel(this.ctx.db));
    tareas.on('change', () => {
      const uid = session.rol === 'operador' ? session.uid : null;
      this.view.setCount('tareas', tareas.pendientes(uid).length, !tareas.vencidas(uid).length);
    });
    tareas.watchTodas();
    this.fuentes = { tareas, uid: session.rol === 'operador' ? session.uid : null };
    tareas.on('change', () => this.avisos());
    if (session.can('nc.ver')) {
      const nc = this.use(new NoConformidadModel(this.ctx.db));
      nc.on('change', () => { this.view.setCount('nc', nc.abiertas().length); this.avisos(); });
      nc.watchTodas();
      this.fuentes.nc = nc;
    }
    if (session.can('calibraciones.ver')) {
      const cal = this.use(new CalibracionModel(this.ctx.db));
      cal.on('change', () => { this.view.setCount('calibraciones', cal.pendientesYa()); this.avisos(); });
      cal.watchTodo();
      this.fuentes.calibraciones = cal;
    }
    if (session.can('inventario.ver')) {
      const inv = this.use(new InventarioModel(this.ctx.db));
      inv.on('change', () => { this.view.setCount('inventario', inv.alertas()); this.avisos(); });
      inv.watchTodo({ conMovimientos: false });
      this.fuentes.inventario = inv;
    }
    if (session.can('colectores.ver')) {
      const col = this.use(new ColectoresModel(this.ctx.db));
      col.on('change', () => { this.view.setCount('colectores', col.averias()); this.avisos(); });
      col.watchTodo();
      this.fuentes.colectores = col;
    }

    this.offRoute = bus.on('route', ({ path, route }) => this.view.setActive(path, route.titulo, route.grupo));

    this.iniciarInactividad();

    this.router = new Router({ routes: ROUTES, outlet: this.view.outlet, ctx: this.ctx });
    this.ctx.router = this.router;
    this.router.start();
  }

  /** Cierra la sesión tras X minutos sin usar la app (config/instalacion.seguridad.inactividadMin; 0 = desactivado). */
  iniciarInactividad() {
    this.pararInactividad?.();
    this.minInactividad = this.session.config?.seguridad?.inactividadMin ?? 30;
    this.pararInactividad = vigilarInactividad({
      minutos: this.minInactividad,
      avisar: () => this.ctx.toast.warn('La sesión se cerrará en 1 minuto por inactividad. Toca la pantalla para seguir.'),
      cerrar: async () => {
        try { sessionStorage.setItem('sgi-motivo-salida', 'inactividad'); } catch { /* privado */ }
        await this.ctx.logout();
      },
    });
  }

  /** Última analítica de cada línea, para los avisos de calidad del efluente. */
  vigilarCalidad(config) {
    if (!this.session.can('analiticas.ver')) return;
    const plantas = ConfigModel.plantas(config);
    const clave = plantas.map((p) => p.id).join('|');
    if (clave !== this._clavePlantas) {
      (this._calidad || []).forEach((x) => x.model.stop());
      this._calidad = plantas.map((planta) => {
        const model = new AnaliticaModel(this.ctx.db);
        model.on('change', () => this.avisos());
        model.watchUltimas(planta.id, 1);
        return { planta, model };
      });
      this._clavePlantas = clave;
    }
    this.avisos();
  }

  /** Recalcula los avisos (agrupa los cambios que llegan seguidos). */
  avisos() {
    if (this._avisoPend || !this.fuentes) return;
    this._avisoPend = true;
    queueMicrotask(() => {
      this._avisoPend = false;
      const config = this.session.config;
      const calidad = (this._calidad || []).map(({ planta, model }) => {
        const a = model.ultima;
        return { planta, analitica: a, ev: a ? evaluarAnalitica(a, ConfigModel.limites(config, planta.id)) : null };
      });
      this.listaAvisos = construirAvisos({ ...this.fuentes, calidad });
      this.view.setAvisos(this.listaAvisos);
      // La sala de control escucha este evento para refrescar sus alertas sin volver a consultar
      this.ctx.avisos = { lista: this.listaAvisos, fuentes: this.fuentes };
      window.dispatchEvent(new CustomEvent('sgi:avisos'));
    });
  }

  /** Vuelve a pintar la sección actual (las gráficas toman los colores nuevos). */
  repintar() { this.ctx.router?.resolve(); }

  /** Selector de apariencia con vista previa en directo. */
  apariencia() {
    const esAdmin = this.session.rol === 'admin';
    let sel = { ...efectiva() };
    const grupo = (k, titulo) => `<div class="ap-grupo"><b>${titulo}</b><div class="ap-ops">${OPCIONES[k].map((o) => `
      <button type="button" class="ap-op ${sel[k] === o.k ? 'on' : ''}" data-g="${k}" data-v="${o.k}">
        ${o.sw ? `<div class="ap-sw">${o.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</div>` : ''}
        <span>${o.t}</span><small>${o.d}</small></button>`).join('')}</div></div>`;
    const cuerpo = () => grupo('modo', 'Modo') + grupo('paleta', 'Paleta de colores') + grupo('estilo', 'Detalles (bordes, KPI, tarjetas)') + grupo('graficas', 'Gráficas')
      + `<p class="ap-nota">Los cambios se ven al momento detrás de esta ventana. «Guardar para mí» solo afecta a este navegador${esAdmin ? '; «Guardar para todos» la deja como apariencia de la instalación para todos los usuarios' : ''}. Los informes impresos siempre salen en blanco.</p>`;
    const m = this.ctx.modal.open({
      titulo: 'Apariencia', subtitulo: 'Colores, detalles, gráficas y modo oscuro', ancho: 720, body: cuerpo(),
      acciones: `<button class="btn btn-ghost" data-ap="reset">Usar la de la instalación</button>
        ${esAdmin ? `<button class="btn btn-ghost" data-ap="todos">${icon('users', 15)} Guardar para todos</button>` : ''}
        <button class="btn btn-primary" data-ap="mia">${icon('check', 15)} Guardar para mí</button>`,
    });
    let guardado = false;
    m.el.addEventListener('click', async (ev) => {
      const op = ev.target.closest('[data-g]');
      if (op) {
        sel[op.dataset.g] = op.dataset.v;
        aplicar(sel);
        m.el.querySelectorAll(`[data-g="${op.dataset.g}"]`).forEach((b) => b.classList.toggle('on', b === op));
        this.repintar();
        return;
      }
      const a = ev.target.closest('[data-ap]')?.dataset.ap;
      if (!a) return;
      guardado = true;
      if (a === 'reset') { guardarPropia(null); this.ctx.toast.ok('Apariencia de la instalación restablecida.'); }
      if (a === 'mia') { guardarPropia(sel); this.ctx.toast.ok('Apariencia guardada en este navegador.'); }
      if (a === 'todos') {
        const ok = await this.run(() => new ConfigModel(this.ctx.db).guardarApariencia(sel, this.session.firma()), 'Apariencia guardada para toda la instalación.');
        if (ok) { guardarPropia(null); fijarInstalacion(sel); }
      }
      m.close();
      this.repintar();
    });
    m.onClose = () => { if (!guardado) { aplicar(); this.repintar(); } };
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
    this.pararInactividad?.();
    window.removeEventListener('sgi-apariencia', this._onAp);
    this.offRoute?.();
    (this._calidad || []).forEach((x) => x.model.stop());
    this.router?.stop();
    super.destroy();
  }
}
