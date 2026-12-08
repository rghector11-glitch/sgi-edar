import { Controller } from '../core/Controller.js';
import { BiologiaModel, comprimirFoto } from '../models/BiologiaModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { BioHistorialView } from '../views/BioHistorialView.js';
import { BioAnalisisView } from '../views/BioAnalisisView.js';
import { BioGuiaView, fichaHtml, SECCIONES_GUIA } from '../views/BioGuiaView.js';
import { estadoVacio, estadoDesdeRegistro, registroDesdeEstado, hayDatos, alertasCabecera, alertasHistorial, frecuencias, NUM_CABECERA } from '../models/bio/registro.js';
import { ORG, OBYID, IDX_DESC, spec } from '../models/bio/filamentos.js';
import { puntuar, nFilled } from '../models/bio/identificacion.js';
import { diagnosticoMicrofauna, MFBY, AB_LBL } from '../models/bio/microfauna.js';
import { MA_FIELDS, ivfDesdeV30, nMacro } from '../models/bio/macroscopia.js';
import { CLAVE, longitudFilamentos, diagnosticoLongitud } from '../models/bio/guia.js';
import { imprimirInformeBio } from '../ui/informeBio.js';
import { isoDate } from '../utils/format.js';

const toNum = (v) => { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.')); return Number.isNaN(n) ? null : n; };

/** Permisos de edición: el autor mientras sea suyo, o supervisión. */
function puedeEditar(ctrl, r) {
  return ctrl.can('biologia.gestionar') || (ctrl.can('biologia.crear') && r.creadoPor?.uid === ctrl.session.uid);
}

/* ═══════════════ Historial ═══════════════ */
export class BioHistorialController extends Controller {
  async mount(container) {
    this.model = this.use(new BiologiaModel(this.ctx.db));
    this.view = new BioHistorialView(container).bind({
      abrir: (id) => this.ctx.router.go(`/biologia/analisis/${id}`),
      informe: (id) => this.informe(id),
      borrar: (id) => this.borrar(id),
      csv: () => this.csv(),
    });
    this.view.render({ puedeCrear: this.can('biologia.crear') });
    this.model.on('change', (R) => {
      this.view.renderKpis(R);
      this.view.renderTendencia(R);
      this.view.renderAlertas(alertasHistorial(R));
      this.view.renderFrecuencias(frecuencias(R));
      this.view.renderLista(R, { editar: (r) => puedeEditar(this, r), borrar: this.can('biologia.gestionar') });
    });
    this.model.watchRecientes();
  }

  async informe(id) {
    const r = this.model.items.find((x) => x.id === id);
    const fotos = { micro: [], lm: [], esp: [] };
    (await this.run(() => this.model.fotos(id)) || []).forEach((f) => (fotos[f.seccion] || fotos.micro).push(f));
    imprimirInformeBio(r, fotos, { instalacion: this.session.config?.nombre, appName: this.ctx.appName });
  }

  async borrar(id) {
    const r = this.model.items.find((x) => x.id === id);
    if (await this.ctx.modal.confirm(`Se eliminará el análisis del ${r.fecha} con sus fotos. No se puede deshacer.`, { titulo: 'Eliminar análisis', peligro: true, ok: 'Eliminar' })) {
      await this.run(() => this.model.borrar(id), 'Análisis eliminado.');
    }
  }

  csv() {
    const R = this.model.items;
    if (!R.length) return this.ctx.toast.warn('No hay registros.');
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const nf = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : v);
    const cab = ['Fecha', 'Hora', 'Punto', 'Analista', 'Indice', 'IVF', 'SS_reactor', 'Edad_d', 'FM', 'OD', 'Temp', 'Floculo', 'Gram', 'Neisser', 'Filamentos', 'Abundancias', 'Causas', 'Microfauna', 'Calidad_microfauna', 'Ciliados_ind_ml', 'V5_ml', 'V30_ml', 'pH', 'Conductividad_uS_cm', 'Velocidad_sedimentacion', 'Espumas_reactores', 'Observaciones'];
    const filas = R.map((r) => {
      const m = r.macro?.f || {};
      return [r.fecha, r.hora, r.punto, r.analista?.nombre, r.indice, r.ivf, r.sst, r.edad, r.fm, r.od, r.temp, r.floculo, r.gram, r.neisser,
        (r.generos || []).join('; '), (r.filamentos || []).map((f) => f.abundancia ?? '').join('; '), [...new Set((r.filamentos || []).flatMap((f) => f.causas || []))].join('; '),
        r.microfauna ? Object.entries(r.microfauna.items || {}).map(([k, v]) => `${MFBY[k]?.n || k} ${AB_LBL[v]}`).join('; ') : '',
        r.microfauna?.diag?.cal || '', r.microfauna?.diag?.indml ?? '', m.v5, m.v30, m.ph, m.cond, m.vsed, m.espReac, r.obs].map((v) => q(nf(v))).join(';');
    });
    const blob = new Blob(['﻿' + [cab.join(';'), ...filas].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `biologia-fango-${isoDate()}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  }
}

/* ═══════════════ Editor de análisis ═══════════════ */
export class BioAnalisisController extends Controller {
  async mount(container, { id }) {
    this.model = this.use(new BiologiaModel(this.ctx.db));
    this.nuevo = id === 'nuevo';
    this.tab = 'fil';
    this.draftKey = `sgi-bio-borrador-${this.session.uid}`;

    if (this.nuevo) {
      if (!this.can('biologia.crear')) return this.ctx.router.go('/biologia');
      this.s = estadoVacio(this.session.nombre);
      const b = this.leerBorrador();
      if (b) { this.s = b; this.ctx.toast.info('Se ha recuperado el borrador que no llegaste a guardar.'); }
    } else {
      const r = await this.model.get(id);
      if (!r) { this.ctx.toast.error('El análisis no existe.'); return this.ctx.router.go('/biologia'); }
      if (!puedeEditar(this, r)) { this.ctx.toast.warn('Solo puedes abrir tus propios análisis.'); return this.ctx.router.go('/biologia'); }
      const fotos = await this.model.fotos(id);
      this.s = estadoDesdeRegistro(r, fotos);
      this.original = r;
    }

    this.view = new BioAnalisisView(container).bind({
      cab: (k, v) => this.cab(k, v),
      indice: (i) => { this.s.indice = this.s.indice === i ? null : i; this.refrescarCabecera(); },
      floculo: (f) => { this.s.floculo = this.s.floculo === f ? null : f; this.refrescarCabecera(); },
      tab: (t) => this.abrirTab(t),
      col: (c, k, v) => this.col(c, k, v),
      ot: (c, k) => { const a = this.s.cols[c].obs.ot; const i = a.indexOf(k); i >= 0 ? a.splice(i, 1) : a.push(k); this.view.marcarOt(c, k, i < 0); this.view.renderCandidatos(this.s, c); this.cambio(); },
      ficha: (oid, c) => this.verFicha(oid, c),
      mf: (k, v) => { const it = this.s.mf.items; it[k] = it[k] === v ? 0 : v; if (!it[k]) delete it[k]; this.view.renderMfGrid(this.s); this.diagMf(); this.cambio(); },
      mfCont: (k, v) => { this.s.mf.cont[k] = toNum(v); this.diagMf(); this.cambio(); },
      macro: (k, v) => { const F = MA_FIELDS.find((x) => x.k === k); const val = F.num ? toNum(v) : v; if (val == null || val === '') delete this.s.macro[k]; else this.s.macro[k] = val; this.view.renderMacroCalc(this.s); this.cambio(); },
      usarIvf: () => { const v = ivfDesdeV30(this.s.macro, this.s.cab.sst); if (v != null) { this.s.cab.ivf = v; this.view.setValorCab('ivf', v); this.refrescarCabecera(); this.ctx.toast.ok(`IVF actualizado con la V30: ${v} ml/g`); } },
      fotos: (sec, files) => this.anadirFotos(sec, files),
      quitarFoto: (sec, i) => { this.s.fotos[sec].splice(i, 1); this.view.renderFotos(this.s, sec); this.cambio(); },
      guardar: () => this.guardar(),
      informe: () => this.informe(),
    });
    const puntos = ConfigModel.plantas(this.session.config).map((p) => `Reactor biológico · ${p.nombre}`);
    this.view.render(this.s, { editando: !this.nuevo, puntos: puntos.length > 1 ? puntos : [] });
    this.refrescarCabecera();
    this.abrirTab(this.tab);
  }

  /* ── Estado ── */
  cab(k, v) {
    this.s.cab[k] = NUM_CABECERA.includes(k) ? toNum(v) : v;
    if (['ivf', 'od'].includes(k)) this.view.renderAlertas(alertasCabecera(this.s));
    if (k === 'sst') this.view.renderMacroCalc(this.s);
    if (k === 'fm' && this.tab === 'mf') this.diagMf();
    this.cambio();
  }

  col(c, k, v) {
    const col = this.s.cols[c];
    if (k === 'final') col.final = v;
    else if (k === 'ab') col.ab = v;
    else if (k === 'cs0' || k === 'cs1') { col.obs.cs = col.obs.cs || [null, null]; col.obs.cs[k === 'cs0' ? 0 : 1] = toNum(v); if (col.obs.cs[0] == null && col.obs.cs[1] == null) delete col.obs.cs; }
    else if (k === 'd' || k === 'l') { const n = toNum(v); if (n == null) delete col.obs[k]; else col.obs[k] = n; }
    else if (v) col.obs[k] = v; else delete col.obs[k];
    this.view.marcarCelda(c, k, !!v);
    if (k !== 'final' && k !== 'ab') this.view.renderCandidatos(this.s, c);
    this.cambio();
  }

  refrescarCabecera() {
    this.view.renderEscalas(this.s);
    this.view.renderAlertas(alertasCabecera(this.s));
    this.cambio();
  }

  diagMf() { this.view.renderMfDiag(this.s, diagnosticoMicrofauna(this.s.mf, { fm: this.s.cab.fm })); }

  abrirTab(t) {
    this.tab = t;
    this.view.marcarTab(t);
    if (t === 'fil') this.view.renderFilamentos(this.s);
    else if (t === 'mf') { this.view.renderMicrofauna(this.s); this.diagMf(); }
    else if (t === 'macro') this.view.renderMacro(this.s);
    else this.view.renderObs(this.s);
    this.contadores();
  }

  contadores() {
    const s = this.s;
    this.view.contadores({
      fil: s.cols.filter((c) => nFilled(c.obs) > 0 || c.final).length,
      mf: Object.keys(s.mf.items).length,
      macro: nMacro(s.macro) + s.fotos.lm.length + s.fotos.esp.length,
      obs: s.fotos.micro.length + (s.cab.obs ? 1 : 0),
    });
  }

  cambio() {
    this.contadores();
    if (this.nuevo) {
      clearTimeout(this._t);
      this._t = setTimeout(() => this.guardarBorrador(), 400);
    }
  }

  /* ── Borrador local (solo análisis nuevos, con fotos limitadas) ── */
  guardarBorrador() {
    try {
      if (!hayDatos(this.s)) { localStorage.removeItem(this.draftKey); return; }
      localStorage.setItem(this.draftKey, JSON.stringify(this.s));
    } catch {
      try { localStorage.setItem(this.draftKey, JSON.stringify({ ...this.s, fotos: { micro: [], lm: [], esp: [] } })); } catch { /* sin espacio */ }
    }
  }

  leerBorrador() {
    try { const b = JSON.parse(localStorage.getItem(this.draftKey)); return b && b.cols ? b : null; } catch { return null; }
  }

  async anadirFotos(sec, files) {
    for (const f of files) {
      const data = await comprimirFoto(f);
      if (data) this.s.fotos[sec].push({ data });
    }
    this.view.renderFotos(this.s, sec);
    this.cambio();
  }

  verFicha(oid, c) {
    const o = OBYID[oid];
    const det = c != null && !Number.isNaN(c) ? puntuar(this.s.cols[c].obs).find((x) => x.id === oid)?.det : null;
    this.ctx.modal.open({ titulo: o.n, subtitulo: det ? 'Comparación con lo observado en el filamento ' + (c + 1) : o.a || 'Ficha del filamentoso', ancho: 980, body: fichaHtml(o, det) });
  }

  /* ── Acciones ── */
  validar() {
    if (!this.s.cab.fecha) return 'Introduce la fecha del análisis.';
    const r = registroDesdeEstado(this.s);
    if (r.indice == null && !r.macro && !r.microfauna) return 'Selecciona el índice de filamentosas (0–5), la abundancia de algún filamento, la microfauna o la macroscopía.';
    return null;
  }

  async guardar() {
    const err = this.validar();
    if (err) return this.ctx.toast.warn(err);
    const datos = registroDesdeEstado(this.s);
    const id = await this.run(() => this.model.guardar(this.s.id, datos, this.s.fotos, this.session.firma()), this.s.id ? 'Análisis actualizado.' : 'Análisis guardado.');
    if (!id) return;
    localStorage.removeItem(this.draftKey);
    this.nuevo = false;
    this.s.id = id;
    history.replaceState(null, '', `#/biologia/analisis/${id}`);
  }

  informe() {
    const r = { ...registroDesdeEstado(this.s), analista: { nombre: this.s.cab.analista } };
    imprimirInformeBio(r, this.s.fotos, { instalacion: this.session.config?.nombre, appName: this.ctx.appName });
  }

  destroy() {
    clearTimeout(this._t);
    if (this.nuevo && this.s) this.guardarBorrador();
    super.destroy();
  }
}

/* ═══════════════ Guía de identificación ═══════════════ */
export class BioGuiaController extends Controller {
  async mount(container, { seccion }) {
    this.sec = SECCIONES_GUIA.some(([k]) => k === seccion) ? seccion : 'fichas';
    this.camino = ['n1'];
    this.view = new BioGuiaView(container).bind({
      seccion: (s) => { history.replaceState(null, '', `#/biologia/guia/${s}`); this.mostrar(s); },
      ficha: (id) => this.ctx.modal.open({ titulo: OBYID[id].n, subtitulo: OBYID[id].a || 'Ficha del filamentoso', ancho: 980, body: fichaHtml(OBYID[id]) }),
      clave: (go) => { this.camino.push(go); this.view.renderClave(this.camino); },
      claveNav: (a) => { if (a === 'atras') this.camino.pop(); else this.camino = ['n1']; this.view.renderClave(this.camino); },
      filtrar: (f) => this.filtrar(f),
      calc: (v) => { const L = longitudFilamentos(v); this.view.renderCalc(L, diagnosticoLongitud(L)); },
    });
    this.view.render(this.sec);
    this.mostrar(this.sec);
  }

  mostrar(s) {
    this.sec = s;
    this.view.marcar(s);
    const v = this.view;
    ({ fichas: () => v.renderFichas(), clave: () => v.renderClave(this.camino), tinciones: () => v.renderTinciones(), morfologia: () => v.renderMorfologia(), protozoos: () => v.renderProtozoos(), diagnostico: () => { v.renderDiagnostico(); const L = longitudFilamentos(v.calcValores()); v.renderCalc(L, diagnosticoLongitud(L)); } })[s]();
  }

  filtrar({ q = '', g = '', c = '', p = '' }) {
    const t = q.toLowerCase();
    this.view.renderListaFichas(ORG.filter((o) => {
      if (t && !`${o.n} ${o.a || ''} ${o.nota}`.toLowerCase().includes(t)) return false;
      if (g && !spec(o.g).t.includes(g)) return false;
      if (c && !o.c.includes(c)) return false;
      if (p && !o.p.includes(p)) return false;
      return true;
    }));
  }
}

export { CLAVE, IDX_DESC };
