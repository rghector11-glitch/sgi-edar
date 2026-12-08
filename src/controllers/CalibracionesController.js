import { Controller } from '../core/Controller.js';
import { CalibracionesView, tagRes, puntosTxt, fmtV } from '../views/CalibracionesView.js';
import { CalibracionModel } from '../models/CalibracionModel.js';
import { NoConformidadModel } from '../models/NoConformidadModel.js';
import { MAGNITUDES, TIPOS_REGISTRO, RESULTADOS, magnitud, evaluar } from '../models/calibraciones/criterios.js';
import { libroCalibraciones } from '../models/calibraciones/exportar.js';
import { imprimirHtml } from '../ui/informeReactor.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, isoDate, fechaCorta, num } from '../utils/format.js';

const LS = 'sgi-cal-ambito', LS_TAB = 'sgi-cal-tab';
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* privado */ } return null; };

/** Calibraciones y verificaciones de equipos de medición (ISO 9001 · 7.1.5). */
export class CalibracionesController extends Controller {
  async mount(container) {
    this.ambitos = CalibracionModel.ambitos(this.session.config);
    this.ambito = this.ambitos.some((a) => a.id === ls(LS)) ? ls(LS) : '';
    this.tab = ls(LS_TAB) || 'resumen';
    this.filtros = { q: '', bajas: false, instr: '', tipo: '', res: '' };
    const hoy = new Date();
    this.mes = { anio: hoy.getFullYear(), mes: hoy.getMonth() };

    this.model = this.use(new CalibracionModel(this.ctx.db));
    this.view = new CalibracionesView(container).bind({
      ambito: (a) => { this.ambito = a; ls(LS, a); this.filtros.instr = ''; this.pintar(); },
      tab: (t) => { this.tab = t; ls(LS_TAB, t); this.pintar(); },
      irTab: (id, t) => { this.tab = t; ls(LS_TAB, t); this.view.$$('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === t)); this.pintar(); },
      filtro: (k, v) => { this.filtros[k] = v; this.pintar(k === 'q'); },
      mes: (id, v) => this.cambiarMes(+v),
      ficha: (id) => this.ficha(id),
      nuevoRegistro: (id) => this.registrar(id),
      nuevoInstrumento: () => this.editarInstrumento(null),
      editarInstrumento: (id) => this.editarInstrumento(id),
      borrarRegistro: (id) => this.borrarRegistro(id),
      editarUmbrales: () => this.editarUmbrales(),
      excel: () => this.excel(),
      importar: () => this.importar(),
    });
    this.view.render({ ambitos: this.ambitos, ambito: this.ambito, tab: this.tab, puedeRegistrar: this.can('calibraciones.registrar'), puedeGestionar: this.can('calibraciones.gestionar') });
    this.model.on('change', () => { this.pintar(); this.refrescarFicha?.(); });
    this.model.on('error', (err) => this.ctx.toast.error('No se pudieron cargar las calibraciones: ' + (err?.message || err)));
    this.model.watchTodo();
  }

  // ── Pintado ────────────────────────────────────────────────────
  pintar(soloTabla = false) {
    if (!this.model.listo.i || !this.model.listo.r) return;
    const reg = this.can('calibraciones.registrar'), ges = this.can('calibraciones.gestionar');
    const m = this.model;
    if (this.tab === 'resumen') {
      const pend = m.lista(this.ambito).filter((i) => i.est.dias === null || i.est.dias <= 30)
        .sort((a, b) => a.est.venc.orden - b.est.venc.orden || (a.est.dias ?? 0) - (b.est.dias ?? 0));
      const ult = m.registros.filter((r) => !this.ambito || r.ambito === this.ambito).slice(0, 8);
      this.view.renderResumen({ res: m.resumen(this.ambito), pendientes: pend, ultimos: ult, puedeRegistrar: reg });
    } else if (this.tab === 'instrumentos') {
      const q = this.filtros.q;
      const items = m.lista(this.ambito, { incluirBaja: this.filtros.bajas })
        .filter((i) => !q || `${i.tag} ${i.descripcion} ${i.ubicacion} ${i.modelo} ${magnitud(i.magnitud).t}`.toLowerCase().includes(q));
      if (soloTabla) {
        // Mantener el foco en el buscador mientras se escribe
        const input = this.view.$('[data-q]'); const pos = input?.selectionStart;
        this.view.renderInstrumentos({ items, filtros: this.filtros, puedeRegistrar: reg, puedeGestionar: ges });
        const n = this.view.$('[data-q]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
      } else this.view.renderInstrumentos({ items, filtros: this.filtros, puedeRegistrar: reg, puedeGestionar: ges });
    } else if (this.tab === 'registros') {
      const f = this.filtros;
      const items = m.registros.filter((r) => (!this.ambito || r.ambito === this.ambito) && (!f.instr || r.instrumentoId === f.instr) && (!f.tipo || r.tipo === f.tipo) && (!f.res || r.resultado === f.res));
      this.view.renderRegistros({ items, filtros: f, instrumentos: m.lista(this.ambito, { incluirBaja: true }), puedeGestionar: ges });
    } else if (this.tab === 'calendario') {
      this.view.renderCalendario({ ...this.mes, eventos: this.eventosMes() });
    } else if (this.tab === 'criterios') {
      this.view.renderCriterios({ umbrales: m.umbrales, items: m.lista(this.ambito).map((i) => ({ ...i, umb: m.umbralesDe(i) })), puedeGestionar: ges });
    }
  }

  cambiarMes(d) {
    if (d === 0) { const h = new Date(); this.mes = { anio: h.getFullYear(), mes: h.getMonth() }; } else {
      const x = new Date(this.mes.anio, this.mes.mes + d, 1); this.mes = { anio: x.getFullYear(), mes: x.getMonth() };
    }
    this.pintar();
  }

  eventosMes() {
    const pre = `${this.mes.anio}-${String(this.mes.mes + 1).padStart(2, '0')}`;
    const ev = {};
    const add = (f, x) => (ev[f] ||= []).push(x);
    this.model.registros.filter((r) => r.fecha?.startsWith(pre) && (!this.ambito || r.ambito === this.ambito))
      .forEach((r) => add(r.fecha, { id: r.instrumentoId, tag: r.tag, cls: r.tipo === 'verificacion' ? 'ver' : 'cal', titulo: `${r.tag} · ${TIPOS_REGISTRO[r.tipo]?.texto} · ${r.resultado ? RESULTADOS[r.resultado].texto : ''}` }));
    this.model.lista(this.ambito).forEach((i) => {
      const p = i.est.proxima;
      if (p?.startsWith(pre)) add(p, { id: i.id, tag: i.tag, cls: i.est.dias < 0 ? 'venc' : 'prog', titulo: `${i.tag} · revisión ${i.est.dias < 0 ? 'vencida' : 'programada'}` });
    });
    return ev;
  }

  // ── Instrumentos ───────────────────────────────────────────────
  async editarInstrumento(id) {
    if (!this.can('calibraciones.gestionar')) return;
    const inst = id ? this.model.instrumento(id) : null;
    const amb = this.ambito || inst?.ambito || this.ambitos[0].id;
    const d = await this.ctx.modal.form({
      titulo: inst ? `Editar ${inst.tag}` : 'Nuevo instrumento', ancho: 640, textoEnviar: inst ? 'Guardar' : 'Dar de alta',
      valores: inst ? { ...inst } : { ambito: amb, frecuencia: 30, magnitud: 'ph' },
      campos: [
        { name: 'tag', label: 'TAG / código', required: true, placeholder: 'pH-101' },
        { name: 'magnitud', label: 'Magnitud', type: 'select', options: MAGNITUDES.map((x) => ({ value: x.k, label: x.t })) },
        { name: 'descripcion', label: 'Descripción', full: true, placeholder: 'Sonda pH reactor biológico 1' },
        { name: 'ambito', label: 'Ámbito', type: 'select', options: this.ambitos.map((a) => ({ value: a.id, label: a.nombre })) },
        { name: 'ubicacion', label: 'Ubicación', placeholder: 'Reactor B1' },
        { name: 'unidad', label: 'Unidad', placeholder: 'Vacío = la de la magnitud', help: 'Ej.: ud. pH, mg/L, µS/cm' },
        { name: 'rango', label: 'Rango operativo', placeholder: '0–14 pH' },
        { name: 'modelo', label: 'Fabricante / modelo', placeholder: 'Hach PHC101' },
        { name: 'nSerie', label: 'Nº de serie' },
        { name: 'frecuencia', label: 'Frecuencia de revisión', type: 'number', required: true, min: 1, step: 1, unit: 'días' },
        { name: 'desvMax', label: 'Desviación máx. aceptable', type: 'number', min: 0, step: 0.1, unit: '%', help: 'Vacío = criterio global' },
        { name: 'notas', label: 'Notas', type: 'textarea', full: true, rows: 2 },
      ],
      validar: (x) => {
        if (!(x.frecuencia > 0)) return 'La frecuencia debe ser mayor que 0.';
        const dup = this.model.instrumentos.find((i) => i.id !== id && i.ambito === x.ambito && i.tag.toLowerCase() === x.tag.toLowerCase());
        return dup ? `Ya existe el TAG «${x.tag}» en este ámbito.` : null;
      },
    });
    if (!d) return;
    const datos = { ...d, unidad: d.unidad || magnitud(d.magnitud).u, frecuencia: Math.round(d.frecuencia), desvMax: d.desvMax ?? null };
    await this.run(() => this.model.guardarInstrumento(datos, id, this.session.firma()), inst ? 'Instrumento actualizado.' : 'Instrumento dado de alta.');
  }

  // ── Registro de calibración / verificación ─────────────────────
  registrar(idPre) {
    if (!this.can('calibraciones.registrar')) return;
    const activos = this.model.lista(this.ambito).sort((a, b) => a.tag.localeCompare(b.tag));
    if (!activos.length) return this.ctx.toast.warn('No hay instrumentos dados de alta en este ámbito.');
    const pre = idPre ? this.model.instrumento(idPre) : null;
    const optI = activos.map((i) => `<option value="${e(i.id)}" ${i.id === pre?.id ? 'selected' : ''}>${e(i.tag)} — ${e(i.descripcion || magnitud(i.magnitud).t)}</option>`).join('');
    const fila = () => `<tr><td><input class="input" data-p="patron" inputmode="decimal" placeholder="7,00"></td><td><input class="input" data-p="lectura" inputmode="decimal" placeholder="7,02"></td><td class="calc" data-calc>—</td><td><button type="button" class="icon-btn sm" data-quitar title="Quitar punto">${icon('x', 14)}</button></td></tr>`;
    const m = this.ctx.modal.open({
      titulo: 'Nuevo registro', subtitulo: 'Calibración o verificación de un instrumento', ancho: 640,
      body: `<form class="form-grid" novalidate>
        <label class="field full"><span>Instrumento <i class="req">*</i></span><select name="instr">${pre ? '' : '<option value="">— Selecciona —</option>'}${optI}</select></label>
        <label class="field"><span>Tipo</span><select name="tipo">${Object.entries(TIPOS_REGISTRO).map(([k, v]) => `<option value="${k}">${v.texto}</option>`).join('')}</select></label>
        <label class="field"><span>Fecha <i class="req">*</i></span><input type="date" name="fecha" value="${isoDate()}" max="${isoDate()}"></label>
        <label class="field"><span>Técnico</span><input name="tecnico" value="${e(this.session.nombre || '')}"></label>
        <label class="field"><span>Patrón / referencia</span><input name="referencia" placeholder="Tampón pH 7,00 Merck"></label>
        <div class="field full"><span>Puntos de control <small class="muted" data-unidad></small></span>
          <table class="pt-tabla"><thead><tr><th>Valor patrón</th><th>Lectura equipo</th><th>Desviación</th><th></th></tr></thead><tbody data-puntos>${fila()}</tbody></table>
          <button type="button" class="btn btn-ghost btn-sm" data-add style="margin-top:6px;align-self:flex-start">${icon('plus', 14)} Añadir punto</button></div>
        <div class="full reg-res" data-res><span class="muted">Introduce patrón y lectura para evaluar el resultado.</span></div>
        <label class="field" data-ajuste><span>Ajuste realizado</span><input name="ajuste" placeholder="Offset −0,05 pH aplicado"></label>
        <label class="field"><span>Lote / caducidad del patrón</span><input name="lote" placeholder="L2301 · 03/2027"></label>
        <label class="field full"><span>Observaciones</span><textarea name="notas" rows="2"></textarea></label>
        <div class="form-err full" hidden></div></form>`,
      acciones: `<button class="btn btn-ghost" type="button" data-cancel>Cancelar</button><button class="btn btn-primary" type="button" data-ok>${icon('check', 16)} Guardar registro</button>`,
    });
    const f = m.el.querySelector('form'), tb = f.querySelector('[data-puntos]');
    const leerN = (v) => { const s = String(v).trim().replace(',', '.'); return s === '' || Number.isNaN(+s) ? null : +s; };
    const puntos = () => [...tb.querySelectorAll('tr')].map((tr) => ({ tr, patron: leerN(tr.querySelector('[data-p=patron]').value), lectura: leerN(tr.querySelector('[data-p=lectura]').value) }));
    const inst = () => this.model.instrumento(f.instr.value);
    const actualizar = () => {
      const i = inst();
      f.querySelector('[data-unidad]').textContent = i?.unidad ? `(${i.unidad})` : '';
      f.querySelector('[data-ajuste]').style.display = f.tipo.value === 'calibracion' ? '' : 'none';
      const umb = this.model.umbralesDe(i);
      const ps = puntos();
      ps.forEach((p) => {
        const ev = evaluar([p], umb).puntos[0];
        const c = p.tr.querySelector('[data-calc]');
        c.className = 'calc' + (ev?.res ? ' c-' + ev.res : '');
        c.textContent = ev ? `${ev.desv > 0 ? '+' : ''}${fmtV(ev.desv)} (${ev.desvPct == null ? '—' : (ev.desvPct > 0 ? '+' : '') + num(ev.desvPct, 2) + ' %'})` : '—';
      });
      const ev = evaluar(ps, umb);
      f.querySelector('[data-res]').innerHTML = ev.resultado
        ? `${tagRes(ev.resultado)} <span>Peor desviación <b>${(ev.desvMaxPct > 0 ? '+' : '') + num(ev.desvMaxPct, 2)} %</b> · criterio apto ≤ ${num(umb.ok, 2)} %, no apto &gt; ${num(umb.warn, 2)} % ${umb.propio ? '(propio)' : '(global)'}</span>`
        : '<span class="muted">Introduce patrón y lectura para evaluar el resultado.</span>';
    };
    f.addEventListener('input', actualizar);
    f.addEventListener('change', actualizar);
    f.querySelector('[data-add]').addEventListener('click', () => { tb.insertAdjacentHTML('beforeend', fila()); tb.lastElementChild.querySelector('input').focus(); });
    tb.addEventListener('click', (ev) => { const b = ev.target.closest('[data-quitar]'); if (b && tb.children.length > 1) { b.closest('tr').remove(); actualizar(); } });
    m.el.querySelector('[data-cancel]').addEventListener('click', () => m.close());
    actualizar();
    m.el.querySelector('[data-ok]').addEventListener('click', async () => {
      const err = f.querySelector('.form-err');
      const i = inst();
      const ps = puntos().filter((p) => p.patron != null || p.lectura != null);
      const msg = !i ? 'Selecciona el instrumento.' : !f.fecha.value ? 'Indica la fecha.'
        : !ps.length ? 'Introduce al menos un punto (valor patrón y lectura).' : ps.some((p) => p.patron == null || p.lectura == null) ? 'Cada punto necesita valor patrón y lectura.' : null;
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      const datos = { tipo: f.tipo.value, fecha: f.fecha.value, tecnico: f.tecnico.value.trim(), puntos: ps.map(({ patron, lectura }) => ({ patron, lectura })), ajuste: f.ajuste.value.trim(), referencia: f.referencia.value.trim(), lote: f.lote.value.trim(), notas: f.notas.value.trim() };
      m.close();
      const ok = await this.run(() => this.model.registrar(i, datos, this.session.firma()), `${TIPOS_REGISTRO[datos.tipo].texto} de ${i.tag} registrada.`);
      if (ok === undefined) return;
      const ev = evaluar(datos.puntos, this.model.umbralesDe(i));
      if (ev.resultado === 'bad') this.proponerNC(i, datos, ev);
    });
  }

  async proponerNC(inst, datos, ev) {
    if (!(await this.ctx.modal.confirm(`${inst.tag} ha dado NO APTO (desviación ${num(ev.desvMaxPct, 2)} %). ¿Quieres abrir una no conformidad?`, { titulo: 'Resultado no apto', ok: 'Abrir no conformidad' }))) return;
    const nc = new NoConformidadModel(this.ctx.db);
    await this.run(async () => {
      nc.items = await this.ctx.db.query('no_conformidades', { orderBy: ['abiertaEn', 'desc'], limit: 300 });
      const linea = this.ambitos.find((a) => a.id === inst.ambito && a.id !== 'laboratorio');
      await nc.abrir({
        titulo: `${TIPOS_REGISTRO[datos.tipo].texto} no apta: ${inst.tag}`, origen: 'equipo', gravedad: 'menor', planta: linea?.id || this.ambitos[1]?.id || '',
        descripcion: `${inst.tag} (${inst.descripcion || magnitud(inst.magnitud).t}) · ${fechaCorta(datos.fecha)}.\nPuntos: ${puntosTxt({ puntos: ev.puntos })} ${inst.unidad || ''}.\nDesviación máxima ${num(ev.desvMaxPct, 2)} % (criterio no apto > ${num(this.model.umbralesDe(inst).warn, 2)} %).${datos.ajuste ? '\nAjuste: ' + datos.ajuste : ''}${datos.notas ? '\nObservaciones: ' + datos.notas : ''}`,
      }, this.session.firma());
    }, 'No conformidad abierta.');
  }

  async borrarRegistro(id) {
    const r = this.model.registros.find((x) => x.id === id);
    if (!r || !this.can('calibraciones.gestionar')) return;
    if (await this.ctx.modal.confirm(`¿Eliminar el registro de ${r.tag} del ${fechaCorta(r.fecha)}?`, { peligro: true, ok: 'Eliminar' })) {
      await this.run(() => this.model.borrarRegistro(id), 'Registro eliminado.');
    }
  }

  // ── Ficha del instrumento ──────────────────────────────────────
  ficha(id) {
    const base = this.model.instrumento(id);
    if (!base) return;
    const datos = () => { const inst = { ...this.model.instrumento(id), est: this.model.estado(this.model.instrumento(id)) }; return { inst, regs: this.model.porInstrumento(id), umb: this.model.umbralesDe(inst) }; };
    const pintarFicha = (m) => {
      const d = datos();
      if (!d.inst.id) { m.close(); return; }
      m.el.querySelector('.modal-b').innerHTML = this.view.fichaHtml({ ...d, puedeRegistrar: this.can('calibraciones.registrar'), puedeGestionar: this.can('calibraciones.gestionar') });
      this.chartFicha?.destroy();
      this.chartFicha = this.view.graficaFicha(m.el.querySelector('[data-ficha-chart]'), d.regs, d.umb);
    };
    const m = this.ctx.modal.open({ titulo: base.tag, subtitulo: base.descripcion || magnitud(base.magnitud).t, ancho: 920, body: '' });
    pintarFicha(m);
    this.refrescarFicha = () => pintarFicha(m);
    const prev = m.onClose;
    m.onClose = () => { prev?.(); this.refrescarFicha = null; this.chartFicha?.destroy(); this.chartFicha = null; };
    m.el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-fa],[data-act="borrarRegistro"]');
      if (!b) return;
      ev.stopPropagation();
      if (b.dataset.act === 'borrarRegistro') return this.borrarRegistro(b.dataset.id);
      const a = b.dataset.fa, inst = this.model.instrumento(id);
      if (a === 'registrar') { m.close(); this.registrar(id); }
      if (a === 'editar') { m.close(); this.editarInstrumento(id); }
      if (a === 'imprimir') this.imprimirFicha(id, m.el.querySelector('[data-ficha-chart]'));
      if (a === 'baja') await this.run(() => this.model.darDeBaja(id, inst.activo === false, this.session.firma()), inst.activo === false ? 'Instrumento reactivado.' : 'Instrumento dado de baja.');
      if (a === 'borrar') {
        const n = this.model.porInstrumento(id).length;
        if (await this.ctx.modal.confirm(`¿Eliminar ${inst.tag}${n ? ` y sus ${n} registros` : ''}? Para conservar el historial es mejor «Dar de baja».`, { peligro: true, ok: 'Eliminar' })) {
          await this.run(() => this.model.borrarInstrumento(id), 'Instrumento eliminado.');
        }
      }
    });
  }

  imprimirFicha(id, canvas) {
    const inst = { ...this.model.instrumento(id) };
    inst.est = this.model.estado(inst);
    const regs = this.model.porInstrumento(id), umb = this.model.umbralesDe(inst);
    let img = null;
    try { img = canvas?.toDataURL('image/png'); } catch { /* sin gráfica */ }
    const amb = this.ambitos.find((a) => a.id === inst.ambito)?.nombre || inst.ambito;
    const kv = (t, v) => `<tr><th>${t}</th><td>${v}</td></tr>`;
    const html = `<style>
      #print-area{font:10pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}@page{size:A4;margin:14mm 12mm}
      #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0e9f8e;padding-bottom:10px;margin-bottom:12px}
      #print-area h1{font-size:17pt;margin:0}#print-area .sub{color:#46566b;font-size:9.5pt}
      #print-area h2{font-size:10pt;text-transform:uppercase;letter-spacing:.06em;color:#0a6c61;margin:14px 0 6px;border-bottom:1px solid #e4e9f0;padding-bottom:3px}
      #print-area table{width:100%;border-collapse:collapse}#print-area th,#print-area td{border:1px solid #d4dce6;padding:4px 7px;font-size:8.8pt;text-align:left;vertical-align:top}
      #print-area th{background:#f4f6f9;width:22%}#print-area .reg th{width:auto}
      #print-area .ok{color:#1e7a4c;font-weight:700}#print-area .warn{color:#9a5b00;font-weight:700}#print-area .bad{color:#b3261e;font-weight:700}
      #print-area img{width:100%;border:1px solid #d4dce6;border-radius:4px;margin-top:4px}
      #print-area .firmas{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}#print-area .firmas div{border-top:1px solid #152132;padding-top:4px;font-size:8.5pt;color:#46566b}
    </style>
    <header><div><h1>Ficha de instrumento · ${e(inst.tag)}</h1><div class="sub">${e(this.session.config?.nombre || 'EDAR')} · ${e(amb)}</div></div><div class="sub" style="text-align:right">Emitido: ${new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}<br>${e(this.session.nombre || '')}</div></header>
    <h2>Datos del equipo</h2><table>
      ${kv('Descripción', e(inst.descripcion || '—'))}${kv('Magnitud / unidad', `${e(magnitud(inst.magnitud).t)} · ${e(inst.unidad || '—')}`)}${kv('Rango', e(inst.rango || '—'))}
      ${kv('Ubicación', e(inst.ubicacion || '—'))}${kv('Fabricante / modelo', e(inst.modelo || '—'))}${kv('Nº de serie', e(inst.nSerie || '—'))}
      ${kv('Frecuencia de revisión', `${num(inst.frecuencia)} días`)}${kv('Criterio de aceptación', `Apto ≤ ${num(umb.ok, 2)} % · Atención ≤ ${num(umb.warn, 2)} % · No apto &gt; ${num(umb.warn, 2)} % (${umb.propio ? 'propio' : 'global'})`)}
      ${kv('Estado', `${e(inst.activo === false ? 'Dado de baja' : inst.est.venc.texto)} · próxima revisión ${inst.est.proxima ? fechaCorta(inst.est.proxima) : '—'}`)}
    </table>
    ${img ? `<h2>Evolución de la desviación</h2><img src="${img}" alt="">` : ''}
    <h2>Historial de calibraciones y verificaciones</h2>
    <table class="reg"><thead><tr><th>Fecha</th><th>Tipo</th><th>Patrón → lectura (${e(inst.unidad || '')})</th><th>Desv. máx.</th><th>Resultado</th><th>Ajuste / patrón</th><th>Técnico</th></tr></thead><tbody>
    ${regs.map((r) => `<tr><td>${fechaCorta(r.fecha)}</td><td>${TIPOS_REGISTRO[r.tipo]?.texto || ''}</td><td>${e(puntosTxt(r))}</td><td>${r.desvMaxPct == null ? '—' : num(r.desvMaxPct, 2) + ' %'}</td>
      <td class="${r.resultado || ''}">${r.resultado ? RESULTADOS[r.resultado].texto : '—'}</td><td>${e(r.ajuste || '')}${r.referencia ? `<br>${e(r.referencia)}` : ''}${r.lote ? ` · lote ${e(r.lote)}` : ''}</td><td>${e(r.tecnico || '')}</td></tr>`).join('') || '<tr><td colspan="7">Sin registros</td></tr>'}
    </tbody></table>
    <div class="firmas"><div>Realizado por</div><div>Revisado por</div></div>`;
    imprimirHtml(html, `Ficha ${inst.tag}`);
  }

  // ── Criterio global ────────────────────────────────────────────
  async editarUmbrales() {
    const u = this.model.umbrales;
    const d = await this.ctx.modal.form({
      titulo: 'Criterio global de aceptación', ancho: 460, valores: u,
      campos: [
        { name: 'ok', label: 'Apto hasta', type: 'number', required: true, min: 0, step: 0.1, unit: '%' },
        { name: 'warn', label: 'Atención hasta', type: 'number', required: true, min: 0, step: 0.1, unit: '%', help: 'Por encima de este valor: no apto' },
      ],
      validar: (x) => (!(x.ok > 0) ? 'El umbral «apto» debe ser mayor que 0.' : !(x.warn > x.ok) ? 'El umbral de atención debe ser mayor que el de apto.' : null),
    });
    if (d) await this.run(() => this.model.guardarUmbrales(d, this.session.firma()), 'Criterio actualizado.');
  }

  // ── Excel ──────────────────────────────────────────────────────
  async excel() {
    const amb = this.ambitos.find((a) => a.id === this.ambito);
    const nombreAmbito = (id) => this.ambitos.find((a) => a.id === id)?.nombre || id;
    await this.run(async () => {
      const buf = await libroCalibraciones({
        instalacion: this.session.config?.nombre, ambitoNombre: amb?.nombre || 'Todos los ámbitos', nombreAmbito, umbrales: this.model.umbrales, fecha: fechaCorta(isoDate()),
        instrumentos: this.model.lista(this.ambito, { incluirBaja: true }),
        registros: this.model.registros.filter((r) => !this.ambito || r.ambito === this.ambito),
      });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: `calibraciones-${amb?.id || 'todas'}-${isoDate()}.xlsx` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
  }

  // ── Importar del programa anterior ─────────────────────────────
  importar() {
    const m = this.ctx.modal.open({
      titulo: 'Importar del programa anterior', subtitulo: 'Instrumentos y registros de calibraciones.html', ancho: 600,
      body: `<div class="crit-nota" style="margin:0 0 14px"><b>Cómo sacar los datos:</b><br>
        1. Abre la consola de Firebase del <b>proyecto antiguo</b> → <b>Realtime Database</b>.<br>
        2. Pulsa sobre el nodo <b>calibraciones</b> → menú <b>⋮</b> → <b>Exportar JSON</b>.<br>
        3. Selecciona aquí el archivo descargado. Los TAG que ya existan en el mismo ámbito se saltan (puedes repetir la importación sin duplicar).</div>
        <div class="crit-nota" style="margin:0 0 14px"><b>¿Dice que no hay instrumentos pero en la app antigua sí los ves?</b> Entonces están guardados solo en el navegador:<br>
        1. Abre la app antigua en el ordenador donde ves las calibraciones al día y entra en Calibraciones.<br>
        2. Pulsa <b>F12</b> → pestaña <b>Console</b>. Si Chrome lo pide, escribe <code>allow pasting</code> y Enter.<br>
        3. Pulsa <b>Copiar código</b>, pégalo en la consola y pulsa Enter. Se descarga <b>calibraciones-antiguas.json</b>.<br>
        4. Selecciona aquí ese archivo.
        <div style="margin-top:8px"><button type="button" class="btn btn-sm" data-copiar>${icon('clipboard', 14)} Copiar código</button></div></div>
        <label class="btn btn-primary" style="cursor:pointer">${icon('upload', 16)} Elegir archivo .json<input type="file" accept=".json,application/json" hidden data-file></label>
        <div data-imp style="margin-top:14px"></div>`,
    });
    m.el.querySelector('[data-copiar]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(CODIGO_EXTRAER); this.ctx.toast.ok('Código copiado. Pégalo en la consola de la app antigua.'); }
      catch { this.ctx.modal.open({ titulo: 'Copia este código', ancho: 640, body: `<textarea class="input mono" rows="10" readonly style="width:100%">${e(CODIGO_EXTRAER)}</textarea>` }); }
    });
    m.el.querySelector('[data-file]').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      let bloques;
      try { bloques = this.model.analizarAntiguo(JSON.parse(await file.text())); } catch { bloques = null; }
      const zona = m.el.querySelector('[data-imp]');
      if (!bloques?.length) { zona.innerHTML = '<div class="form-err">El archivo no contiene instrumentos del programa anterior. Si en la app antigua sí los ves, usa el código de «Copiar código» para sacarlos del navegador.</div>'; return; }
      const sugerir = (k) => (k === 'lab' ? 'laboratorio' : this.ambitos.find((a) => a.id.toLowerCase() === k.toLowerCase() || a.nombre.toLowerCase() === k.toLowerCase())?.id || '');
      zona.innerHTML = `<table class="pt-tabla"><thead><tr><th>Bloque</th><th>Contenido</th><th>Importar en</th></tr></thead><tbody>
        ${bloques.map((b) => `<tr><td><b class="mono">${e(b.clave)}</b></td><td>${b.instrumentos.length} instrumentos · ${b.registros.length} registros</td>
          <td><select class="select" data-map="${e(b.clave)}"><option value="">No importar</option>${this.ambitos.map((a) => `<option value="${e(a.id)}" ${a.id === sugerir(b.clave) ? 'selected' : ''}>${e(a.nombre)}</option>`).join('')}</select></td></tr>`).join('')}
        </tbody></table><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" data-go>${icon('check', 16)} Importar</button></div>`;
      zona.querySelector('[data-go]').addEventListener('click', async () => {
        const mapa = Object.fromEntries([...zona.querySelectorAll('[data-map]')].map((s) => [s.dataset.map, s.value]));
        if (!Object.values(mapa).some(Boolean)) return this.ctx.toast.warn('Elige al menos un ámbito de destino.');
        m.close();
        const r = await this.run(() => this.model.importarAntiguo(bloques, mapa, this.session.firma()));
        if (r) this.ctx.toast.ok(`Importados ${r.instrumentos} instrumentos y ${r.registros} registros${r.saltados ? ` · ${r.saltados} ya existían` : ''}.`);
      });
    });
  }

  destroy() { this.chartFicha?.destroy(); super.destroy(); }
}

const CODIGO_EXTRAER = "(()=>{const o={calibraciones:{}};let t=null;try{t=JSON.parse(localStorage.getItem('ute-guimar-global-thresholds'))}catch(e){}['lab','edari','edaru'].forEach(p=>{const g=k=>{try{return JSON.parse(localStorage.getItem('ute-guimar-'+p+'-'+k))||[]}catch(e){return[]}};const i=g('instruments');if(i.length)o.calibraciones[p]={instruments:i,records:g('records'),thresholds:t};});const r=Object.entries(o.calibraciones).map(([k,v])=>k+': '+v.instruments.length+' instrumentos, '+v.records.length+' registros');if(!r.length){console.log('No hay calibraciones guardadas en este navegador');return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='calibraciones-antiguas.json';document.body.appendChild(a);a.click();a.remove();console.log('Descargado calibraciones-antiguas.json -> '+r.join(' | '));})()";
