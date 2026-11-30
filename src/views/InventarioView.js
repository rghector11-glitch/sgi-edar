import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { kpi, vacio, tag } from '../ui/partials.js';
import { escapeHtml as e, fechaCorta, fechaHora } from '../utils/format.js';
import { TIPOS_MOV, ESTADOS_PEDIDO } from '../models/InventarioModel.js';

export const fmtQ = (v) => (v == null || Number.isNaN(+v) ? '—' : (+v).toLocaleString('es-ES', { maximumFractionDigits: 3 }));
const PESTANAS = [{ k: 'stock', t: 'Stock', ico: 'box' }, { k: 'pedidos', t: 'Pedidos', ico: 'truck' }, { k: 'movimientos', t: 'Movimientos', ico: 'log' }];

/** Inventario de almacenes. */
export class InventarioView extends View {
  render({ tab, puedeAlta, puedeGestionar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Inventario</h2><p>Reactivos, consumibles y repuestos por almacén</p></div>
        <div class="actions">
          <button class="btn btn-ghost" data-act="excel">${raw(icon('download', 16))} Excel</button>
          ${raw(puedeGestionar ? `<button class="btn btn-ghost" data-act="importar" title="Importar datos del programa anterior">${icon('upload', 16)} Importar</button>
            <button class="btn btn-ghost" data-act="almacenes">${icon('settings', 16)} Almacenes</button>` : '')}
          ${raw(puedeAlta ? `<button class="btn btn-ghost" data-act="nuevo">${icon('plus', 16)} Artículo</button>` : '')}
          <button class="btn btn-primary" data-act="movimiento">${raw(icon('box', 16))} Entrada / salida</button>
        </div>
      </div>
      <div class="inv-alm" data-alm></div>
      <div class="grid g-kpi" data-kpis></div>
      <div class="cal-tabs seg">${raw(PESTANAS.map((p) => `<button data-tab="${p.k}" class="${p.k === tab ? 'on' : ''}">${icon(p.ico, 15)} ${p.t}<span class="inv-cnt" data-cnt="${p.k}"></span></button>`).join(''))}</div>
      <div class="cal-body" data-body><div class="skeleton" style="height:320px"></div></div>`;

    this.on('click', '[data-almsel]', (ev, b) => this.fire('almacen', b.dataset.almsel));
    this.on('click', '[data-tab]', (ev, b) => { this.$$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('tab', b.dataset.tab); });
    this.on('click', '[data-act]', (ev, b) => { ev.stopPropagation(); this.fire(b.dataset.act, b.dataset.id || b.closest('[data-id]')?.dataset.id, b.dataset.v); });
    this.on('click', '[data-ficha]', (ev, el) => { if (!ev.target.closest('button,a,input,select')) this.fire('ficha', el.dataset.ficha); });
    this.on('input', '[data-q]', (ev, el) => this.fire('filtro', 'q', el.value.trim().toLowerCase()));
    this.on('change', '[data-f]', (ev, el) => this.fire('filtro', el.dataset.f, el.value));
  }

  body(html) { this.$('[data-body]').innerHTML = html; }

  renderCabecera({ almacenes, almacen, res, alertas, cnt }) {
    this.$('[data-alm]').innerHTML = [{ id: '', nombre: 'Todos' }, ...almacenes].map((a) => `<button class="inv-chip ${a.id === almacen ? 'on' : ''}" data-almsel="${e(a.id)}">${e(a.nombre)}${alertas[a.id] ? `<i class="inv-dot" title="${alertas[a.id]} alertas"></i>` : ''}</button>`).join('');
    this.$('[data-kpis]').innerHTML = [
      kpi({ ico: 'box', lbl: 'Artículos', val: res.total, sub: almacen ? 'en este almacén' : `en ${almacenes.length} almacenes` }),
      kpi({ ico: 'alert', cls: res.bajo ? 'warn' : 'ok', lbl: 'Stock bajo', val: res.bajo, sub: 'en el mínimo o por debajo' }),
      kpi({ ico: 'x', cls: res.sin ? 'bad' : 'ok', lbl: 'Sin stock', val: res.sin, sub: 'cantidad a cero' }),
      kpi({ ico: 'clock', cls: res.caducan ? 'warn' : 'ok', lbl: 'Caducidad', val: res.caducan, sub: 'caducados o en ≤ 30 días' }),
      kpi({ ico: 'truck', cls: res.pendientes ? 'warn' : 'ok', lbl: 'Pedidos', val: res.pendientes, sub: res.enCurso ? `pendientes · ${res.enCurso} en curso` : 'pendientes de pedir' }),
    ].join('');
    Object.entries(cnt).forEach(([k, n]) => { const el = this.$(`[data-cnt="${k}"]`); if (el) el.textContent = n ? n : ''; });
  }

  // ── Stock ───────────────────────────────────────────────────
  renderStock({ items, filtros, categorias, verAlmacen, puedeGestionar }) {
    const opt = (v, t, sel) => `<option value="${e(v)}" ${v === sel ? 'selected' : ''}>${e(t)}</option>`;
    const filas = items.map((a) => `<tr data-ficha="${e(a.id)}" class="click">
      <td><b>${e(a.nombre)}</b>${a.ped ? ' ' + tag(a.ped.estado === 'pedido' ? 'Pedido en curso' : 'Aviso enviado', a.ped.estado === 'pedido' ? 'info' : 'warn', true) : ''}
        <div class="muted sm">${[a.categoria, a.referencia && `Ref. ${a.referencia}`, a.ubicacion].filter(Boolean).map(e).join(' · ')}</div></td>
      ${verAlmacen ? `<td class="sm">${e(a.almNombre)}</td>` : ''}
      <td class="num"><span class="inv-q ${a.est.clase}">${fmtQ(a.cantidad)} <small>${e(a.unidad || '')}</small></span></td>
      <td class="num muted">${fmtQ(a.minimo)}</td>
      <td class="sm">${e(a.proveedor || '—')}</td>
      <td class="sm">${a.caducidad ? `${fechaCorta(a.caducidad)}${a.cad?.k !== 'ok' ? '<br>' + tag(a.cad.texto, a.cad.clase, true) : ''}` : '<span class="muted">—</span>'}</td>
      <td class="r nowrap">
        <button class="icon-btn sm" data-act="salida" data-id="${e(a.id)}" title="Salida">${icon('minus', 15)}</button>
        <button class="icon-btn sm" data-act="entrada" data-id="${e(a.id)}" title="Entrada">${icon('plus', 15)}</button>
        <button class="icon-btn sm ${a.ped ? 'on-warn' : ''}" data-act="pedir" data-id="${e(a.id)}" title="${a.ped ? 'Ya hay un pedido abierto' : 'Avisar al supervisor para pedir'}">${icon('bell', 15)}</button>
        ${puedeGestionar ? `<button class="icon-btn sm" data-act="editar" data-id="${e(a.id)}" title="Editar">${icon('edit', 15)}</button>` : ''}
      </td></tr>`).join('');
    this.body(`<section class="card"><div class="card-h"><div><h3>Stock</h3><p>${items.length} artículos · pulsa una fila para ver su historial</p></div>
        <div class="r cal-filtros"><div class="search">${icon('search', 16)}<input data-q value="${e(filtros.q || '')}" placeholder="Buscar artículo, ref., proveedor…" aria-label="Buscar"></div>
          <select class="select" data-f="estado" aria-label="Estado">${opt('', 'Todos', filtros.estado)}${opt('alerta', 'Bajo mínimo / sin stock', filtros.estado)}${opt('caducidad', 'Caducados / por caducar', filtros.estado)}</select>
          <select class="select" data-f="cat" aria-label="Categoría">${opt('', 'Todas las categorías', filtros.cat)}${categorias.map((c) => opt(c, c, filtros.cat)).join('')}</select></div></div>
      <div class="card-b flush">${items.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Artículo</th>${verAlmacen ? '<th>Almacén</th>' : ''}<th class="num">Cantidad</th><th class="num">Mín.</th><th>Proveedor</th><th>Caducidad</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>`
        : vacio('box', filtros.q || filtros.estado || filtros.cat ? 'Ningún artículo coincide' : 'Sin artículos', 'Da de alta el primero con «Artículo» o importa los del programa anterior.')}</div></section>`);
  }

  // ── Pedidos ─────────────────────────────────────────────────
  renderPedidos({ grupos, puedeGestionar, nombreAlmacen }) {
    const tarjeta = (p) => `<div class="inv-ped ${p.estado}" data-id="${e(p.id)}">
      <div class="inv-ped-m"><div><b>${e(p.nombre)}</b> ${tag(ESTADOS_PEDIDO[p.estado].texto, ESTADOS_PEDIDO[p.estado].clase, true)}</div>
        <div class="muted sm">${e(nombreAlmacen(p.almacen))} · solicitado ${fechaHora(p.solicitadoEn)} por ${e(p.solicitadoPor?.nombre || '—')}</div>
        <div class="sm">Pedir <b>${fmtQ(p.sugerido)} ${e(p.unidad)}</b> · stock al avisar ${fmtQ(p.stockAlAvisar)}${p.proveedor ? ` · ${e(p.proveedor)}` : ''}${p.referencia ? ` · Ref. ${e(p.referencia)}` : ''}</div>
        ${p.nota ? `<div class="inv-nota">«${e(p.nota)}»</div>` : ''}
        ${p.estado === 'pedido' ? `<div class="muted sm">Pedido el ${fechaHora(p.pedidoEn)} por ${e(p.pedidoPor?.nombre || '')}</div>` : ''}
        ${p.estado === 'recibido' ? `<div class="muted sm">Recibido ${fmtQ(p.cantidadRecibida)} ${e(p.unidad)} el ${fechaHora(p.recibidoEn)} por ${e(p.recibidoPor?.nombre || '')}</div>` : ''}
        ${p.estado === 'cancelado' ? `<div class="muted sm">Cancelado${p.motivoCancelacion ? ': ' + e(p.motivoCancelacion) : ''}</div>` : ''}</div>
      <div class="inv-ped-a">
        ${p.estado === 'pendiente' && puedeGestionar ? `<button class="btn btn-primary btn-sm" data-act="marcarPedido" data-id="${e(p.id)}">${icon('check', 14)} Pedido hecho</button>` : ''}
        ${['pendiente', 'pedido'].includes(p.estado) ? `<button class="btn btn-ghost btn-sm" data-act="recibir" data-id="${e(p.id)}">${icon('box', 14)} Recibido</button>` : ''}
        ${['pendiente', 'pedido'].includes(p.estado) && puedeGestionar ? `<button class="btn btn-ghost btn-sm" data-act="cancelarPedido" data-id="${e(p.id)}">${icon('x', 14)} Cancelar</button>` : ''}
      </div></div>`;
    const sec = (t, sub, l, vacioTxt) => `<section class="card"><div class="card-h"><div><h3>${t} <span class="muted">(${l.length})</span></h3><p>${sub}</p></div></div>
      <div class="card-b">${l.length ? `<div class="inv-peds">${l.map(tarjeta).join('')}</div>` : `<p class="muted sm">${vacioTxt}</p>`}</div></section>`;
    this.body(sec('Pendientes de pedir', 'Avisos de los operarios: el supervisor los tramita con el proveedor', grupos.pendiente, 'No hay avisos pendientes.')
      + sec('Pedidos en curso', 'Pedidos realizados a la espera de recibir el material', grupos.pedido, 'No hay pedidos en curso.')
      + sec('Cerrados', 'Últimos recibidos y cancelados', grupos.cerrado, 'Aún no hay pedidos cerrados.'));
  }

  // ── Movimientos ─────────────────────────────────────────────
  renderMovimientos({ items, filtros, verAlmacen, nombreAlmacen }) {
    const opt = (v, t, sel) => `<option value="${e(v)}" ${v === sel ? 'selected' : ''}>${e(t)}</option>`;
    this.body(`<section class="card"><div class="card-h"><div><h3>Movimientos</h3><p>Últimos ${items.length} movimientos de stock</p></div>
        <div class="r cal-filtros"><select class="select" data-f="tipo" aria-label="Tipo">${opt('', 'Todos los tipos', filtros.tipo)}${Object.entries(TIPOS_MOV).map(([k, v]) => opt(k, v.texto, filtros.tipo)).join('')}</select></div></div>
      <div class="card-b flush">${items.length ? this.tablaMov(items, { verAlmacen, nombreAlmacen }) : vacio('log', 'Sin movimientos')}</div></section>`);
  }

  tablaMov(items, { verAlmacen = false, sinArticulo = false, nombreAlmacen = () => '' } = {}) {
    return `<div class="table-wrap"><table class="t"><thead><tr><th>Fecha</th><th>Tipo</th>${sinArticulo ? '' : '<th>Artículo</th>'}${verAlmacen ? '<th>Almacén</th>' : ''}<th class="num">Cantidad</th><th class="num">Stock</th><th>Motivo</th><th>Usuario</th></tr></thead><tbody>
      ${items.map((m) => { const t = TIPOS_MOV[m.tipo] || TIPOS_MOV.ajuste; return `<tr ${sinArticulo ? '' : `data-ficha="${e(m.articuloId)}" class="click"`}>
        <td class="nowrap sm">${fechaHora(m.en)}</td><td>${tag(t.texto, t.clase, true)}</td>${sinArticulo ? '' : `<td><b>${e(m.nombre)}</b></td>`}${verAlmacen ? `<td class="sm">${e(nombreAlmacen(m.almacen))}</td>` : ''}
        <td class="num ${m.cantidad > 0 ? 'c-ok' : m.cantidad < 0 ? 'c-warn' : 'muted'}">${m.cantidad ? (m.cantidad > 0 ? '+' : '−') + fmtQ(Math.abs(m.cantidad)) + ' ' + e(m.unidad || '') : '—'}</td>
        <td class="num">${fmtQ(m.stockFinal)}</td><td class="sm">${e(m.motivo || '')}</td><td class="sm">${e(m.por?.nombre || '')}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  // ── Ficha ───────────────────────────────────────────────────
  fichaHtml({ a, almNombre, puedeGestionar }) {
    const kv = (t, v) => `<dt>${t}</dt><dd>${v}</dd>`;
    return `<div class="ficha-cal">
      <div class="ficha-top"><span class="inv-q big ${a.est.clase}">${fmtQ(a.cantidad)} <small>${e(a.unidad || '')}</small></span>${tag(a.est.texto, a.est.clase)}
        ${a.cad && a.cad.k !== 'ok' ? tag(a.cad.texto, a.cad.clase) : ''}${a.ped ? tag(ESTADOS_PEDIDO[a.ped.estado].texto, ESTADOS_PEDIDO[a.ped.estado].clase) : ''}</div>
      <dl class="kv kv-2">
        ${kv('Almacén', e(almNombre))}${kv('Categoría', e(a.categoria || '—'))}
        ${kv('Mínimo de alerta', `${fmtQ(a.minimo)} ${e(a.unidad || '')}`)}${kv('Ubicación', e(a.ubicacion || '—'))}
        ${kv('Proveedor', e(a.proveedor || '—'))}${kv('Referencia', e(a.referencia || '—'))}
        ${kv('Caducidad', a.caducidad ? fechaCorta(a.caducidad) : '—')}${kv('Lote', e(a.lote || '—'))}
        ${a.notas ? kv('Notas', e(a.notas)) : ''}
      </dl>
      <div class="ficha-acc" style="border:0;padding:0">
        <button class="btn btn-ghost btn-sm" data-fa="salida">${icon('minus', 14)} Salida</button>
        <button class="btn btn-ghost btn-sm" data-fa="entrada">${icon('plus', 14)} Entrada</button>
        <button class="btn btn-ghost btn-sm" data-fa="recuento">${icon('check', 14)} Recuento</button>
        <button class="btn btn-ghost btn-sm" data-fa="pedir">${icon('bell', 14)} Pedir</button>
        ${puedeGestionar ? `<button class="btn btn-ghost btn-sm" data-fa="editar">${icon('edit', 14)} Editar</button><button class="btn btn-ghost btn-sm c-bad" data-fa="baja">${icon('trash', 14)} Dar de baja</button>` : ''}
      </div>
      <h4 class="ficha-h">Historial</h4><div data-hist><div class="skeleton" style="height:120px"></div></div></div>`;
  }
}
