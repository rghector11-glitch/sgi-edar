import { bus } from './EventBus.js';

/**
 * Router por hash (#/ruta/param). Funciona en GitHub Pages sin configurar
 * el servidor. Cada ruta declara su controlador y el permiso necesario.
 */
export class Router {
  /**
   * @param {object} opts
   * @param {Array<{path:string, controller:Function, permiso?:string, titulo:string}>} opts.routes
   * @param {HTMLElement} opts.outlet  contenedor donde se pinta la ruta
   * @param {object} opts.ctx          contexto que se pasa a los controladores
   */
  constructor({ routes, outlet, ctx, fallback = '/panel' }) {
    this.routes = routes.map((r) => ({ ...r, re: compilar(r.path) }));
    this.outlet = outlet;
    this.ctx = ctx;
    this.fallback = fallback;
    this.actual = null;
    this._onHash = () => this.resolve();
  }

  start() {
    window.addEventListener('hashchange', this._onHash);
    this.resolve();
  }

  stop() {
    window.removeEventListener('hashchange', this._onHash);
    this.actual?.controller.destroy();
    this.actual = null;
  }

  go(path) {
    if (location.hash === '#' + path) this.resolve();
    else location.hash = path;
  }

  get path() { return location.hash.replace(/^#/, '') || this.fallback; }

  async resolve() {
    const [path, qs = ''] = this.path.split('?');
    let match = null;
    for (const r of this.routes) {
      const m = path.match(r.re.regex);
      if (m) {
        const params = {};
        r.re.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
        params.query = Object.fromEntries(new URLSearchParams(qs));
        match = { route: r, params };
        break;
      }
    }
    if (!match) return this.go(this.fallback);
    if (match.route.permiso && !this.ctx.session.can(match.route.permiso)) {
      this.ctx.toast.warn('No tienes acceso a esa sección.');
      return this.go(this.fallback);
    }

    // Salir de la ruta anterior (corta suscripciones en tiempo real)
    this.actual?.controller.destroy();
    this.outlet.innerHTML = '';
    this.outlet.classList.remove('route-in');
    void this.outlet.offsetWidth; // reinicia la animación de entrada
    this.outlet.classList.add('route-in');

    const Ctrl = match.route.controller;
    const controller = new Ctrl(this.ctx);
    this.actual = { route: match.route, controller };
    document.title = `${match.route.titulo} · ${this.ctx.appName}`;
    bus.emit('route', { path, route: match.route });
    try {
      await controller.mount(this.outlet, match.params);
    } catch (e) {
      console.error(e);
      this.outlet.innerHTML = `<div class="empty"><b>No se pudo cargar la sección.</b><span>${e.message || e}</span></div>`;
    }
  }
}

function compilar(path) {
  const keys = [];
  const regex = new RegExp('^' + path.replace(/\/:([^/]+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }) + '/?$');
  return { regex, keys };
}
