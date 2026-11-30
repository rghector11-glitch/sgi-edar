import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { kpi, vacio, tag } from '../ui/partials.js';
import { escapeHtml as e, fechaCorta, num } from '../utils/format.js';
import { ESTADOS_POZO, estadoPozo } from '../ui/mapa.js';

const chipsEstado = (c) => Object.entries(ESTADOS_POZO).filter(([k]) => c[k]).map(([k, v]) => `<span class="pz-chip" style="--c:${v.color}">${c[k]} ${v.texto.toLowerCase()}</span>`).join('');
const distTxt = (m) => (m >= 1000 ? `${num(m / 1000, 2)} km` : `${num(m)} m`);

/** Mapa general con todas las rutas de colectores. */
export class ColectoresView extends View {
  render({ puedeGestionar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Mapa de colectores</h2><p>Rutas de la red de saneamiento, pozos de registro y su estado</p></div>
        <div class="actions">
          ${raw(puedeGestionar ? `<button class="btn btn-ghost" data-act="importar" title="Importar del programa anterior">${icon('upload', 16)} Importar</button>
            <button class="btn btn-primary" data-act="nuevaRuta">${icon('plus', 16)} Nueva ruta</button>` : '')}
        </div>
      </div>
      <div class="grid g-kpi" data-kpis></div>
      <div class="col-wrap">
        <section class="card col-rutas"><div class="card-h"><div><h3>Rutas</h3><p>Pulsa para abrir · la casilla muestra u oculta la ruta en el mapa</p></div></div>
          <div class="card-b flush" data-rutas></div></section>
        <section class="card col-mapa"><div class="col-map" data-map></div></section>
      </div>`;
    this.on('click', '[data-act]', (ev, b) => { ev.stopPropagation(); this.fire(b.dataset.act, b.closest('[data-id]')?.dataset.id); });
    this.on('change', '[data-vis]', (ev, el) => this.fire('visible', el.dataset.vis, el.checked));
    this.on('click', '[data-ruta]', (ev, el) => { if (!ev.target.closest('input,button,label')) this.fire('abrir', el.dataset.ruta); });
  }

  renderResumen(r) {
    this.$('[data-kpis]').innerHTML = [
      kpi({ ico: 'route', lbl: 'Rutas', val: r.rutas, sub: 'colectores registrados' }),
      kpi({ ico: 'map', lbl: 'Pozos', val: r.pozos, sub: `${r.operativos} operativos` }),
      kpi({ ico: 'alert', cls: r.averias ? 'bad' : 'ok', lbl: 'Averías', val: r.averias, sub: 'pozos con avería abierta' }),
      kpi({ ico: 'settings', cls: r.incidencias - r.averias ? 'warn' : 'ok', lbl: 'En trabajos', val: r.incidencias - r.averias, sub: 'reparación o mantenimiento' }),
      kpi({ ico: 'doc', lbl: 'Registros (30 d)', val: r.registrosMes, sub: 'inspecciones y trabajos' }),
    ].join('');
  }

  renderRutas(rutas, { puedeGestionar }) {
    this.$('[data-rutas]').innerHTML = rutas.length ? `<div class="col-list">${rutas.map((r) => `
      <div class="col-item click" data-ruta="${e(r.id)}" data-id="${e(r.id)}">
        <label class="col-vis" title="Mostrar en el mapa"><input type="checkbox" data-vis="${e(r.id)}" ${r.visible ? 'checked' : ''}><i style="background:${r.color}"></i></label>
        <div class="col-info"><b>${e(r.nombre)}</b>${r.descripcion ? `<div class="muted sm">${e(r.descripcion)}</div>` : ''}
          <div class="muted sm">${r.n} pozos${r.long ? ' · ' + distTxt(r.long) : ''}${r.ultimo ? ' · último trabajo ' + fechaCorta(r.ultimo) : ''}</div>
          <div class="pz-chips">${chipsEstado(r.conteo)}</div></div>
        <div class="col-acc">${puedeGestionar ? `<button class="icon-btn sm" data-act="editarRuta" title="Editar ruta">${icon('edit', 15)}</button>` : ''}
          <button class="icon-btn sm" data-act="abrir" title="Abrir ruta">${icon('chevron', 16)}</button></div>
      </div>`).join('')}</div>`
      : vacio('route', 'Sin rutas', puedeGestionar ? 'Crea la primera con «Nueva ruta» o importa las del programa anterior.' : 'Un supervisor debe crear las rutas.');
  }

  popupPozo(p, ruta) {
    const est = estadoPozo(p.estado);
    return `<div class="pz-pop"><span class="pz-pop-r" style="background:${ruta.color}">${e(ruta.nombre)}</span>
      <b>${e(p.nombre || 'Pozo ' + p.num)}</b><div>${tag(est.texto, est.clase, true)} ${p.profundidad ? '· ' + e(p.profundidad) : ''}</div>
      <a href="#/colectores/${e(ruta.id)}?pozo=${e(p.id)}" class="btn btn-primary btn-sm">Abrir ruta</a></div>`;
  }
}

/** Ruta de un colector: lista de pozos, mapa y ficha de cada pozo. */
export class ColectorView extends View {
  render({ ruta, puedeGestionar, puedeRegistrar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><a class="btn btn-ghost btn-sm" href="#/colectores" style="margin-bottom:8px">${raw(icon('back', 14))} Mapa general</a>
          <h2><i class="col-sw" style="background:${ruta.color}"></i>${ruta.nombre}</h2><p data-sub>${ruta.descripcion || 'Ruta de colector'}</p></div>
        <div class="actions">
          <button class="btn btn-ghost" data-act="excel">${raw(icon('download', 16))} Excel</button>
          <button class="btn btn-ghost" data-act="informe">${raw(icon('doc', 16))} Informe</button>
          ${raw(puedeRegistrar ? `<label class="btn btn-ghost" title="Una subcarpeta por pozo (p. ej. «Pozo 12»)">${icon('upload', 16)} Fotos por carpetas<input type="file" webkitdirectory directory multiple hidden data-carpetas></label>` : '')}
          ${raw(puedeGestionar ? `<label class="btn btn-ghost">${icon('map', 16)} Importar KML<input type="file" accept=".kml,.xml" hidden data-kml></label>
            <button class="btn btn-primary" data-act="nuevoPozo">${icon('plus', 16)} Pozo</button>` : '')}
        </div>
      </div>
      <div class="pz-stats" data-stats></div>
      <div class="col-wrap ruta">
        <section class="card col-rutas"><div class="card-h col-filtros">
            <div class="search">${raw(icon('search', 16))}<input data-q placeholder="Buscar pozo…" aria-label="Buscar pozo"></div>
            <select class="select" data-estado aria-label="Estado"><option value="">Todos los estados</option>${raw(Object.entries(ESTADOS_POZO).map(([k, v]) => `<option value="${k}">${v.texto}</option>`).join(''))}</select></div>
          <div class="card-b flush pz-list" data-lista></div></section>
        <section class="card col-mapa"><div class="col-map" data-map></div><div class="pz-pick" data-pick hidden>${raw(icon('target', 16))} Pulsa en el mapa la posición del pozo <button class="btn btn-ghost btn-sm" data-act="cancelarPick">Cancelar</button></div></section>
      </div>`;
    this.on('click', '[data-act]', (ev, b) => { ev.stopPropagation(); this.fire(b.dataset.act, b.closest('[data-id]')?.dataset.id); });
    this.on('click', '[data-pozo]', (ev, el) => this.fire('pozo', el.dataset.pozo));
    this.on('input', '[data-q]', (ev, el) => this.fire('filtro', 'q', el.value.trim().toLowerCase()));
    this.on('change', '[data-estado]', (ev, el) => this.fire('filtro', 'estado', el.value));
    this.on('change', '[data-kml]', (ev, el) => { this.fire('kml', el.files[0]); el.value = ''; });
    this.on('change', '[data-carpetas]', (ev, el) => { this.fire('carpetas', [...el.files]); el.value = ''; });
  }

  renderStats(c, total, long) {
    this.$('[data-stats]').innerHTML = `<span class="pz-chip big">${total} pozos${long ? ' · ' + distTxt(long) : ''}</span>${chipsEstado(c)}`;
  }

  renderLista(pozos, { sel, nReg }) {
    this.$('[data-lista]').innerHTML = pozos.length ? pozos.map((p) => {
      const est = estadoPozo(p.estado);
      return `<div class="pz-item ${p.id === sel ? 'on' : ''}" data-pozo="${e(p.id)}">
        <span class="pz-num" style="background:${est.color}">${e(p.num ?? '?')}</span>
        <div class="pz-i"><b>${e(p.nombre || 'Pozo ' + p.num)}</b><div class="muted sm">${e(p.profundidad || '—')}${nReg[p.id] ? ` · ${nReg[p.id]} reg.` : ''}</div></div>
        ${tag(est.texto, est.clase, true)}</div>`;
    }).join('') : vacio('map', 'Sin pozos', 'Añade pozos con «Pozo», importando un KML o desde el programa anterior.');
  }

  pick(on) { this.$('[data-pick]').hidden = !on; this.$('[data-map]').classList.toggle('picking', on); }

  // ── Ficha del pozo (en ventana) ─────────────────────────────
  fichaHtml({ p, regs, puedeGestionar, puedeRegistrar }) {
    const est = estadoPozo(p.estado);
    const coords = typeof p.lat === 'number' ? `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}` : '—';
    return `<div class="ficha-cal">
      <div class="ficha-top">${tag(est.texto, est.clase)} <span class="muted sm">Pozo nº ${e(p.num ?? '?')} · profundidad ${e(p.profundidad || '—')}</span></div>
      <dl class="kv kv-2">
        <dt>Coordenadas</dt><dd class="mono sm">${coords}</dd>
        <dt>Ubicación</dt><dd>${typeof p.lat === 'number' ? `<a href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}" target="_blank" rel="noopener">${icon('external', 13)} Google Maps</a> · <a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}" target="_blank" rel="noopener">Cómo llegar</a>` : '—'}</dd>
        ${p.notas ? `<dt>Notas</dt><dd style="grid-column:2/-1">${e(p.notas)}</dd>` : ''}
      </dl>
      <div class="ficha-acc" style="border:0;padding:0">
        ${puedeRegistrar ? `<button class="btn btn-primary btn-sm" data-fa="registrar">${icon('plus', 14)} Registrar trabajo / incidencia</button>` : ''}
        ${puedeGestionar ? `<button class="btn btn-ghost btn-sm" data-fa="editar">${icon('edit', 14)} Editar</button><button class="btn btn-ghost btn-sm c-bad" data-fa="borrar">${icon('trash', 14)} Eliminar</button>` : ''}
      </div>
      <h4 class="ficha-h">Historial (${regs.length})</h4>
      ${regs.length ? `<div class="pz-hist">${regs.map((r) => { const re = estadoPozo(r.resultado); return `<div class="pz-h" data-reg="${e(r.id)}">
        <div class="pz-h-top"><b>${e(r.tipo)}</b><span class="muted sm">${fechaCorta(r.fecha)}${r.tecnico ? ' · ' + e(r.tecnico) : ''}</span>${tag(re.texto, re.clase, true)}
          ${puedeGestionar ? `<button class="icon-btn sm" data-fa="borrarReg" data-r="${e(r.id)}" title="Eliminar registro">${icon('trash', 14)}</button>` : ''}</div>
        ${r.descripcion ? `<div class="sm">${e(r.descripcion)}</div>` : ''}
        ${r.nFotos ? `<div class="pz-fotos" data-fotos="${e(r.id)}"><span class="muted sm">Cargando ${r.nFotos} foto${r.nFotos > 1 ? 's' : ''}…</span></div>` : ''}</div>`; }).join('')}</div>`
        : '<p class="muted sm">Sin registros todavía.</p>'}
    </div>`;
  }
}
