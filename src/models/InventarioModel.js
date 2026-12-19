import { Model } from '../core/Model.js';
import { diasHasta, isoDate } from '../utils/format.js';
import { prevision, consumoReal } from './inventario/prevision.js';

export const UNIDADES = ['ud', 'kg', 'g', 'L', 'mL', 'sacos', 'cajas', 'bidones', 'garrafas', 'rollos', 'm', 'pares', 'botes', 'kits'];
export const CATEGORIAS = ['Reactivos', 'Consumibles laboratorio', 'Productos químicos', 'Repuestos', 'Herramientas', 'EPI', 'Limpieza', 'Oficina', 'Otros'];

export const TIPOS_MOV = {
  entrada: { texto: 'Entrada', clase: 'ok', signo: '+' },
  salida: { texto: 'Salida', clase: 'warn', signo: '−' },
  ajuste: { texto: 'Ajuste', clase: 'mute', signo: '±' },
  alta: { texto: 'Alta', clase: 'teal', signo: '' },
  baja: { texto: 'Baja', clase: 'bad', signo: '' },
  traslado: { texto: 'Traslado', clase: 'info', signo: '' },
  edicion: { texto: 'Edición', clase: 'info', signo: '' },
  pedido: { texto: 'Pedido', clase: 'violet', signo: '' },
};

export const ESTADOS_PEDIDO = {
  pendiente: { texto: 'Pendiente', clase: 'warn' },
  pedido: { texto: 'Pedido realizado', clase: 'info' },
  recibido: { texto: 'Recibido', clase: 'ok' },
  cancelado: { texto: 'Cancelado', clase: 'mute' },
};

/** Estado del stock de un artículo frente a su mínimo. */
export function estadoStock(a) {
  const q = Number(a.cantidad) || 0, min = Number(a.minimo) || 0;
  if (q <= 0) return { k: 'sin', texto: 'Sin stock', clase: 'bad', orden: 0 };
  if (q <= min) return { k: 'bajo', texto: 'Stock bajo', clase: 'warn', orden: 1 };
  return { k: 'ok', texto: 'Correcto', clase: 'ok', orden: 2 };
}

/** Estado de caducidad (para reactivos). */
export function estadoCaducidad(a) {
  if (!a.caducidad) return null;
  const d = diasHasta(a.caducidad);
  if (d < 0) return { k: 'caducado', texto: `Caducado hace ${-d} d`, clase: 'bad', dias: d };
  if (d <= 30) return { k: 'proxima', texto: `Caduca en ${d} d`, clase: 'warn', dias: d };
  return { k: 'ok', texto: '', clase: 'ok', dias: d };
}

/**
 * Inventario de almacenes: artículos, movimientos de stock y pedidos al supervisor.
 *  - almacenes/{id}          { nombre, orden }
 *  - articulos/{id}          { nombre, categoria, almacen, cantidad, minimo, unidad, proveedor, referencia, ubicacion, caducidad, lote, notas,
 *                              consumoSemanal, porCaja }   ← previsión de pedidos
 *  - inv_movimientos/{id}    { articuloId, nombre, almacen, tipo, cantidad (con signo), stockFinal, motivo, por, en }
 *  - pedidos/{id}            { articuloId, nombre, almacen, estado, sugerido, stockAlAvisar, unidad, proveedor, referencia, nota,
 *                              cajas?, porCaja?, origen? ('prevision'), … }
 */
export class InventarioModel extends Model {
  constructor(db) {
    super(db);
    this.almacenes = [];
    this.articulos = [];
    this.movimientos = [];
    this.pedidos = [];
    this.listo = { a: false, r: false };
  }

  watchTodo({ conMovimientos = true } = {}) {
    const emit = () => { if (this.listo.a && this.listo.r) this.emit('change'); };
    const err = (e) => this.emit('error', e);
    this._unsubs.push(this.db.subscribe('almacenes', { orderBy: ['orden', 'asc'] }, (d) => { this.almacenes = d; this.listo.a = true; emit(); }, err));
    this._unsubs.push(this.db.subscribe('articulos', { orderBy: ['nombre', 'asc'] }, (d) => { this.articulos = d; this.listo.r = true; emit(); }, err));
    this._unsubs.push(this.db.subscribe('pedidos', { orderBy: ['solicitadoEn', 'desc'], limit: 400 }, (d) => { this.pedidos = d; emit(); }, err));
    if (conMovimientos) this._unsubs.push(this.db.subscribe('inv_movimientos', { orderBy: ['en', 'desc'], limit: 600 }, (d) => { this.movimientos = d; emit(); }, err));
  }

  almacen(id) { return this.almacenes.find((a) => a.id === id); }
  nombreAlmacen(id) { return this.almacen(id)?.nombre || '—'; }
  articulo(id) { return this.articulos.find((a) => a.id === id); }
  pedidoAbierto(articuloId) { return this.pedidos.find((p) => p.articuloId === articuloId && ['pendiente', 'pedido'].includes(p.estado)); }

  lista(almacen = '') {
    return this.articulos.filter((a) => a.activo !== false && (!almacen || a.almacen === almacen))
      .map((a) => ({ ...a, est: estadoStock(a), cad: estadoCaducidad(a), ped: this.pedidoAbierto(a.id) }))
      .sort((x, y) => String(x.nombre).localeCompare(String(y.nombre), 'es', { sensitivity: 'base', numeric: true }));
  }

  resumen(almacen = '') {
    const l = this.lista(almacen);
    return {
      total: l.length, bajo: l.filter((a) => a.est.k === 'bajo').length, sin: l.filter((a) => a.est.k === 'sin').length,
      caducan: l.filter((a) => a.cad && a.cad.k !== 'ok').length,
      pendientes: this.pedidos.filter((p) => p.estado === 'pendiente' && (!almacen || p.almacen === almacen)).length,
      enCurso: this.pedidos.filter((p) => p.estado === 'pedido' && (!almacen || p.almacen === almacen)).length,
    };
  }

  alertasAlmacen(id) { return this.lista(id).filter((a) => a.est.k !== 'ok' || (a.cad && a.cad.k !== 'ok')).length; }
  /** Para el contador del menú: artículos bajo mínimo o sin stock. */
  alertas() { return this.lista().filter((a) => a.est.k !== 'ok').length; }

  /** Cantidad pedida y aún sin recibir (pendiente o pedido) de un artículo. */
  enCamino(articuloId) {
    return this.pedidos.filter((p) => p.articuloId === articuloId && ['pendiente', 'pedido'].includes(p.estado))
      .reduce((s, p) => s + (Number(p.sugerido) || 0), 0);
  }

  /** Consumo real medio semanal (salidas de las últimas 8 semanas completas). */
  consumoReal(articuloId) { return consumoReal(this.movimientos, articuloId); }

  /**
   * Previsión hasta la semana objetivo para los artículos del almacén.
   * Devuelve { con: [...artículos con consumo], sin: [...artículos sin consumo definido] }.
   */
  previsiones(almacen, objetivo) {
    const l = this.lista(almacen);
    const con = l.filter((a) => Number(a.consumoSemanal) > 0)
      .map((a) => ({ ...a, pv: prevision(a, { objetivo, enCamino: this.enCamino(a.id) }), real: this.consumoReal(a.id) }));
    const sin = l.filter((a) => !(Number(a.consumoSemanal) > 0)).map((a) => ({ ...a, real: this.consumoReal(a.id) }));
    return { con, sin };
  }

  ajustarPrevision(id, { consumoSemanal, porCaja }, firma) {
    return this.db.update(`articulos/${id}`, { consumoSemanal: consumoSemanal ?? null, porCaja: porCaja ?? null, actualizadoPor: firma, actualizadoEn: this.db.now() });
  }

  movimientosDe(articuloId) { return this.db.query('inv_movimientos', { where: [['articuloId', '==', articuloId]] }).then((r) => r.sort((a, b) => (b.en || 0) - (a.en || 0))); }

  // ── Escritura ──────────────────────────────────────────────────
  #mov(art, tipo, cantidad, stockFinal, motivo, firma, extra = {}) {
    return {
      type: 'set', path: `inv_movimientos/${this.db.newId('inv_movimientos')}`,
      data: { articuloId: art.id, nombre: art.nombre, almacen: art.almacen, unidad: art.unidad || '', tipo, cantidad, stockFinal, motivo: motivo || '', por: firma, en: this.db.now(), ...extra },
    };
  }

  async crearArticulo(datos, firma) {
    const id = this.db.newId('articulos');
    const art = { ...datos, id };
    await this.db.batch([
      { type: 'set', path: `articulos/${id}`, data: { ...datos, activo: true, creadoPor: firma, creadoEn: this.db.now(), actualizadoPor: firma, actualizadoEn: this.db.now() } },
      this.#mov(art, 'alta', datos.cantidad || 0, datos.cantidad || 0, 'Alta del artículo', firma),
    ]);
    return id;
  }

  async editarArticulo(id, datos, firma) {
    const antes = this.articulo(id);
    const ops = [{ type: 'update', path: `articulos/${id}`, data: { ...datos, actualizadoPor: firma, actualizadoEn: this.db.now() } }];
    const art = { ...antes, ...datos, id };
    if (datos.almacen && datos.almacen !== antes.almacen) ops.push(this.#mov(art, 'traslado', 0, antes.cantidad, `De ${this.nombreAlmacen(antes.almacen)} a ${this.nombreAlmacen(datos.almacen)}`, firma, { desde: antes.almacen }));
    if (datos.cantidad != null && datos.cantidad !== antes.cantidad) ops.push(this.#mov(art, 'ajuste', datos.cantidad - (antes.cantidad || 0), datos.cantidad, 'Ajuste al editar', firma));
    else if (!(datos.almacen && datos.almacen !== antes.almacen)) ops.push(this.#mov(art, 'edicion', 0, antes.cantidad, 'Datos del artículo actualizados', firma));
    await this.db.batch(ops);
  }

  /** Entrada (+), salida (−) o recuento (ajuste al valor contado). */
  async mover(id, tipo, cantidad, motivo, firma) {
    const a = this.articulo(id);
    if (!a) throw new Error('El artículo ya no existe.');
    const actual = Number(a.cantidad) || 0;
    let delta;
    if (tipo === 'entrada') delta = Math.abs(cantidad);
    else if (tipo === 'salida') {
      if (Math.abs(cantidad) > actual) throw Object.assign(new Error(`Solo hay ${actual} ${a.unidad} en stock.`), { code: 'usuario' });
      delta = -Math.abs(cantidad);
    } else delta = cantidad - actual; // recuento
    const final = +(actual + delta).toFixed(3);
    await this.db.batch([
      { type: 'update', path: `articulos/${id}`, data: { cantidad: this.db.inc(delta), actualizadoPor: firma, actualizadoEn: this.db.now() } },
      this.#mov(a, tipo === 'recuento' ? 'ajuste' : tipo, delta, final, motivo, firma),
    ]);
    return final;
  }

  async darDeBaja(id, firma) {
    const a = this.articulo(id);
    await this.db.batch([
      { type: 'update', path: `articulos/${id}`, data: { activo: false, actualizadoPor: firma, actualizadoEn: this.db.now() } },
      this.#mov(a, 'baja', 0, a.cantidad, 'Artículo dado de baja', firma),
    ]);
  }

  // ── Pedidos ────────────────────────────────────────────────────
  async solicitar(id, { sugerido, nota, cajas, porCaja, origen }, firma) {
    await this.db.batch(this.#opsSolicitar(id, { sugerido, nota, cajas, porCaja, origen }, firma));
  }

  #opsSolicitar(id, { sugerido, nota, cajas, porCaja, origen }, firma) {
    const a = this.articulo(id);
    const extra = cajas ? { cajas, porCaja } : {};
    const txtCajas = cajas ? ` (${cajas} cajas de ${porCaja})` : '';
    return [
      { type: 'set', path: `pedidos/${this.db.newId('pedidos')}`, data: {
        articuloId: a.id, nombre: a.nombre, almacen: a.almacen, unidad: a.unidad || '', proveedor: a.proveedor || '', referencia: a.referencia || '',
        stockAlAvisar: a.cantidad || 0, sugerido, nota: nota || '', estado: 'pendiente', solicitadoPor: firma, solicitadoEn: this.db.now(),
        ...extra, ...(origen ? { origen } : {}),
      } },
      this.#mov(a, 'pedido', 0, a.cantidad, `Solicitado pedido de ${sugerido} ${a.unidad}${txtCajas}${nota ? ' — ' + nota : ''}`, firma),
    ];
  }

  /** Varios pedidos de una vez (desde la previsión). items: [{ id, sugerido, cajas, porCaja, nota }] */
  async solicitarVarios(items, firma) {
    const ops = items.flatMap((x) => this.#opsSolicitar(x.id, { ...x, origen: 'prevision' }, firma));
    for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
    return items.length;
  }

  marcarPedido(pid, firma) { return this.db.update(`pedidos/${pid}`, { estado: 'pedido', pedidoPor: firma, pedidoEn: this.db.now() }); }
  cancelarPedido(pid, motivo, firma) { return this.db.update(`pedidos/${pid}`, { estado: 'cancelado', canceladoPor: firma, canceladoEn: this.db.now(), motivoCancelacion: motivo || '' }); }

  /** Recibir: cierra el pedido y suma la cantidad recibida al stock. */
  async recibir(pid, cantidad, firma) {
    const p = this.pedidos.find((x) => x.id === pid);
    const a = this.articulo(p.articuloId);
    const ops = [{ type: 'update', path: `pedidos/${pid}`, data: { estado: 'recibido', recibidoPor: firma, recibidoEn: this.db.now(), cantidadRecibida: cantidad } }];
    if (a && cantidad > 0) {
      ops.push({ type: 'update', path: `articulos/${a.id}`, data: { cantidad: this.db.inc(cantidad), actualizadoPor: firma, actualizadoEn: this.db.now() } });
      ops.push(this.#mov(a, 'entrada', cantidad, +((Number(a.cantidad) || 0) + cantidad).toFixed(3), 'Recepción de pedido', firma, { pedidoId: pid }));
    }
    await this.db.batch(ops);
  }

  // ── Almacenes ──────────────────────────────────────────────────
  crearAlmacen(nombre) {
    const orden = Math.max(0, ...this.almacenes.map((a) => a.orden || 0)) + 1;
    return this.db.add('almacenes', { nombre, orden });
  }
  renombrarAlmacen(id, nombre) { return this.db.update(`almacenes/${id}`, { nombre }); }
  borrarAlmacen(id) {
    if (this.articulos.some((a) => a.almacen === id && a.activo !== false)) throw Object.assign(new Error('El almacén tiene artículos. Muévelos o dalos de baja primero.'), { code: 'usuario' });
    return this.db.remove(`almacenes/${id}`);
  }
  moverAlmacen(id, dir) {
    const l = [...this.almacenes];
    const i = l.findIndex((a) => a.id === id), j = i + dir;
    if (j < 0 || j >= l.length) return null;
    return this.db.batch([{ type: 'update', path: `almacenes/${l[i].id}`, data: { orden: l[j].orden ?? j } }, { type: 'update', path: `almacenes/${l[j].id}`, data: { orden: l[i].orden ?? i } }]);
  }

  // ── Importar del programa anterior (Realtime Database «inventario») ──
  analizarAntiguo(json) {
    const r = json?.inventario || json;
    if (!r || typeof r !== 'object' || !r.items) return null;
    const items = r.items;
    const claves = Array.isArray(items) ? items.map((_, i) => String(i)) : Object.keys(items);
    const nombres = r.config?.whNames || [];
    const almacenes = claves.map((k) => ({ clave: k, nombre: nombres[+k] || `Almacén ${+k + 1}`, items: lista(items[k]) })).filter((a) => a.items.length || nombres[+a.clave]);
    return { almacenes, pedidos: lista(r.orders), historial: lista(r.history) };
  }

  async importarAntiguo(datos, firma) {
    const ops = [];
    const almIds = {};
    let orden = Math.max(0, ...this.almacenes.map((a) => a.orden || 0));
    for (const al of datos.almacenes) {
      const existe = this.almacenes.find((a) => a.nombre.toLowerCase() === al.nombre.toLowerCase());
      almIds[al.nombre] = existe?.id || `imp_alm_${al.clave}`;
      if (!existe) ops.push({ type: 'set', path: `almacenes/${almIds[al.nombre]}`, data: { nombre: al.nombre, orden: ++orden } });
    }
    // Solo cuentan los artículos activos: los dados de baja no impiden volver a importarlos
    const yaExiste = new Set(this.articulos.filter((a) => a.activo !== false).map((a) => `${a.almacen}|${a.nombre}`.toLowerCase()));
    const artIds = {};
    let nA = 0, saltados = 0;
    for (const al of datos.almacenes) {
      for (const it of al.items) {
        const alm = almIds[al.nombre];
        if (yaExiste.has(`${alm}|${it.name}`.toLowerCase())) { saltados++; continue; }
        const id = `imp_${String(it.id).replace(/\W/g, '')}`;
        artIds[it.id] = id;
        ops.push({ type: 'set', path: `articulos/${id}`, data: {
          nombre: String(it.name || '').trim(), categoria: it.cat || '', almacen: alm, cantidad: Number(it.qty) || 0, minimo: Number(it.min) || 0, unidad: it.unit || 'ud',
          proveedor: it.supplier || '', referencia: it.ref || '', ubicacion: '', caducidad: null, lote: '', notas: '', activo: true, origen: 'importado',
          creadoPor: firma, creadoEn: Date.now(), actualizadoPor: firma, actualizadoEn: Date.now(),
        } });
        nA++;
      }
    }
    let nP = 0;
    for (const o of datos.pedidos) {
      const id = artIds[o.itemId];
      if (!id) continue;
      ops.push({ type: 'set', path: `pedidos/imp_${String(o.id).replace(/\W/g, '')}`, data: {
        articuloId: id, nombre: o.itemName || '', almacen: almIds[o.wh] || '', unidad: o.unit || '', proveedor: o.supplier || '', referencia: o.ref || '',
        stockAlAvisar: Number(o.qty) || 0, sugerido: Number(o.suggest) || 0, nota: o.note || '', estado: o.status === 'resolved' ? 'pedido' : 'pendiente',
        solicitadoPor: { uid: firma.uid, nombre: 'Programa anterior', rol: firma.rol }, solicitadoEn: fechaVieja(o.date) || Date.now(), origen: 'importado',
      } });
      nP++;
    }
    // Se guarda por partes (almacenes → artículos → pedidos) para saber en qué paso falla, si falla
    const paso = async (col, texto) => {
      const lote = ops.filter((o) => o.path.startsWith(col + '/'));
      for (let k = 0; k < lote.length; k += 400) {
        try { await this.db.batch(lote.slice(k, k + 400)); }
        catch (e) {
          console.error(e);
          const motivo = e?.code === 'permission-denied' ? 'la base de datos no da permiso (revisa que las reglas de Firestore estén publicadas con la última versión)' : (e?.message || e?.code || 'error desconocido');
          throw new Error(`No se pudieron guardar ${texto}: ${motivo}.`);
        }
      }
    };
    await paso('almacenes', 'los almacenes');
    await paso('articulos', 'los artículos');
    await paso('pedidos', 'los avisos de pedido');
    return { articulos: nA, pedidos: nP, saltados, almacenes: Object.keys(almIds).length };
  }
}

const lista = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : []).filter(Boolean);
/** «30/11/2026, 21:05:03» → ms */
function fechaVieja(s) {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s || '');
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime() : null;
}
export const hoyIso = () => isoDate();
