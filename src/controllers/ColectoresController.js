import { Controller } from '../core/Controller.js';
import { ColectoresView, ColectorView } from '../views/ColectoresView.js';
import { ColectoresModel, TIPOS_TRABAJO, puntosKml, agruparPuntos } from '../models/ColectoresModel.js';
import { comprimirFoto } from '../models/BiologiaModel.js';
import { cargarLeaflet, crearMapa, iconoPozo, estadoPozo, ESTADOS_POZO, PALETA_RUTAS, conCoords, longitudRuta, planoEsquematico } from '../ui/mapa.js';
import { imprimirHtml } from '../ui/informeReactor.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, isoDate, fechaCorta, num } from '../utils/format.js';

const LS_OCULTAS = 'sgi-col-ocultas';
const leerOcultas = () => { try { return new Set(JSON.parse(localStorage.getItem(LS_OCULTAS) || '[]')); } catch { return new Set(); } };
const guardarOcultas = (s) => { try { localStorage.setItem(LS_OCULTAS, JSON.stringify([...s])); } catch { /* privado */ } };
const COLORES = PALETA_RUTAS.map((c, i) => ({ value: c, label: ['Verde azulado', 'Azul', 'Naranja', 'Frambuesa', 'Violeta', 'Turquesa', 'Rosa', 'Oliva'][i] }));

/* ════════════════════════════════════════════════════════════════
   Mapa general de colectores
   ════════════════════════════════════════════════════════════════ */
export class ColectoresController extends Controller {
  async mount(container) {
    this.ocultas = leerOcultas();
    this.model = this.use(new ColectoresModel(this.ctx.db));
    this.view = new ColectoresView(container).bind({
      abrir: (id) => this.ctx.router.go(`/colectores/${id}`),
      visible: (id, on) => { if (on) this.ocultas.delete(id); else this.ocultas.add(id); guardarOcultas(this.ocultas); this.pintarMapa(); },
      nuevaRuta: () => this.editarRuta(null),
      editarRuta: (id) => this.editarRuta(id),
      importar: () => importarAntiguo(this),
    });
    this.view.render({ puedeGestionar: this.can('colectores.gestionar') });
    this.model.on('change', () => this.pintar());
    this.model.on('error', (err) => this.ctx.toast.error('No se pudieron cargar los colectores: ' + (err?.message || err)));
    this.model.watchTodo();
    try {
      this.L = await cargarLeaflet();
      if (!this.view.$('[data-map]')) return;
      this.map = crearMapa(this.L, this.view.$('[data-map]'));
      this.capa = this.L.layerGroup().addTo(this.map);
    } catch (err) { console.error(err); this.ctx.toast.error('No se pudo cargar el mapa.'); return; }
    try { this.pintarMapa(true); } catch (err) { console.error(err); this.ctx.toast.error('Algún pozo tiene datos no válidos: ' + (err?.message || err)); }
  }

  rutas() {
    const m = this.model;
    return m.colectores.map((c) => {
      const ps = m.pozosDe(c.id);
      const ult = m.registros.find((r) => r.colector === c.id);
      return { ...c, color: m.colorDe(c), n: ps.length, conteo: m.conteo(ps), long: longitudRuta(ps.filter(conCoords)), ultimo: ult?.fecha, visible: !this.ocultas.has(c.id) };
    });
  }

  pintar() {
    if (!this.model.listo.c) return;
    this.view.renderResumen(this.model.resumen());
    this.view.renderRutas(this.rutas(), { puedeGestionar: this.can('colectores.gestionar') });
    this.pintarMapa(!this._encuadrado);
  }

  pintarMapa(encuadrar = false) {
    if (!this.map || !this.model.listo.p) return;
    const L = this.L;
    this.capa.clearLayers();
    const todos = [];
    this.rutas().filter((r) => r.visible).forEach((r) => {
      const ps = this.model.pozosDe(r.id).filter(conCoords);
      if (ps.length > 1) L.polyline(ps.map((p) => [p.lat, p.lon]), { color: r.color, weight: 4, opacity: 0.85 }).addTo(this.capa);
      ps.forEach((p) => {
        const est = estadoPozo(p.estado);
        L.marker([p.lat, p.lon], { icon: iconoPozo(L, { num: p.num, color: r.color, borde: p.estado === 'operativo' ? '#fff' : est.color }) })
          .bindPopup(this.view.popupPozo(p, r)).addTo(this.capa);
        todos.push([p.lat, p.lon]);
      });
    });
    if (encuadrar && todos.length) { this.map.fitBounds(L.latLngBounds(todos), { padding: [40, 40], maxZoom: 16 }); this._encuadrado = true; }
    if (encuadrar && !this._avisoSinCoords) {
      const sin = this.rutas().reduce((n, r) => n + this.model.pozosDe(r.id).filter((p) => !conCoords(p)).length, 0);
      if (sin) { this._avisoSinCoords = true; this.ctx.toast.warn(`${sin} pozo${sin === 1 ? '' : 's'} sin coordenadas: no salen en el mapa. Entra en su ruta y edítalos para situarlos.`); }
    }
  }

  async editarRuta(id) {
    if (!this.can('colectores.gestionar')) return;
    const c = id ? this.model.colector(id) : null;
    const d = await this.ctx.modal.form({
      titulo: c ? `Editar ${c.nombre}` : 'Nueva ruta de colector', ancho: 520, textoEnviar: c ? 'Guardar' : 'Crear ruta',
      valores: c ? { ...c, color: this.model.colorDe(c) } : { color: PALETA_RUTAS[this.model.colectores.length % PALETA_RUTAS.length] },
      campos: [
        { name: 'nombre', label: 'Nombre', required: true, full: true, placeholder: 'Colector norte' },
        { name: 'descripcion', label: 'Descripción', full: true, placeholder: 'Tramo, municipio, observaciones…' },
        { name: 'color', label: 'Color en el mapa', type: 'select', options: COLORES },
        ...(c ? [{ name: 'borrar', label: 'Eliminar esta ruta con todos sus pozos y registros', type: 'checkbox', full: true }] : []),
      ],
    });
    if (!d) return;
    if (c && d.borrar) {
      const n = this.model.pozosDe(id).length;
      if (await this.ctx.modal.confirm(`¿Eliminar «${c.nombre}»${n ? ` con sus ${n} pozos, registros y fotos` : ''}? No se puede deshacer.`, { peligro: true, ok: 'Eliminar ruta' })) {
        await this.run(() => this.model.borrarColector(id), 'Ruta eliminada.');
      }
      return;
    }
    const datos = { nombre: d.nombre, descripcion: d.descripcion, color: d.color };
    if (c) await this.run(() => this.model.editarColector(id, datos), 'Ruta actualizada.');
    else {
      const nid = await this.run(() => this.model.crearColector(datos, this.session.firma()), 'Ruta creada.');
      if (nid) this.ctx.router.go(`/colectores/${nid}`);
    }
  }

  destroy() { this.map?.remove(); super.destroy(); }
}

/* ════════════════════════════════════════════════════════════════
   Una ruta: pozos, mapa, fichas, registros con fotos
   ════════════════════════════════════════════════════════════════ */
export class ColectorController extends Controller {
  async mount(container, { id, query = {} }) {
    this.cid = id;
    this.filtros = { q: '', estado: '' };
    this.sel = null;
    this.container = container;
    this.model = this.use(new ColectoresModel(this.ctx.db));
    this.model.on('error', (err) => this.ctx.toast.error('No se pudo cargar la ruta: ' + (err?.message || err)));
    this.model.on('change', () => {
      if (!this.view) {
        const c = this.model.colector(id);
        if (!c) { this.ctx.toast.warn('La ruta no existe.'); this.ctx.router.go('/colectores'); return; }
        this.montarVista(c, query.pozo);
      } else this.pintar();
      this.refrescarFicha?.();
    });
    this.model.watchTodo();
  }

  get ges() { return this.can('colectores.gestionar'); }
  get reg() { return this.can('colectores.registrar'); }
  get ruta() { const c = this.model.colector(this.cid); return c ? { ...c, color: this.model.colorDe(c) } : null; }

  async montarVista(c, pozoInicial) {
    this.view = new ColectorView(this.container).bind({
      pozo: (pid) => this.seleccionar(pid, true),
      filtro: (k, v) => { this.filtros[k] = v; this.pintar(); },
      nuevoPozo: () => this.empezarPick(),
      cancelarPick: () => { this.picking = false; this.view.pick(false); },
      excel: () => this.excel(),
      informe: () => this.informe(),
      kml: (f) => this.kml(f),
      carpetas: (fs) => this.carpetas(fs),
    });
    this.view.render({ ruta: { ...c, color: this.model.colorDe(c) }, puedeGestionar: this.ges, puedeRegistrar: this.reg });
    this.pintar();
    try {
      this.L = await cargarLeaflet();
      this.map = crearMapa(this.L, this.view.$('[data-map]'));
      this.capa = this.L.layerGroup().addTo(this.map);
      this.map.on('click', (ev) => this.clickMapa(ev.latlng));
    } catch (err) { console.error(err); this.ctx.toast.error('No se pudo cargar el mapa.'); }
    try { if (this.map) this.pintarMapa(true); } catch (err) { console.error(err); this.ctx.toast.error('Algún pozo tiene datos no válidos: ' + (err?.message || err)); }
    if (pozoInicial && this.model.pozo(pozoInicial)) this.seleccionar(pozoInicial, true);
  }

  pozosFiltrados() {
    const { q, estado } = this.filtros;
    return this.model.pozosDe(this.cid).filter((p) => (!estado || p.estado === estado) && (!q || `${p.num} ${p.nombre} ${p.notas || ''}`.toLowerCase().includes(q)));
  }

  pintar() {
    const ps = this.model.pozosDe(this.cid);
    const nReg = {};
    this.model.registros.forEach((r) => { if (r.colector === this.cid) nReg[r.pozoId] = (nReg[r.pozoId] || 0) + 1; });
    this.view.renderStats(this.model.conteo(ps), ps.length, longitudRuta(ps.filter(conCoords)));
    this.view.renderLista(this.pozosFiltrados(), { sel: this.sel, nReg });
    this.pintarMapa();
  }

  pintarMapa(encuadrar = false) {
    if (!this.map) return;
    const L = this.L, ruta = this.ruta;
    this.capa.clearLayers();
    this.marcadores = {};
    const ps = this.pozosFiltrados().filter(conCoords);
    if (ps.length > 1) L.polyline(ps.map((p) => [p.lat, p.lon]), { color: ruta.color, weight: 3, opacity: 0.7, dashArray: '6 5' }).addTo(this.capa);
    ps.forEach((p) => {
      const m = L.marker([p.lat, p.lon], { icon: iconoPozo(L, { num: p.num, color: estadoPozo(p.estado).color, sel: p.id === this.sel }), title: p.nombre })
        .on('click', (ev) => (this.picking ? this.clickMapa(ev.latlng) : this.seleccionar(p.id, true))).addTo(this.capa);
      this.marcadores[p.id] = m;
    });
    if (encuadrar && ps.length) this.map.fitBounds(L.latLngBounds(ps.map((p) => [p.lat, p.lon])), { padding: [40, 40], maxZoom: 17 });
  }

  seleccionar(pid, abrirFicha) {
    const p = this.model.pozo(pid);
    if (!p) return;
    this.sel = pid;
    this.pintar();
    if (this.map && conCoords(p)) this.map.flyTo([p.lat, p.lon], Math.max(this.map.getZoom(), 17), { duration: 0.6 });
    if (abrirFicha) this.ficha(pid);
  }

  // ── Alta de pozo eligiendo el punto en el mapa ─────────────────
  empezarPick() {
    if (!this.ges) return;
    if (!this.map) return this.editarPozo(null, {});
    this.picking = true;
    this.view.pick(true);
  }

  clickMapa(ll) {
    if (!this.picking) return;
    this.picking = false;
    this.view.pick(false);
    if (this._editando) { const ed = this._editando; this._editando = null; return this.editarPozo(ed, { lat: ll.lat, lon: ll.lng }); }
    this.editarPozo(null, { lat: ll.lat, lon: ll.lng });
  }

  async editarPozo(pid, coords = {}) {
    if (!this.ges) return;
    const p = pid ? this.model.pozo(pid) : null;
    const nuevoNum = this.model.siguienteNum(this.cid);
    const base = p ? { ...p } : { num: nuevoNum, nombre: `Pozo ${nuevoNum}`, estado: 'operativo' };
    if (coords.lat != null) { base.lat = +coords.lat.toFixed(7); base.lon = +coords.lon.toFixed(7); }
    const d = await this.ctx.modal.form({
      titulo: p ? `Editar ${p.nombre}` : 'Nuevo pozo', ancho: 560, textoEnviar: p ? 'Guardar' : 'Añadir pozo', valores: base,
      campos: [
        { name: 'num', label: 'Nº en la ruta', type: 'number', required: true, min: 0, step: 1 },
        { name: 'nombre', label: 'Nombre', required: true, placeholder: 'Pozo 42' },
        { name: 'profundidad', label: 'Profundidad', placeholder: '150 cm · sellado' },
        { name: 'estado', label: 'Estado', type: 'select', options: Object.entries(ESTADOS_POZO).map(([k, v]) => ({ value: k, label: v.texto })) },
        { name: 'lat', label: 'Latitud', type: 'number', required: true, step: 'any', placeholder: '28.3161', help: p ? 'Cambia las coordenadas para mover el pozo' : 'Tomada del mapa' },
        { name: 'lon', label: 'Longitud', type: 'number', required: true, step: 'any', placeholder: '-16.4043' },
        { name: 'notas', label: 'Notas', type: 'textarea', full: true, rows: 2, placeholder: 'Marco dañado, acometida, sellado…' },
      ],
      validar: (x) => (!(Math.abs(x.lat) <= 90) || !(Math.abs(x.lon) <= 180) ? 'Coordenadas no válidas.' : null),
    });
    if (!d) return;
    const r = await this.run(() => this.model.guardarPozo(this.cid, { ...d, num: Math.round(d.num) }, pid, this.session.firma()), p ? 'Pozo actualizado.' : 'Pozo añadido.');
    if (r !== undefined && !p) this.sel = r;
  }

  // ── Ficha ──────────────────────────────────────────────────────
  ficha(pid) {
    const m = this.model;
    const p0 = m.pozo(pid);
    const modal = this.ctx.modal.open({ titulo: p0.nombre || `Pozo ${p0.num}`, subtitulo: this.ruta.nombre, ancho: 760, body: '' });
    const cacheFotos = {};
    const pintar = () => {
      const p = m.pozo(pid);
      if (!p) { modal.close(); return; }
      modal.el.querySelector('.modal-b').innerHTML = this.view.fichaHtml({ p, regs: m.registrosDe(pid), puedeGestionar: this.ges, puedeRegistrar: this.reg });
      modal.el.querySelectorAll('[data-fotos]').forEach(async (box) => {
        const rid = box.dataset.fotos;
        try {
          cacheFotos[rid] ||= await m.fotosDe(rid);
          box.innerHTML = cacheFotos[rid].map((f, i) => `<img src="${f.data}" alt="Foto ${i + 1}" data-foto="${e(f.id)}" data-r="${e(rid)}" loading="lazy">`).join('') || '<span class="muted sm">Sin fotos</span>';
        } catch { box.innerHTML = '<span class="muted sm">No se pudieron cargar las fotos.</span>'; }
      });
    };
    pintar();
    this.refrescarFicha = () => { Object.keys(cacheFotos).forEach((k) => delete cacheFotos[k]); pintar(); };
    modal.onClose = () => { this.refrescarFicha = null; };
    modal.el.addEventListener('click', async (ev) => {
      const img = ev.target.closest('[data-foto]');
      if (img) return this.verFoto(cacheFotos[img.dataset.r]?.find((f) => f.id === img.dataset.foto), m.pozo(pid));
      const b = ev.target.closest('[data-fa]');
      if (!b) return;
      const a = b.dataset.fa;
      if (a === 'registrar') { modal.close(); this.registrar(pid); }
      if (a === 'editar') { modal.close(); this.editarPozo(pid); }
      if (a === 'borrar') {
        const n = m.registrosDe(pid).length;
        if (await this.ctx.modal.confirm(`¿Eliminar ${m.pozo(pid).nombre}${n ? ` y sus ${n} registros` : ''}?`, { peligro: true, ok: 'Eliminar' })) {
          modal.close();
          await this.run(() => m.borrarPozo(pid), 'Pozo eliminado.');
        }
      }
      if (a === 'borrarReg') {
        if (await this.ctx.modal.confirm('¿Eliminar este registro y sus fotos?', { peligro: true, ok: 'Eliminar' })) await this.run(() => m.borrarRegistro(b.dataset.r), 'Registro eliminado.');
        this.ficha(pid);
      }
    });
  }

  verFoto(foto, pozo) {
    if (!foto) return;
    const puedeBorrar = this.ges || foto.por?.uid === this.session.uid;
    const v = this.ctx.modal.open({
      titulo: pozo.nombre, ancho: 980,
      body: `<div class="pz-lb"><img src="${foto.data}" alt=""></div>`,
      acciones: `${puedeBorrar ? `<button class="btn btn-ghost c-bad" data-x="del">${icon('trash', 16)} Eliminar foto</button>` : ''}<a class="btn btn-primary" href="${foto.data}" download="pozo-${pozo.num}-${foto.id}.jpg">${icon('download', 16)} Descargar</a>`,
    });
    // Al cerrar la foto se vuelve a la ficha del pozo
    v.onClose = () => setTimeout(() => { if (this.model.pozo(pozo.id)) this.ficha(pozo.id); }, 200);
    v.el.querySelector('[data-x="del"]')?.addEventListener('click', async () => {
      v.onClose = null;
      if (await this.ctx.modal.confirm('¿Eliminar esta foto?', { peligro: true, ok: 'Eliminar' })) await this.run(() => this.model.borrarFoto(foto), 'Foto eliminada.');
      this.ficha(pozo.id);
    });
  }

  // ── Registro de trabajo / incidencia con fotos ─────────────────
  registrar(pid) {
    const p = this.model.pozo(pid);
    let fotos = [];
    const modal = this.ctx.modal.open({
      titulo: `Registrar · ${p.nombre}`, subtitulo: 'Inspección, limpieza, mantenimiento, avería o reparación', ancho: 600,
      body: `<form class="form-grid" novalidate>
        <label class="field"><span>Tipo</span><select name="tipo">${TIPOS_TRABAJO.map((t) => `<option>${t}</option>`).join('')}</select></label>
        <label class="field"><span>Fecha <i class="req">*</i></span><input type="date" name="fecha" value="${isoDate()}" max="${isoDate()}"></label>
        <label class="field"><span>Técnico</span><input name="tecnico" value="${e(this.session.nombre || '')}"></label>
        <label class="field"><span>Estado resultante del pozo</span><select name="resultado">${Object.entries(ESTADOS_POZO).map(([k, v]) => `<option value="${k}" ${k === p.estado ? 'selected' : ''}>${v.texto}</option>`).join('')}</select></label>
        <label class="field full"><span>Descripción</span><textarea name="descripcion" rows="3" placeholder="Trabajo realizado o incidencia observada…"></textarea></label>
        <div class="field full"><span>Fotos</span>
          <label class="pz-drop">${icon('upload', 22)}<b>Añadir fotos</b><small>Cámara, galería u ordenador · se reducen automáticamente</small>
            <input type="file" accept="image/*" multiple hidden data-in></label>
          <div class="pz-prev" data-prev></div></div>
        <div class="form-err full" hidden></div></form>`,
      acciones: `<button class="btn btn-ghost" type="button" data-cancel>Cancelar</button><button class="btn btn-primary" type="button" data-ok>${icon('check', 16)} Guardar registro</button>`,
    });
    const f = modal.el.querySelector('form'), prev = f.querySelector('[data-prev]');
    const pintarPrev = () => { prev.innerHTML = fotos.map((d, i) => `<div class="pz-pv"><img src="${d}" alt=""><button type="button" data-q="${i}" aria-label="Quitar">×</button></div>`).join(''); };
    f.querySelector('[data-in]').addEventListener('change', async (ev) => {
      const files = [...ev.target.files];
      ev.target.value = '';
      prev.insertAdjacentHTML('beforeend', '<span class="muted sm" data-cargando>Procesando fotos…</span>');
      for (const file of files) { const d = await comprimirFoto(file); if (d) fotos.push(d); }
      pintarPrev();
    });
    prev.addEventListener('click', (ev) => { const b = ev.target.closest('[data-q]'); if (b) { fotos.splice(+b.dataset.q, 1); pintarPrev(); } });
    modal.el.querySelector('[data-cancel]').addEventListener('click', () => modal.close());
    modal.el.querySelector('[data-ok]').addEventListener('click', async () => {
      if (!f.fecha.value) { const er = f.querySelector('.form-err'); er.textContent = 'Indica la fecha.'; er.hidden = false; return; }
      const datos = { tipo: f.tipo.value, fecha: f.fecha.value, tecnico: f.tecnico.value.trim(), resultado: f.resultado.value, descripcion: f.descripcion.value.trim() };
      modal.close();
      await this.run(() => this.model.registrar(p, datos, fotos, this.session.firma()), `${datos.tipo} registrada${fotos.length ? ` con ${fotos.length} foto${fotos.length > 1 ? 's' : ''}` : ''}.`);
    });
  }

  // ── Importar KML ───────────────────────────────────────────────
  async kml(file) {
    if (!file) return;
    let grupos;
    try { grupos = agruparPuntos(puntosKml(await file.text())); } catch (err) { return this.ctx.toast.error(err.message || 'No se pudo leer el KML.'); }
    if (!grupos.length) return this.ctx.toast.warn('El KML no contiene puntos.');
    const total = grupos.reduce((s, g) => s + g.length, 0);
    const modal = this.ctx.modal.open({
      titulo: 'Importar puntos desde KML', ancho: 600,
      body: `<p class="sm">Se han encontrado <b>${total}</b> puntos en <b>${grupos.length}</b> tramo${grupos.length > 1 ? 's' : ''} (separados por saltos de más de 300 m). Marca los que quieras importar como pozos de esta ruta.</p>
        <div class="pz-kml">${grupos.map((g, i) => `<label class="chk-l pz-kml-g"><input type="checkbox" data-g="${i}" ${grupos.length === 1 ? 'checked' : ''}> <span><b>Tramo ${i + 1}</b> · ${g.length} punto${g.length === 1 ? "" : "s"}${g[0].nombre ? ` · de «${e(g[0].nombre)}» a «${e(g.at(-1).nombre)}»` : ''}</span></label>`).join('')}</div>
        <label class="field" style="margin-top:12px;max-width:220px"><span>Empezar numeración en</span><input type="number" min="0" step="1" value="${this.model.siguienteNum(this.cid)}" data-desde></label>`,
      acciones: `<button class="btn btn-ghost" type="button" data-cancel>Cancelar</button><button class="btn btn-primary" type="button" data-ok>${icon('check', 16)} Importar</button>`,
    });
    modal.el.querySelector('[data-cancel]').addEventListener('click', () => modal.close());
    modal.el.querySelector('[data-ok]').addEventListener('click', async () => {
      const sel = [...modal.el.querySelectorAll('[data-g]:checked')].map((c) => +c.dataset.g);
      if (!sel.length) return this.ctx.toast.warn('Marca al menos un tramo.');
      const desde = Math.max(0, parseInt(modal.el.querySelector('[data-desde]').value, 10) || 1);
      modal.close();
      const pts = sel.sort((a, b) => a - b).flatMap((i) => grupos[i]);
      const n = await this.run(() => this.model.importarPuntos(this.cid, pts, desde, this.session.firma()));
      if (n) { this.ctx.toast.ok(`Importados ${n} pozos (del ${desde} al ${desde + n - 1}).`); setTimeout(() => this.pintarMapa(true), 300); }
    });
  }

  // ── Importar fotos por carpetas (una subcarpeta por pozo) ──────
  async carpetas(files) {
    const imgs = files.filter((f) => /^image\//.test(f.type));
    if (!imgs.length) return this.ctx.toast.warn('No hay imágenes en la carpeta elegida.');
    const grupos = {};
    imgs.forEach((f) => { const parts = (f.webkitRelativePath || f.name).split('/'); const k = parts.length >= 2 ? parts.at(-2) : '(raíz)'; (grupos[k] ||= []).push(f); });
    const asign = Object.entries(grupos).map(([carpeta, fs]) => ({ carpeta, fs, pozo: this.model.pozoDeCarpeta(this.cid, carpeta) }));
    const ok = asign.filter((a) => a.pozo), sin = asign.filter((a) => !a.pozo);
    if (!ok.length) return this.ctx.toast.warn('Ninguna carpeta coincide con un pozo (usa nombres como «Pozo 12» o «12»).');
    if (!(await this.ctx.modal.confirm(`Se crearán ${ok.length} registros de inspección con ${ok.reduce((s, a) => s + a.fs.length, 0)} fotos.${sin.length ? ` ${sin.length} carpeta(s) no coinciden con ningún pozo: ${sin.map((a) => a.carpeta).slice(0, 6).join(', ')}${sin.length > 6 ? '…' : ''}.` : ''}`, { titulo: 'Importar fotos por carpetas', ok: 'Importar' }))) return;
    let hechas = 0;
    const t = this.ctx.toast.info?.('Importando fotos…');
    await this.run(async () => {
      for (const a of ok) {
        const datos = [];
        for (const f of a.fs) { const d = await comprimirFoto(f, 1000, 0.7); if (d) datos.push(d); }
        if (datos.length) await this.model.registrar(a.pozo, { tipo: 'Inspección', fecha: isoDate(), tecnico: this.session.nombre, resultado: a.pozo.estado || 'operativo', descripcion: `Fotos importadas de la carpeta «${a.carpeta}»` }, datos, this.session.firma());
        hechas += datos.length;
      }
    });
    t?.close?.();
    this.ctx.toast.ok(`Importadas ${hechas} fotos en ${ok.length} pozos.`);
  }

  // ── Excel ──────────────────────────────────────────────────────
  async excel() {
    const ruta = this.ruta, ps = this.model.pozosDe(this.cid);
    await this.run(async () => {
      const mod = await import('exceljs');
      const wb = new (mod.default || mod).Workbook();
      const cab = (ws) => { ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E9F8E' } }; }); ws.views = [{ state: 'frozen', ySplit: 1 }]; };
      const w1 = wb.addWorksheet('Pozos');
      w1.columns = [{ header: 'Nº', width: 6 }, { header: 'Nombre', width: 16 }, { header: 'Profundidad', width: 14 }, { header: 'Estado', width: 15 }, { header: 'Latitud', width: 12 }, { header: 'Longitud', width: 12 }, { header: 'Mapa', width: 14 }, { header: 'Registros', width: 10 }, { header: 'Notas', width: 44 }];
      ps.forEach((p) => {
        const r = w1.addRow([p.num, p.nombre, p.profundidad, estadoPozo(p.estado).texto, p.lat, p.lon, '', this.model.registrosDe(p.id).length, p.notas]);
        if (conCoords(p)) { r.getCell(7).value = { text: 'Ver ubicación', hyperlink: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}` }; r.getCell(7).font = { color: { argb: 'FF2F6FD0' }, underline: true }; }
      });
      cab(w1);
      const w2 = wb.addWorksheet('Historial');
      w2.columns = [{ header: 'Nº pozo', width: 8 }, { header: 'Pozo', width: 16 }, { header: 'Fecha', width: 12 }, { header: 'Tipo', width: 14 }, { header: 'Técnico', width: 18 }, { header: 'Estado resultante', width: 16 }, { header: 'Descripción', width: 50 }, { header: 'Fotos', width: 8 }];
      this.model.registros.filter((r) => r.colector === this.cid).sort((a, b) => (a.pozoNum || 0) - (b.pozoNum || 0) || a.fecha.localeCompare(b.fecha))
        .forEach((r) => w2.addRow([r.pozoNum, r.pozoNombre, r.fecha, r.tipo, r.tecnico, estadoPozo(r.resultado).texto, r.descripcion, r.nFotos || 0]));
      cab(w2);
      const buf = await wb.xlsx.writeBuffer();
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([buf])), download: `colector-${ruta.nombre.replace(/\W+/g, '-').toLowerCase()}-${isoDate()}.xlsx` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
  }

  // ── Informe imprimible ─────────────────────────────────────────
  async informe() {
    const d = await this.ctx.modal.form({
      titulo: 'Informe de la ruta', ancho: 460, textoEnviar: 'Generar informe', valores: { fotos: true, soloConRegistros: false },
      campos: [{ name: 'fotos', label: 'Incluir las fotos de los registros', type: 'checkbox', full: true }, { name: 'soloConRegistros', label: 'Solo pozos con registros', type: 'checkbox', full: true }],
    });
    if (!d) return;
    const ruta = this.ruta, m = this.model;
    const ps = m.pozosDe(this.cid);
    const fotos = {};
    if (d.fotos) {
      const fs = await this.run(() => m.fotosColector(this.cid));
      (fs || []).sort((a, b) => (a.orden || 0) - (b.orden || 0)).forEach((f) => (fotos[f.registroId] ||= []).push(f.data));
    }
    const c = m.conteo(ps);
    const plano = planoEsquematico(ps);
    const css = `<style>#print-area{font:10pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}@page{size:A4;margin:14mm 12mm}
      #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid ${ruta.color};padding-bottom:10px;margin-bottom:12px}
      #print-area h1{font-size:17pt;margin:0}#print-area .sub{color:#46566b;font-size:9.5pt}
      #print-area .plano{width:100%;border:1px solid #d4dce6;border-radius:4px}
      #print-area .pz{page-break-inside:avoid;border:1px solid #d4dce6;border-radius:6px;padding:8px 10px;margin:10px 0}
      #print-area h3{font-size:11pt;margin:0 0 6px}
      #print-area table{width:100%;border-collapse:collapse}#print-area th,#print-area td{border:1px solid #d4dce6;padding:3px 6px;font-size:8.6pt;text-align:left;vertical-align:top}
      #print-area th{background:#f4f6f9}#print-area .fts{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}#print-area .fts img{width:110px;height:110px;object-fit:cover;border:1px solid #d4dce6;border-radius:3px}
      #print-area .ft{font-size:8pt;color:#46566b;margin-top:6px;font-weight:700}</style>`;
    const cuerpo = ps.filter((p) => !d.soloConRegistros || m.registrosDe(p.id).length).map((p) => {
      const regs = m.registrosDe(p.id);
      return `<div class="pz"><h3>Pozo ${e(p.num)} — ${e(p.nombre)}</h3>
        <table><tr><th>Profundidad</th><td>${e(p.profundidad || '—')}</td><th>Estado</th><td>${estadoPozo(p.estado).texto}</td><th>Coordenadas</th><td>${conCoords(p) ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}` : '—'}</td></tr>
        ${p.notas ? `<tr><th>Notas</th><td colspan="5">${e(p.notas)}</td></tr>` : ''}</table>
        ${regs.length ? `<table style="margin-top:6px"><tr><th>Fecha</th><th>Tipo</th><th>Técnico</th><th>Estado result.</th><th>Descripción</th><th>Fotos</th></tr>
          ${regs.map((r) => `<tr><td>${fechaCorta(r.fecha)}</td><td>${e(r.tipo)}</td><td>${e(r.tecnico || '—')}</td><td>${estadoPozo(r.resultado).texto}</td><td>${e(r.descripcion || '—')}</td><td>${r.nFotos || '—'}</td></tr>`).join('')}</table>
          ${d.fotos ? regs.filter((r) => fotos[r.id]?.length).map((r) => `<div class="ft">${fechaCorta(r.fecha)} · ${e(r.tipo)}</div><div class="fts">${fotos[r.id].map((src) => `<img src="${src}" alt="">`).join('')}</div>`).join('') : ''}` : ''}
      </div>`;
    }).join('');
    const html = `${css}<header><div><h1>${e(ruta.nombre)}</h1><div class="sub">${e(this.session.config?.nombre || 'EDAR')}${ruta.descripcion ? ' · ' + e(ruta.descripcion) : ''}</div></div>
      <div class="sub" style="text-align:right">Emitido: ${new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}<br>${e(this.session.nombre || '')}</div></header>
      <p class="sub">${ps.length} pozos · ${num(longitudRuta(ps.filter(conCoords)))} m de recorrido · ${Object.entries(ESTADOS_POZO).map(([k, v]) => `${v.texto}: ${c[k]}`).join(' · ')}</p>
      <img class="plano" src="${plano}" alt="Plano de la ruta"><p class="sub">Plano esquemático de la ruta (orden de pozos y estado actual).</p>${cuerpo}`;
    imprimirHtml(html, `Informe ${ruta.nombre}`);
  }

  destroy() { this.map?.remove(); super.destroy(); }
}

/* ── Importar del programa anterior (compartido) ─────────────────── */
function importarAntiguo(ctrl) {
  const modal = ctrl.ctx.modal.open({
    titulo: 'Importar del programa anterior', subtitulo: 'Rutas de colector, pozos e historial', ancho: 580,
    body: `<div class="crit-nota" style="margin:0 0 14px"><b>Cómo sacar los datos:</b><br>
      1. Abre la consola de Firebase del <b>proyecto antiguo</b> → <b>Realtime Database</b>.<br>
      2. En la raíz (la primera línea, con el nombre de la base de datos) pulsa <b>⋮</b> → <b>Exportar JSON</b>.<br>
      3. Elige aquí ese archivo. Se importan la ruta EDARu (<code>colector</code>) y las rutas añadidas (<code>rutas_colector</code>).<br>
      <span class="muted">Las fotos del programa antiguo se guardaban solo en el navegador, así que no viajan en el JSON: puedes subirlas con «Fotos por carpetas» dentro de cada ruta.</span></div>
      <label class="btn btn-primary" style="cursor:pointer">${icon('upload', 16)} Elegir archivo .json<input type="file" accept=".json,application/json" hidden data-file></label>
      <div data-imp style="margin-top:14px"></div>`,
  });
  modal.el.querySelector('[data-file]').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    let rutas = [];
    try { rutas = ctrl.model.analizarAntiguo(JSON.parse(await f.text())); } catch { rutas = []; }
    const zona = modal.el.querySelector('[data-imp]');
    if (!rutas.length) { zona.innerHTML = '<div class="form-err">No se han encontrado rutas de colector en el archivo.</div>'; return; }
    zona.innerHTML = `<table class="pt-tabla"><thead><tr><th>Ruta</th><th>Pozos</th><th>Registros</th></tr></thead><tbody>${rutas.map((r) => `<tr><td><b>${e(r.nombre)}</b></td><td>${r.wells.length}</td><td>${Object.values(r.records || {}).reduce((s, x) => s + (Array.isArray(x) ? x.length : Object.keys(x || {}).length), 0)}</td></tr>`).join('')}</tbody></table>
      <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" data-go>${icon('check', 16)} Importar</button></div>`;
    zona.querySelector('[data-go]').addEventListener('click', async () => {
      modal.close();
      const r = await ctrl.run(() => ctrl.model.importarAntiguo(rutas, ctrl.session.firma()));
      if (r) ctrl.ctx.toast.ok(`Importadas ${r.rutas} rutas, ${r.pozos} pozos y ${r.registros} registros.`);
    });
  });
}
