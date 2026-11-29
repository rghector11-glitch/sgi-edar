import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e } from '../utils/format.js';

/** Catálogo de módulos técnicos y visor a pantalla completa. */
export class ModulosView extends View {
  renderCatalogo(grupos) {
    this.root.innerHTML = this.html`
      <div class="page-head"><div class="t"><h2>Módulos técnicos</h2><p>Herramientas de proceso, laboratorio y procedimientos</p></div></div>
      ${raw(grupos.map((g) => `
        <section>
          <h3 style="font-size:13px;color:var(--ink-2);margin:4px 0 12px;text-transform:uppercase;letter-spacing:.06em">${e(g.grupo)}</h3>
          <div class="grid g-cards">${g.items.map((m) => `
            <a class="mod-card ${m.disponible === false ? 'missing' : ''}" href="#/modulos/${encodeURIComponent(m.archivo)}">
              <div class="ico">${icon(m.icono, 20)}</div>
              <div><b>${e(m.titulo)}</b><br><span>${e(m.desc)}</span></div>
              ${m.disponible === false ? '<span class="tag mute plain">No instalado</span>' : ''}
            </a>`).join('')}</div>
        </section>`).join(''))}`;
  }

  renderVisor(mod, url) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <a class="btn btn-ghost btn-sm" href="#/modulos">${raw(icon('back', 14))} Módulos</a>
        <div class="t"><h2>${mod.titulo}</h2></div>
        <div class="actions"><a class="btn btn-ghost btn-sm" href="${url}" target="_blank" rel="noopener">${raw(icon('external', 14))} Abrir en pestaña</a></div>
      </div>
      <iframe class="mod-frame" src="${url}" title="${mod.titulo}" loading="lazy"></iframe>`;
  }

  renderNoInstalado(mod) {
    this.root.innerHTML = this.html`
      <div class="page-head"><a class="btn btn-ghost btn-sm" href="#/modulos">${raw(icon('back', 14))} Módulos</a></div>
      <div class="card"><div class="empty">${raw(icon('box', 40))}<b>${mod.titulo} no está instalado</b>
        <span>Copia <code>${mod.archivo}</code> en la carpeta <code>public/modulos/</code> del proyecto y vuelve a publicar.</span></div></div>`;
  }
}
