import { Controller } from '../core/Controller.js';
import { ModulosView } from '../views/ModulosView.js';
import { MODULOS_TECNICOS } from '../config/app.config.js';

const base = import.meta.env.BASE_URL;
const cache = new Map();

/**
 * Comprueba si el HTML del módulo está publicado en /modulos/.
 * (Algunos servidores devuelven la propia app para rutas inexistentes: se detecta.)
 */
async function existe(archivo) {
  if (cache.has(archivo)) return cache.get(archivo);
  let ok = false;
  try {
    const r = await fetch(`${base}modulos/${archivo}`, { cache: 'no-store' });
    const t = r.ok ? await r.text() : '';
    ok = r.ok && !t.includes('<div id="app">');
  } catch { ok = false; }
  cache.set(archivo, ok);
  return ok;
}

export class ModulosController extends Controller {
  async mount(container, params) {
    this.view = new ModulosView(container);
    const visibles = MODULOS_TECNICOS.filter((m) => !m.roles || m.roles.includes(this.session.rol));

    if (params.archivo) {
      const mod = visibles.find((m) => m.archivo === params.archivo);
      if (!mod) { this.ctx.toast.warn('Módulo no disponible para tu perfil.'); return this.ctx.router.go('/modulos'); }
      if (!(await existe(mod.archivo))) return this.view.renderNoInstalado(mod);
      return this.view.renderVisor(mod, `${base}modulos/${mod.archivo}`);
    }

    const pintar = (items) => {
      const grupos = [];
      items.forEach((m) => {
        let g = grupos.find((x) => x.grupo === m.grupo);
        if (!g) grupos.push((g = { grupo: m.grupo, items: [] }));
        g.items.push(m);
      });
      this.view.renderCatalogo(grupos);
    };
    pintar(visibles);
    const disp = await Promise.all(visibles.map((m) => existe(m.archivo)));
    if (this.view.root.isConnected) pintar(visibles.map((m, i) => ({ ...m, disponible: disp[i] })));
  }
}
