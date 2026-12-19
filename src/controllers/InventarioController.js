import { Controller } from '../core/Controller.js';
import { InventarioView, fmtQ } from '../views/InventarioView.js';
import { InventarioModel, UNIDADES, CATEGORIAS, TIPOS_MOV, ESTADOS_PEDIDO } from '../models/InventarioModel.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, isoDate, fechaHora } from '../utils/format.js';
import { semanaISO, sumarSemanas, semanasDelAnio, semanasHasta, fmtSemana, domingoTxt } from '../models/inventario/prevision.js';
import { imprimirHtml } from '../ui/informeReactor.js';

const LS = 'sgi-inv-almacen', LS_TAB = 'sgi-inv-tab', LS_OBJ = 'sgi-inv-objetivo';
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* privado */ } return null; };
const leerN = (v) => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' || Number.isNaN(+s) ? null : +s; };

/** Inventario: stock por almacén, entradas/salidas, avisos de pedido y recepción. */
export class InventarioController extends Controller {
  async mount(container) {
    this.almacen = ls(LS) || '';
    this.tab = ls(LS_TAB) || 'stock';
    this.filtros = { q: '', estado: '', cat: '', tipo: '' };
    this.model = this.use(new InventarioModel(this.ctx.db));
    this.view = new InventarioView(container).bind({
      almacen: (id) => { this.almacen = id; ls(LS, id); this.pintar(); },
      tab: (t) => { this.tab = t; ls(LS_TAB, t); this.pintar(); },
      filtro: (k, v) => { this.filtros[k] = v; this.pintar(k === 'q'); },
      ficha: (id) => this.ficha(id),
      nuevo: () => this.editar(null),
      editar: (id) => this.editar(id),
      movimiento: () => this.movimiento(null, 'salida'),
      entrada: (id) => this.movimiento(id, 'entrada'),
      salida: (id) => this.movimiento(id, 'salida'),
      pedir: (id) => this.pedir(id),
      marcarPedido: (id) => this.run(() => this.model.marcarPedido(id, this.session.firma()), 'Pedido marcado como realizado.'),
      recibir: (id) => this.recibir(id),
      cancelarPedido: (id) => this.cancelarPedido(id),
      almacenes: () => this.gestionarAlmacenes(),
      excel: () => this.excel(),
      importar: () => this.importar(),
      // Previsión
      prevObjetivo: (anio, semana) => this.fijarObjetivo({ anio, semana: Math.min(semana, semanasDelAnio(anio)) }),
      prevAtajo: (k) => this.fijarObjetivo(k === 'fin' ? { anio: this.semanaActual.anio, semana: semanasDelAnio(this.semanaActual.anio) } : sumarSemanas(this.semanaActual, +k - 1)),
      prevSel: (id, on) => { on ? this.desmarcados.delete(id) : this.desmarcados.add(id); this.pintar(); },
      prevSelTodo: (on) => { this.desmarcados = on ? new Set() : new Set(this.ultimaPrev?.con.map((a) => a.id) || []); this.pintar(); },
      prevAjustar: (id) => this.ajustarPrevision(id),
      prevPedir: () => this.pedirPrevision(),
      prevExcel: () => this.excelPrevision(),
      prevImprimir: () => this.imprimirPrevision(),
    });
    this.desmarcados = new Set();
    this.objetivo = this.leerObjetivo();
    this.view.render({ tab: this.tab, puedeAlta: this.can('inventario.alta'), puedeGestionar: this.can('inventario.gestionar') });
    this.model.on('change', () => { this.pintar(); this.refrescarFicha?.(); });
    this.model.on('error', (err) => this.ctx.toast.error('No se pudo cargar el inventario: ' + (err?.message || err)));
    this.model.watchTodo();
  }

  get ges() { return this.can('inventario.gestionar'); }

  pintar(soloTabla = false) {
    const m = this.model;
    if (!m.listo.a || !m.listo.r) return;
    if (this.almacen && !m.almacen(this.almacen)) this.almacen = '';
    const alertas = Object.fromEntries(m.almacenes.map((a) => [a.id, m.alertasAlmacen(a.id)]));
    alertas[''] = 0;
    const res = m.resumen(this.almacen);
    this.view.renderCabecera({ almacenes: m.almacenes, almacen: this.almacen, res, alertas, cnt: { pedidos: res.pendientes + res.enCurso } });
    const nombreAlmacen = (id) => m.nombreAlmacen(id);
    if (this.tab === 'stock') {
      const f = this.filtros;
      const todos = m.lista(this.almacen);
      const items = todos.filter((a) => (!f.q || `${a.nombre} ${a.categoria} ${a.referencia} ${a.proveedor} ${a.ubicacion}`.toLowerCase().includes(f.q))
          && (!f.cat || a.categoria === f.cat) && (f.estado !== 'alerta' || a.est.k !== 'ok') && (f.estado !== 'caducidad' || (a.cad && a.cad.k !== 'ok')))
        .map((a) => ({ ...a, almNombre: nombreAlmacen(a.almacen) }));
      if (f.estado === 'alerta') items.sort((x, y) => x.est.orden - y.est.orden);
      const categorias = [...new Set(todos.map((a) => a.categoria).filter(Boolean))].sort();
      const input = soloTabla ? this.view.$('[data-q]') : null, pos = input?.selectionStart;
      this.view.renderStock({ items, filtros: f, categorias, verAlmacen: !this.almacen, puedeGestionar: this.ges });
      if (soloTabla) { const n = this.view.$('[data-q]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    } else if (this.tab === 'prevision') {
      const f = this.filtros;
      const r = m.previsiones(this.almacen, this.objetivo);
      const filtra = (l) => l.filter((a) => !f.cat || a.categoria === f.cat).map((a) => ({ ...a, almNombre: nombreAlmacen(a.almacen) }));
      const con = filtra(r.con).sort((x, y) => (y.pv.falta > 0) - (x.pv.falta > 0) || x.pv.cubreSemanas - y.pv.cubreSemanas);
      const sin = filtra(r.sin);
      this.ultimaPrev = { con, sin };
      const sel = new Set(con.filter((a) => a.pv.falta > 0 && !this.desmarcados.has(a.id)).map((a) => a.id));
      const categorias = [...new Set(m.lista(this.almacen).map((a) => a.categoria).filter(Boolean))].sort();
      this.view.renderPrevision({
        objetivo: this.objetivo, actual: this.semanaActual, semanas: semanasHasta(this.objetivo),
        con, sin, sel, filtros: f, categorias, verAlmacen: !this.almacen, puedeGestionar: this.ges,
      });
    } else if (this.tab === 'pedidos') {
      const l = m.pedidos.filter((p) => !this.almacen || p.almacen === this.almacen);
      this.view.renderPedidos({
        grupos: { pendiente: l.filter((p) => p.estado === 'pendiente'), pedido: l.filter((p) => p.estado === 'pedido'), cerrado: l.filter((p) => ['recibido', 'cancelado'].includes(p.estado)).slice(0, 25) },
        puedeGestionar: this.ges, nombreAlmacen,
      });
    } else {
      const items = m.movimientos.filter((x) => (!this.almacen || x.almacen === this.almacen) && (!this.filtros.tipo || x.tipo === this.filtros.tipo));
      this.view.renderMovimientos({ items, filtros: this.filtros, verAlmacen: !this.almacen, nombreAlmacen });
    }
  }

  // ── Previsión ──────────────────────────────────────────────────
  get semanaActual() { return semanaISO(new Date()); }

  leerObjetivo() {
    const act = this.semanaActual;
    try {
      const o = JSON.parse(ls(LS_OBJ) || 'null');
      if (o && (o.anio > act.anio || (o.anio === act.anio && o.semana >= act.semana))) return o;
    } catch { /* valor corrupto */ }
    return sumarSemanas(act, 12); // por defecto: unos 3 meses
  }

  fijarObjetivo(o) {
    const act = this.semanaActual;
    if (o.anio < act.anio || (o.anio === act.anio && o.semana < act.semana)) o = act;
    this.objetivo = o;
    ls(LS_OBJ, JSON.stringify(o));
    this.pintar();
  }

  async ajustarPrevision(id) {
    if (!this.ges) return;
    const a = this.model.articulo(id);
    if (!a) return;
    const real = this.model.consumoReal(id);
    const d = await this.ctx.modal.form({
      titulo: 'Consumo y cajas', subtitulo: a.nombre, ancho: 480, textoEnviar: 'Guardar',
      valores: { consumoSemanal: a.consumoSemanal ?? (real || null), porCaja: a.porCaja ?? null },
      campos: [
        { name: 'consumoSemanal', label: 'Consumo semanal', type: 'number', min: 0, step: 'any', unit: `${a.unidad || 'ud'}/sem`,
          help: real != null ? `Media real de salidas (últimas 8 semanas): ${fmtQ(real)} ${a.unidad || ''}/sem` : 'Lo que se gasta cada semana. Déjalo vacío para quitarlo de la previsión.' },
        { name: 'porCaja', label: 'Unidades por caja', type: 'number', min: 0, step: 'any', unit: a.unidad || 'ud', help: 'Para calcular cuántas cajas pedir. Vacío si se pide por unidades.' },
      ],
      validar: (x) => (x.consumoSemanal != null && x.consumoSemanal < 0 ? 'El consumo no puede ser negativo.' : x.porCaja != null && x.porCaja <= 0 ? 'Las unidades por caja deben ser mayores que 0.' : null),
    });
    if (d) await this.run(() => this.model.ajustarPrevision(id, { consumoSemanal: d.consumoSemanal || null, porCaja: d.porCaja || null }, this.session.firma()), 'Previsión actualizada.');
  }

  seleccionPrevision() { return (this.ultimaPrev?.con || []).filter((a) => a.pv.falta > 0 && !this.desmarcados.has(a.id)); }

  async pedirPrevision() {
    const l = this.seleccionPrevision();
    if (!l.length) return;
    const hasta = `${fmtSemana(this.objetivo, this.semanaActual)} (${domingoTxt(this.objetivo)})`;
    const lista = l.map((a) => `• ${a.nombre}: ${a.pv.cajas != null ? `${a.pv.cajas} cajas (${fmtQ(a.pv.unidadesPedido)} ${a.unidad})` : `${fmtQ(a.pv.unidadesPedido)} ${a.unidad}`}`).join('\n');
    if (!await this.ctx.modal.confirm(`Se crearán ${l.length} pedido(s) pendientes para cubrir hasta la ${hasta}:\n\n${lista}`, { titulo: 'Crear pedidos', ok: `Crear ${l.length}` })) return;
    const items = l.map((a) => ({ id: a.id, sugerido: a.pv.unidadesPedido, cajas: a.pv.cajas || null, porCaja: a.pv.cajas ? a.pv.porCaja : null, nota: `Previsión hasta la ${hasta}` }));
    const ok = await this.run(() => this.model.solicitarVarios(items, this.session.firma()), `${l.length} pedido(s) creados. Los tienes en la pestaña Pedidos.`);
    if (ok !== undefined) this.desmarcados = new Set();
  }

  filasPrevision() {
    return (this.ultimaPrev?.con || []).map((a) => ({
      a, p: a.pv,
      llega: a.pv.cubreSemanas === 0 ? 'No cubre esta semana' : `Hasta ${fmtSemana(a.pv.cubreHasta, this.semanaActual)} (${domingoTxt(a.pv.cubreHasta)})`,
    }));
  }

  async excelPrevision() {
    const filas = this.filasPrevision();
    await this.run(async () => {
      const mod = await import('exceljs');
      const ExcelJS = mod.default || mod;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Previsión', { views: [{ state: 'frozen', ySplit: 3 }] });
      ws.addRow([`Previsión de pedido hasta la semana ${this.objetivo.semana}/${this.objetivo.anio} (${domingoTxt(this.objetivo)}) · ${semanasHasta(this.objetivo)} semanas desde la semana ${this.semanaActual.semana}`]).font = { bold: true, size: 12 };
      ws.addRow([]);
      const cols = [['Artículo', 34], ['Almacén', 16], ['Proveedor', 18], ['Referencia', 14], ['Unidad', 8], ['Stock', 9], ['Consumo/sem', 12], ['El stock llega', 22], ['Necesario', 11], ['Ya pedido', 10], ['A pedir', 10], ['Uds/caja', 9], ['Cajas', 8], ['Uds en cajas', 12]];
      ws.columns = cols.map(([, w]) => ({ width: w }));
      const cab = ws.addRow(cols.map(([t]) => t));
      cab.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E9F8E' } }; });
      filas.forEach(({ a, p, llega }) => {
        const r = ws.addRow([a.nombre, this.model.nombreAlmacen(a.almacen), a.proveedor || '', a.referencia || '', a.unidad || '', p.stock, p.consumo, llega, p.necesario, p.enCamino, p.falta, p.porCaja || '', p.falta > 0 ? (p.cajas ?? '') : '', p.falta > 0 ? p.unidadesPedido : 0]);
        if (!p.cubre) r.getCell(8).font = { bold: true, color: { argb: 'FFB3261E' } };
        if (p.falta > 0) { r.getCell(11).font = { bold: true }; r.getCell(13).font = { bold: true }; }
      });
      ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: cols.length } };
      const buf = await wb.xlsx.writeBuffer();
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: `prevision-inventario-sem${this.objetivo.semana}-${this.objetivo.anio}.xlsx` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    });
  }

  imprimirPrevision() {
    const filas = this.filasPrevision();
    const sel = new Set(this.seleccionPrevision().map((a) => a.id));
    const ahora = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
    const tr = ({ a, p, llega }) => `<tr${sel.has(a.id) ? ' class="sel"' : ''}><td><b>${e(a.nombre)}</b><br><small>${e([this.model.nombreAlmacen(a.almacen), a.proveedor, a.referencia].filter(Boolean).join(' · '))}</small></td>
      <td>${fmtQ(p.stock)} ${e(a.unidad || '')}</td><td>${fmtQ(p.consumo)}</td><td class="${p.cubre ? '' : 'bad'}">${e(llega)}</td><td>${fmtQ(p.necesario)}</td><td>${p.enCamino ? fmtQ(p.enCamino) : '—'}</td>
      <td><b>${fmtQ(p.falta)}</b></td><td><b>${p.falta > 0 && p.cajas != null ? `${fmtQ(p.cajas)} cajas` : p.falta > 0 ? `${fmtQ(p.unidadesPedido)} ${e(a.unidad || '')}` : '—'}</b>${p.falta > 0 && p.cajas != null ? `<br><small>de ${fmtQ(p.porCaja)} · ${fmtQ(p.unidadesPedido)} ${e(a.unidad || '')}</small>` : ''}</td></tr>`;
    imprimirHtml(`<style>
      #print-area{font:9.5pt/1.4 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}@page{size:A4 landscape;margin:12mm}
      #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0e9f8e;padding-bottom:8px;margin-bottom:10px}
      #print-area h1{font-size:16pt;margin:0}#print-area .sub{color:#46566b;font-size:9pt}
      #print-area table{width:100%;border-collapse:collapse}#print-area th,#print-area td{border:1px solid #d4dce6;padding:4px 6px;text-align:right;vertical-align:top}
      #print-area th{background:#f4f6f9}#print-area td:first-child,#print-area th:first-child{text-align:left}#print-area small{color:#7b889a}
      #print-area td.bad{color:#d6363d;font-weight:700}#print-area tr.sel td{background:#ecfaf7}
      #print-area footer{margin-top:14px;display:flex;justify-content:space-between;font-size:8pt;color:#7b889a}
    </style>
    <header><div><h1>Previsión de pedido</h1><div class="sub">Hasta la semana ${this.objetivo.semana}/${this.objetivo.anio} (${domingoTxt(this.objetivo)}) · ${semanasHasta(this.objetivo)} semanas contando la semana ${this.semanaActual.semana} entera${this.almacen ? ' · ' + e(this.model.nombreAlmacen(this.almacen)) : ''}</div></div>
      <div class="sub" style="text-align:right">${e(this.session.config?.nombre || '')}<br>${ahora}</div></header>
    <table><thead><tr><th>Artículo</th><th>Stock</th><th>Consumo/sem</th><th>El stock llega</th><th>Necesario</th><th>Ya pedido</th><th>A pedir</th><th>Pedido</th></tr></thead><tbody>${filas.map(tr).join('')}</tbody></table>
    <footer><span>A pedir = consumo semanal × semanas − stock − ya pedido. Cajas redondeadas hacia arriba. Resaltados: seleccionados para pedir.</span><span>${e(this.session.nombre || '')}</span></footer>`, 'Previsión de pedido');
  }

  // ── Alta / edición ─────────────────────────────────────────────
  async editar(id) {
    const m = this.model;
    if (!m.almacenes.length) {
      if (!this.ges) return this.ctx.toast.warn('Aún no hay almacenes. Pide a un supervisor que los cree.');
      if (await this.ctx.modal.confirm('Aún no hay almacenes. ¿Crear el primero ahora?', { ok: 'Crear almacén' })) await this.nuevoAlmacen();
      if (!m.almacenes.length) return;
    }
    const a = id ? m.articulo(id) : null;
    if (id && !this.ges) return;
    if (!id && !this.can('inventario.alta')) return;
    const cats = [...new Set([...CATEGORIAS, ...m.articulos.map((x) => x.categoria).filter(Boolean)])];
    const provs = [...new Set(m.articulos.map((x) => x.proveedor).filter(Boolean))];
    const d = await this.ctx.modal.form({
      titulo: a ? `Editar ${a.nombre}` : 'Nuevo artículo', ancho: 640, textoEnviar: a ? 'Guardar' : 'Dar de alta',
      valores: a ? { ...a, caducidad: a.caducidad || '' } : { almacen: this.almacen || m.almacenes[0].id, unidad: 'ud', cantidad: 0, minimo: 5 },
      campos: [
        { name: 'nombre', label: 'Nombre', required: true, full: true, placeholder: 'Hipoclorito sódico 15 %' },
        { name: 'categoria', label: 'Categoría', list: cats, placeholder: 'Reactivos, EPI, Repuestos…' },
        { name: 'almacen', label: 'Almacén', type: 'select', options: m.almacenes.map((x) => ({ value: x.id, label: x.nombre })) },
        { name: 'cantidad', label: a ? 'Cantidad (corrige el stock)' : 'Cantidad inicial', type: 'number', min: 0, step: 'any' },
        { name: 'unidad', label: 'Unidad', type: 'select', options: UNIDADES.map((u) => ({ value: u, label: u })) },
        { name: 'minimo', label: 'Mínimo de alerta', type: 'number', min: 0, step: 'any', help: 'Avisa cuando el stock llega a este valor' },
        { name: 'ubicacion', label: 'Ubicación', placeholder: 'Estantería 2, balda B' },
        { name: 'proveedor', label: 'Proveedor', list: provs, placeholder: 'Brenntag, Panreac…' },
        { name: 'referencia', label: 'Referencia / código', placeholder: 'REF-00123' },
        { name: 'caducidad', label: 'Caducidad', type: 'date', help: 'Opcional (reactivos)' },
        { name: 'lote', label: 'Lote', placeholder: 'Opcional' },
        { type: 'section', label: 'Previsión de pedidos (opcional)' },
        { name: 'consumoSemanal', label: 'Consumo semanal', type: 'number', min: 0, step: 'any', help: 'Unidades que se gastan cada semana' },
        { name: 'porCaja', label: 'Unidades por caja', type: 'number', min: 0, step: 'any', help: 'Para calcular cuántas cajas pedir' },
        { name: 'notas', label: 'Notas', type: 'textarea', full: true, rows: 2 },
      ],
      validar: (x) => {
        if (x.cantidad != null && x.cantidad < 0) return 'La cantidad no puede ser negativa.';
        const dup = m.articulos.find((y) => y.id !== id && y.activo !== false && y.almacen === x.almacen && y.nombre.toLowerCase() === x.nombre.toLowerCase());
        return dup ? `Ya existe «${x.nombre}» en ese almacén.` : null;
      },
    });
    if (!d) return;
    const datos = { ...d, cantidad: d.cantidad ?? 0, minimo: d.minimo ?? 0, caducidad: d.caducidad || null, consumoSemanal: d.consumoSemanal || null, porCaja: d.porCaja || null };
    if (a) await this.run(() => m.editarArticulo(id, datos, this.session.firma()), 'Artículo actualizado.');
    else await this.run(() => m.crearArticulo(datos, this.session.firma()), 'Artículo dado de alta.');
  }

  // ── Entradas / salidas / recuento ──────────────────────────────
  movimiento(idPre, tipoPre) {
    const m = this.model;
    const arts = m.lista(this.almacen);
    if (!arts.length) return this.ctx.toast.warn('No hay artículos en este almacén.');
    const pre = idPre ? m.articulo(idPre) : null;
    const opts = arts.map((a) => `<option value="${e(a.id)}" ${a.id === pre?.id ? 'selected' : ''}>${e(a.nombre)}${this.almacen ? '' : ' · ' + e(m.nombreAlmacen(a.almacen))} (${fmtQ(a.cantidad)} ${e(a.unidad)})</option>`).join('');
    const modal = this.ctx.modal.open({
      titulo: 'Movimiento de stock', ancho: 520,
      body: `<form class="form-grid" novalidate>
        <div class="field full"><span>Tipo</span><div class="seg inv-tipo">${['salida', 'entrada', 'recuento'].map((t) => `<button type="button" data-t="${t}" class="${t === tipoPre ? 'on' : ''}">${icon(t === 'salida' ? 'minus' : t === 'entrada' ? 'plus' : 'check', 15)} ${t === 'recuento' ? 'Recuento' : TIPOS_MOV[t].texto}</button>`).join('')}</div></div>
        <label class="field full"><span>Artículo <i class="req">*</i></span><select name="art">${pre ? '' : '<option value="">— Selecciona —</option>'}${opts}</select></label>
        <label class="field"><span data-lq>Cantidad</span><div class="input-wrap"><input name="cant" inputmode="decimal" value="1"><em class="unit" data-u></em></div></label>
        <div class="field"><span>Stock</span><div class="inv-prev" data-prev>—</div></div>
        <label class="field full"><span>Motivo / destino</span><input name="motivo" placeholder="Mantenimiento bomba dosificadora, analítica DQO…"></label>
        <div class="form-err full" hidden></div></form>`,
      acciones: `<button class="btn btn-ghost" type="button" data-cancel>Cancelar</button><button class="btn btn-primary" type="button" data-ok>${icon('check', 16)} Confirmar</button>`,
    });
    const f = modal.el.querySelector('form');
    let tipo = tipoPre;
    const act = () => {
      const a = m.articulo(f.art.value), q = leerN(f.cant.value);
      f.querySelector('[data-u]').textContent = a?.unidad || '';
      f.querySelector('[data-lq]').textContent = tipo === 'recuento' ? 'Cantidad contada' : `Cantidad a ${tipo === 'entrada' ? 'añadir' : 'retirar'}`;
      const actual = Number(a?.cantidad) || 0;
      const fin = q == null || !a ? null : tipo === 'entrada' ? actual + q : tipo === 'salida' ? actual - q : q;
      f.querySelector('[data-prev]').innerHTML = a ? `<span>${fmtQ(actual)} → <b class="${fin != null && fin < 0 ? 'c-bad' : fin != null && fin <= (a.minimo || 0) ? 'c-warn' : 'c-ok'}">${fin == null ? '—' : fmtQ(fin)}</b> ${e(a.unidad)}</span>` : '—';
    };
    f.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tipo = b.dataset.t; f.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); act(); }));
    f.addEventListener('input', act); f.addEventListener('change', act); act();
    setTimeout(() => (pre ? f.cant : f.art).focus(), 60);
    modal.el.querySelector('[data-cancel]').addEventListener('click', () => modal.close());
    const enviar = async () => {
      const err = f.querySelector('.form-err'), a = m.articulo(f.art.value), q = leerN(f.cant.value);
      const msg = !a ? 'Selecciona el artículo.' : q == null || q < 0 || (tipo !== 'recuento' && q === 0) ? 'Indica una cantidad válida.'
        : tipo === 'salida' && q > (Number(a.cantidad) || 0) ? `Solo hay ${fmtQ(a.cantidad)} ${a.unidad} en stock.` : null;
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      modal.close();
      const fin = await this.run(() => m.mover(a.id, tipo, q, f.motivo.value.trim(), this.session.firma()));
      if (fin === undefined) return;
      this.ctx.toast.ok(`${tipo === 'recuento' ? 'Recuento' : TIPOS_MOV[tipo].texto}: ${a.nombre} → ${fmtQ(fin)} ${a.unidad}`);
      if (tipo === 'salida' && fin <= (Number(a.minimo) || 0) && !m.pedidoAbierto(a.id)) {
        if (await this.ctx.modal.confirm(`${a.nombre} ha quedado en ${fmtQ(fin)} ${a.unidad} (mínimo ${fmtQ(a.minimo)}). ¿Avisar al supervisor para pedir?`, { ok: 'Avisar', titulo: 'Stock bajo' })) this.pedir(a.id);
      }
    };
    modal.el.querySelector('[data-ok]').addEventListener('click', enviar);
    f.addEventListener('submit', (ev) => { ev.preventDefault(); enviar(); });
  }

  // ── Pedidos ────────────────────────────────────────────────────
  async pedir(id) {
    const a = this.model.articulo(id);
    if (!a) return;
    const abierto = this.model.pedidoAbierto(id);
    if (abierto && !(await this.ctx.modal.confirm(`Ya hay un pedido ${abierto.estado === 'pedido' ? 'en curso' : 'pendiente'} de ${a.nombre} (${fmtQ(abierto.sugerido)} ${a.unidad}, ${fechaHora(abierto.solicitadoEn)}). ¿Enviar otro aviso?`, { ok: 'Enviar otro' }))) return;
    const d = await this.ctx.modal.form({
      titulo: 'Avisar al supervisor', subtitulo: `${a.nombre} · stock ${fmtQ(a.cantidad)} ${a.unidad}${a.proveedor ? ' · ' + a.proveedor : ''}`, ancho: 480, textoEnviar: 'Enviar aviso',
      valores: { sugerido: Math.max((Number(a.minimo) || 0) * 3 - (Number(a.cantidad) || 0), 1) },
      campos: [
        { name: 'sugerido', label: 'Cantidad a pedir', type: 'number', required: true, min: 0, step: 'any', unit: a.unidad },
        { name: 'nota', label: 'Nota para el supervisor', type: 'textarea', full: true, rows: 2, placeholder: 'Urgencia, alternativas, observaciones…' },
      ],
      validar: (x) => (!(x.sugerido > 0) ? 'Indica la cantidad a pedir.' : null),
    });
    if (d) await this.run(() => this.model.solicitar(id, d, this.session.firma()), 'Aviso enviado al supervisor.');
  }

  async recibir(pid) {
    const p = this.model.pedidos.find((x) => x.id === pid);
    if (!p) return;
    const d = await this.ctx.modal.form({
      titulo: 'Recepción de pedido', subtitulo: `${p.nombre} · pedido ${fmtQ(p.sugerido)} ${p.unidad}`, ancho: 440, textoEnviar: 'Registrar entrada',
      valores: { cantidad: p.sugerido },
      campos: [{ name: 'cantidad', label: 'Cantidad recibida', type: 'number', required: true, min: 0, step: 'any', unit: p.unidad, help: 'Se suma al stock del artículo' }],
      validar: (x) => (x.cantidad == null || x.cantidad < 0 ? 'Indica la cantidad recibida (0 si no llegó nada).' : null),
    });
    if (d) await this.run(() => this.model.recibir(pid, d.cantidad, this.session.firma()), 'Pedido recibido y stock actualizado.');
  }

  async cancelarPedido(pid) {
    const d = await this.ctx.modal.form({ titulo: 'Cancelar pedido', ancho: 440, textoEnviar: 'Cancelar pedido', campos: [{ name: 'motivo', label: 'Motivo', full: true, placeholder: 'Ya no es necesario, duplicado…' }] });
    if (d) await this.run(() => this.model.cancelarPedido(pid, d.motivo, this.session.firma()), 'Pedido cancelado.');
  }

  // ── Ficha del artículo ─────────────────────────────────────────
  ficha(id) {
    const m = this.model;
    const base = m.articulo(id);
    if (!base) return;
    const modal = this.ctx.modal.open({ titulo: base.nombre, subtitulo: [base.categoria, base.referencia && `Ref. ${base.referencia}`].filter(Boolean).join(' · '), ancho: 860, body: '' });
    const pintar = async () => {
      const a0 = m.articulo(id);
      if (!a0 || a0.activo === false) { modal.close(); return; }
      const a = m.lista().find((x) => x.id === id) || { ...a0 };
      modal.el.querySelector('.modal-b').innerHTML = this.view.fichaHtml({ a, almNombre: m.nombreAlmacen(a.almacen), puedeGestionar: this.ges });
      try {
        const movs = await m.movimientosDe(id);
        const h = modal.el.querySelector('[data-hist]');
        if (h) h.innerHTML = movs.length ? this.view.tablaMov(movs, { sinArticulo: true }) : '<p class="muted sm">Sin movimientos.</p>';
      } catch (err) { const h = modal.el.querySelector('[data-hist]'); if (h) h.textContent = 'No se pudo cargar el historial.'; }
    };
    pintar();
    this.refrescarFicha = pintar;
    modal.onClose = () => { this.refrescarFicha = null; };
    modal.el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-fa]');
      if (!b) return;
      const a = b.dataset.fa;
      if (['entrada', 'salida', 'recuento'].includes(a)) { modal.close(); this.movimiento(id, a); }
      if (a === 'pedir') { modal.close(); this.pedir(id); }
      if (a === 'editar') { modal.close(); this.editar(id); }
      if (a === 'baja' && await this.ctx.modal.confirm(`¿Dar de baja «${m.articulo(id).nombre}»? Dejará de aparecer en el stock, pero se conserva su historial.`, { peligro: true, ok: 'Dar de baja' })) {
        await this.run(() => m.darDeBaja(id, this.session.firma()), 'Artículo dado de baja.');
      }
    });
  }

  // ── Almacenes ──────────────────────────────────────────────────
  async nuevoAlmacen() {
    const d = await this.ctx.modal.form({ titulo: 'Nuevo almacén', ancho: 420, textoEnviar: 'Crear', campos: [{ name: 'nombre', label: 'Nombre', required: true, full: true, placeholder: 'Laboratorio, Taller, Almacén de reactivos…' }] });
    if (d) await this.run(() => this.model.crearAlmacen(d.nombre), `Almacén «${d.nombre}» creado.`);
  }

  gestionarAlmacenes() {
    const m = this.model;
    const modal = this.ctx.modal.open({ titulo: 'Almacenes', subtitulo: 'Crea, renombra, ordena o elimina almacenes', ancho: 520, body: '' });
    const pintar = () => {
      modal.el.querySelector('.modal-b').innerHTML = `<div class="inv-alms">${m.almacenes.map((a, i) => `<div class="inv-alm-row" data-id="${e(a.id)}">
          <b>${e(a.nombre)}</b><span class="muted sm">${m.lista(a.id).length} artículos</span>
          <span class="r nowrap"><button class="icon-btn sm" data-x="up" ${i === 0 ? 'disabled' : ''} title="Subir">${icon('chevron', 14).replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
          <button class="icon-btn sm" data-x="down" ${i === m.almacenes.length - 1 ? 'disabled' : ''} title="Bajar">${icon('chevron', 14).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
          <button class="icon-btn sm" data-x="ren" title="Renombrar">${icon('edit', 14)}</button>
          <button class="icon-btn sm" data-x="del" title="Eliminar">${icon('trash', 14)}</button></span></div>`).join('') || '<p class="muted">Aún no hay almacenes.</p>'}</div>
        <button class="btn btn-primary btn-sm" data-x="add" style="margin-top:14px">${icon('plus', 14)} Nuevo almacén</button>`;
    };
    pintar();
    const off = m.on('change', () => pintar());
    modal.onClose = () => off?.();
    modal.el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-x]');
      if (!b) return;
      const id = b.closest('[data-id]')?.dataset.id, a = id && m.almacen(id);
      if (b.dataset.x === 'add') return this.nuevoAlmacen();
      if (b.dataset.x === 'up' || b.dataset.x === 'down') return this.run(() => m.moverAlmacen(id, b.dataset.x === 'up' ? -1 : 1));
      if (b.dataset.x === 'ren') {
        const d = await this.ctx.modal.form({ titulo: 'Renombrar almacén', ancho: 420, valores: { nombre: a.nombre }, campos: [{ name: 'nombre', label: 'Nombre', required: true, full: true }] });
        if (d) await this.run(() => m.renombrarAlmacen(id, d.nombre), 'Almacén renombrado.');
      }
      if (b.dataset.x === 'del' && await this.ctx.modal.confirm(`¿Eliminar el almacén «${a.nombre}»?`, { peligro: true, ok: 'Eliminar' })) {
        await this.run(() => m.borrarAlmacen(id), 'Almacén eliminado.');
      }
    });
  }

  // ── Excel ──────────────────────────────────────────────────────
  async excel() {
    const m = this.model;
    await this.run(async () => {
      const mod = await import('exceljs');
      const ExcelJS = mod.default || mod;
      const wb = new ExcelJS.Workbook();
      const hoja = (nombre, cols, filas, colorCol) => {
        const ws = wb.addWorksheet(nombre.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
        ws.columns = cols.map(([t, w]) => ({ header: t, width: w }));
        ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E9F8E' } }; c.alignment = { vertical: 'middle' }; });
        ws.getRow(1).height = 22;
        filas.forEach((f) => {
          const r = ws.addRow(f.v);
          if (colorCol != null && f.k && f.k !== 'ok') { const c = r.getCell(colorCol + 1); c.font = { bold: true, color: { argb: f.k === 'sin' || f.k === 'bad' ? 'FFB3261E' : 'FF9A5B00' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: f.k === 'sin' || f.k === 'bad' ? 'FFFDE8E8' : 'FFFDF3E0' } }; }
        });
        ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      };
      const cols = [['Artículo', 32], ['Categoría', 18], ['Almacén', 16], ['Cantidad', 10], ['Mínimo', 9], ['Unidad', 8], ['Ubicación', 16], ['Proveedor', 20], ['Referencia', 16], ['Caducidad', 12], ['Lote', 12], ['Estado', 12]];
      const fila = (a) => ({ k: a.est.k, v: [a.nombre, a.categoria, m.nombreAlmacen(a.almacen), Number(a.cantidad) || 0, Number(a.minimo) || 0, a.unidad, a.ubicacion, a.proveedor, a.referencia, a.caducidad || '', a.lote, a.est.texto] });
      const alms = this.almacen ? [m.almacen(this.almacen)] : m.almacenes;
      hoja('Todo el stock', cols, m.lista(this.almacen).map(fila), 11);
      alms.forEach((al) => hoja(al.nombre, cols, m.lista(al.id).map(fila), 11));
      hoja('Alertas', cols, m.lista(this.almacen).filter((a) => a.est.k !== 'ok' || (a.cad && a.cad.k !== 'ok')).map(fila), 11);
      hoja('Pedidos', [['Artículo', 30], ['Almacén', 16], ['Estado', 16], ['Pedir', 9], ['Unidad', 8], ['Stock al avisar', 12], ['Proveedor', 20], ['Referencia', 16], ['Nota', 30], ['Solicitado', 16], ['Por', 18], ['Recibido', 10]],
        m.pedidos.filter((p) => !this.almacen || p.almacen === this.almacen).map((p) => ({ v: [p.nombre, m.nombreAlmacen(p.almacen), ESTADOS_PEDIDO[p.estado]?.texto, p.sugerido, p.unidad, p.stockAlAvisar, p.proveedor, p.referencia, p.nota, fechaHora(p.solicitadoEn), p.solicitadoPor?.nombre, p.cantidadRecibida ?? ''] })));
      hoja('Movimientos', [['Fecha', 16], ['Tipo', 10], ['Artículo', 30], ['Almacén', 16], ['Cantidad', 10], ['Unidad', 8], ['Stock final', 11], ['Motivo', 34], ['Usuario', 18]],
        m.movimientos.filter((x) => !this.almacen || x.almacen === this.almacen).map((x) => ({ v: [fechaHora(x.en), TIPOS_MOV[x.tipo]?.texto, x.nombre, m.nombreAlmacen(x.almacen), x.cantidad, x.unidad, x.stockFinal, x.motivo, x.por?.nombre] })));
      const buf = await wb.xlsx.writeBuffer();
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: `inventario-${isoDate()}.xlsx` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    });
  }

  // ── Importar ───────────────────────────────────────────────────
  importar() {
    const modal = this.ctx.modal.open({
      titulo: 'Importar del programa anterior', subtitulo: 'Almacenes, artículos y avisos de inventarios.html', ancho: 580,
      body: `<div class="crit-nota" style="margin:0 0 14px"><b>Cómo sacar los datos:</b><br>
        1. Abre la consola de Firebase del <b>proyecto antiguo</b> → <b>Realtime Database</b>.<br>
        2. Pulsa sobre el nodo <b>inventario</b> → menú <b>⋮</b> → <b>Exportar JSON</b>.<br>
        3. Selecciona aquí el archivo. Los artículos que ya existan con el mismo nombre en el mismo almacén se saltan.</div>
        <label class="btn btn-primary" style="cursor:pointer">${icon('upload', 16)} Elegir archivo .json<input type="file" accept=".json,application/json" hidden data-file></label>
        <div data-imp style="margin-top:14px"></div>`,
    });
    modal.el.querySelector('[data-file]').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      let datos = null;
      try { datos = this.model.analizarAntiguo(JSON.parse(await file.text())); } catch { /* no es JSON */ }
      const zona = modal.el.querySelector('[data-imp]');
      if (!datos?.almacenes.length) { zona.innerHTML = '<div class="form-err">El archivo no contiene el inventario del programa anterior. Comprueba que exportaste el nodo «inventario».</div>'; return; }
      zona.innerHTML = `<table class="pt-tabla"><thead><tr><th>Almacén</th><th>Artículos</th></tr></thead><tbody>${datos.almacenes.map((a) => `<tr><td><b>${e(a.nombre)}</b></td><td>${a.items.length}</td></tr>`).join('')}</tbody></table>
        <p class="sm muted" style="margin-top:8px"><b>${datos.almacenes.reduce((n, a) => n + a.items.length, 0)} artículos</b> en total · ${datos.pedidos.length} avisos de pedido. El historial antiguo (texto libre) no se importa.</p>
        <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" data-go>${icon('check', 16)} Importar</button></div>`;
      zona.querySelector('[data-go]').addEventListener('click', async () => {
        modal.close();
        const r = await this.run(() => this.model.importarAntiguo(datos, this.session.firma()));
        if (r) this.ctx.toast.ok(`Importados ${r.articulos} artículos y ${r.pedidos} pedidos${r.saltados ? ` · ${r.saltados} ya existían` : ''}.`);
      });
    });
  }
}


