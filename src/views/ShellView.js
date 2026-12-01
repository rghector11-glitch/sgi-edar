import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { iniciales } from '../utils/format.js';

/** Estructura fija de la aplicación: menú lateral, barra superior y zona de contenido. */
export class ShellView extends View {
  render({ appName, planta, nav, user, demo }) {
    this.root.innerHTML = this.html`
      <div class="shell">
        <aside class="sidebar" aria-label="Menú principal">
          <div class="brand">
            <div class="brand-mark">${raw(icon('drop', 20))}</div>
            <div class="brand-txt"><b>${appName}</b><span data-planta>${planta}</span></div>
          </div>
          <nav class="nav">${raw(nav.map((g) => `
            ${g.titulo ? `<div class="nav-sec">${g.titulo}</div>` : ''}
            ${g.items.map((i) => `<a href="#${i.path}" data-path="${i.path}">${icon(i.icono)}<span>${i.titulo}</span><em class="count" data-count="${i.id}" hidden></em></a>`).join('')}
          `).join(''))}</nav>
          <div class="side-foot">
            ${raw(demo ? `<div class="demo-pill">${icon('bell', 14)} Modo demostración <button data-act="reset-demo">Reiniciar</button></div>` : '')}
            <div class="muted" style="font-size:11px;padding:0 8px">v2.0 · ${raw(demo ? 'datos locales' : 'Firebase')}</div>
          </div>
        </aside>
        <div class="scrim" data-act="close-nav"></div>
        <div class="main">
          <header class="topbar">
            <button class="icon-btn menu-btn" data-act="open-nav" aria-label="Abrir menú">${raw(icon('menu'))}</button>
            <div><div class="crumb" data-crumb></div><h1 data-title></h1></div>
            <div class="spacer"></div>
            <span class="net" data-net hidden>${raw(icon('wave', 14))} Sin conexión · se sincronizará</span>
            <button class="user-btn" data-act="user-menu" aria-haspopup="true">
              <span class="avatar r-${user.rol}">${iniciales(user.nombre)}</span>
              <span class="who"><b>${user.nombre}</b><span>${user.rolNombre}</span></span>
            </button>
          </header>
          <main class="content" id="outlet" tabindex="-1"></main>
        </div>
      </div>`;

    this.on('click', '[data-act]', (e, el) => {
      const a = el.dataset.act;
      if (a === 'open-nav') this.toggleNav(true);
      else if (a === 'close-nav') this.toggleNav(false);
      else if (a === 'user-menu') { e.stopPropagation(); this.toggleUserMenu(user); }
      else this.fire(a);
    });
    this.on('click', '.nav a', () => this.toggleNav(false));
    window.addEventListener('online', this._net = () => this.setOnline(navigator.onLine));
    window.addEventListener('offline', this._net);
    this.setOnline(navigator.onLine);
  }

  get outlet() { return this.$('#outlet'); }

  setActive(path, titulo, grupo) {
    this.$$('.nav a').forEach((a) => a.classList.toggle('active', path === a.dataset.path || path.startsWith(a.dataset.path + '/')));
    this.$('[data-title]').textContent = titulo;
    this.$('[data-crumb]').textContent = grupo || '';
    this.outlet.scrollTop = 0;
    window.scrollTo({ top: 0 });
  }

  setCount(id, n, soft = false) {
    const el = this.$(`[data-count="${id}"]`);
    if (!el) return;
    el.hidden = !n;
    el.textContent = n > 99 ? '99+' : n;
    el.classList.toggle('soft', soft);
  }

  setPlanta(nombre) { const el = this.$('[data-planta]'); if (el) el.textContent = nombre; }

  setOnline(on) { const el = this.$('[data-net]'); if (el) el.hidden = on; }

  toggleNav(open) { this.$('.shell').classList.toggle('nav-open', open); }

  toggleUserMenu(user) {
    const old = this.$('.menu-pop');
    if (old) { old.remove(); return; }
    const pop = document.createElement('div');
    pop.className = 'menu-pop';
    pop.innerHTML = `
      <div class="head"><span class="avatar lg r-${user.rol}">${iniciales(user.nombre)}</span>
        <div><b>${this.html`${user.nombre}`}</b><small>${this.html`${user.email}`}</small><span class="tag ${user.rolColor} plain" style="margin-top:4px">${user.rolNombre}</span></div></div>
      <button data-act="apariencia">${icon('settings', 16)} Apariencia y modo oscuro</button>
      <button data-act="modo">${icon(document.documentElement.dataset.modo === 'oscuro' ? 'sun' : 'moon', 16)} ${document.documentElement.dataset.modo === 'oscuro' ? 'Modo claro' : 'Modo oscuro'}</button>
      <button data-act="password">${icon('key', 16)} Cambiar contraseña</button>
      <button data-act="logout" class="danger">${icon('logout', 16)} Cerrar sesión</button>`;
    this.$('.main').appendChild(pop);
    const close = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('click', close); } };
    setTimeout(() => document.addEventListener('click', close));
  }

  destroy() {
    window.removeEventListener('online', this._net);
    window.removeEventListener('offline', this._net);
    super.destroy();
  }
}
