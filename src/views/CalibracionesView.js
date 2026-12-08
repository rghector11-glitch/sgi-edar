import { marca } from '../ui/apariencia.js';
import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { kpi, vacio, tag } from '../ui/partials.js';
import { Chart } from '../ui/charts.js';
import { escapeHtml as e, fechaCorta, num, isoDate } from '../utils/format.js';
import { TIPOS_REGISTRO, RESULTADOS, magnitud } from '../models/calibraciones/criterios.js';
import { cfgBalanza } from '../models/calibraciones/balanza.js';

export const PESTANAS = [
  { k: 'resumen', t: 'Resumen', ico: 'panel' },
  { k: 'instrumentos', t: 'Instrumentos', ico: 'target' },
  { k: 'registros', t: 'Registros', ico: 'doc' },
  { k: 'calendario', t: 'Calendario', ico: 'clock' },
  { k: 'criterios', t: 'Criterios', ico: 'shield' },
];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export const tagTipo = (t) => { const x = TIPOS_REGISTRO[t] || TIPOS_REGISTRO.calibracion; return tag(x.corto, x.clase, true); };
export const tagRes = (r) => (r ? tag(RESULTADOS[r].texto, RESULTADOS[r].clase) : '<span class="muted">—</span>');
const pctTxt = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + num(v, 2) + ' %');
export const fmtV = (v) => (v == null || Number.isNaN(+v) ? '—' : (+v).toLocaleString('es-ES', { maximumFractionDigits: 4 }));
export const puntosTxt = (r) => (r.puntos || []).map((p) => `${fmtV(p.patron)} → ${fmtV(p.lectura)}`).join(' · ') || '—';

/** Calibraciones y verificaciones de instrumentos. */
export class CalibracionesView extends View {
  render({ ambitos, ambito, tab, puedeRegistrar, puedeGestionar }) {
    this.ambitos = ambitos;
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Calibraciones</h2><p>Equipos de medición: calibraciones, verificaciones y vencimientos</p></div>
        <div class="actions">
          <select class="select" data-ambito aria-label="Ámbito"><option value="">Todos los ámbitos</option>${raw(ambitos.map((a) => `<option value="${e(a.id)}" ${a.id === ambito ? 'selected' : ''}>${e(a.nombre)}</option>`).join(''))}</select>
          <button class="btn btn-ghost" data-act="excel">${raw(icon('download', 16))} Excel</button>
          ${raw(puedeGestionar ? `<button class="btn btn-ghost" data-act="importar" title="Importar datos del programa anterior">${icon('upload', 16)} Importar</button>` : '')}
          ${raw(puedeGestionar ? `<button class="btn btn-ghost" data-act="nuevoInstrumento">${icon('plus', 16)} Instrumento</button>` : '')}
          ${raw(puedeRegistrar ? `<button class="btn btn-primary" data-act="nuevoRegistro">${icon('check', 16)} Nuevo registro</button>` : '')}
        </div>
      </div>
      <div class="cal-tabs seg">${raw(PESTANAS.map((p) => `<button data-tab="${p.k}" class="${p.k === tab ? 'on' : ''}">${icon(p.ico, 15)} ${p.t}</button>`).join(''))}</div>
      <div class="cal-body" data-body><div class="skeleton" style="height:320px"></div></div>`;

    this.on('change', '[data-ambito]', (ev, s) => this.fire('ambito', s.value));
    this.on('click', '[data-tab]', (ev, b) => { this.$$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('tab', b.dataset.tab); });
    this.on('click', '[data-act]', (ev, b) => { ev.stopPropagation(); this.fire(b.dataset.act, b.dataset.id || b.closest('[data-id]')?.dataset.id, b.dataset.v); });
    this.on('click', '[data-ficha]', (ev, el) => { if (!ev.target.closest('button,a,input,select')) this.fire('ficha', el.dataset.ficha); });
    this.on('input', '[data-q]', (ev, el) => this.fire('filtro', 'q', el.value.trim().toLowerCase()));
    this.on('change', '[data-f]', (ev, el) => this.fire('filtro', el.dataset.f, el.type === 'checkbox' ? el.checked : el.value));
  }

  nombreAmbito(id) { return this.ambitos.find((a) => a.id === id)?.nombre || id || '—'; }
  body(html) { this.$('[data-body]').innerHTML = html; }

  // ── Resumen ─────────────────────────────────────────────────
  renderResumen({ res, pendientes, ultimos, puedeRegistrar }) {
    const k = [
      kpi({ ico: 'target', lbl: 'Instrumentos activos', val: res.total, sub: res.sindatos ? `${res.sindatos} sin registros` : 'todos con historial' }),
      kpi({ ico: 'alert', cls: res.vencidos ? 'bad' : 'ok', lbl: 'Vencidos', val: res.vencidos, sub: res.criticos ? `+ ${res.criticos} vencen en ≤ 3 días` : 'revisión fuera de plazo' }),
      kpi({ ico: 'clock', cls: res.proximos ? 'warn' : 'ok', lbl: 'Próximos 14 días', val: res.proximos + res.criticos, sub: 'revisiones a planificar' }),
      kpi({ ico: 'check', cls: 'ok', lbl: 'Al día', val: res.aldia, sub: res.total ? `${Math.round((res.aldia / res.total) * 100)} % del parque` : '—' }),
      kpi({ ico: 'shield', cls: res.noAptos ? 'bad' : 'ok', lbl: 'No aptos (12 meses)', val: res.noAptos, sub: `${res.registrosAnio} registros en el año` }),
    ].join('');
    const filasPend = pendientes.map((i) => `<tr data-ficha="${e(i.id)}" class="click">
        <td><b class="mono">${e(i.tag)}</b><div class="muted sm">${e(i.descripcion || '')}</div></td>
        <td>${e(this.nombreAmbito(i.ambito))}</td><td>${e(magnitud(i.magnitud).t)}</td>
        <td>${i.est.ultimo ? fechaCorta(i.est.ultimo.fecha) : '—'}</td><td>${i.est.proxima ? fechaCorta(i.est.proxima) : '—'}</td>
        <td>${tag(i.est.venc.texto, i.est.venc.clase)}</td>
        <td class="r">${puedeRegistrar ? `<button class="btn btn-ghost btn-sm" data-act="nuevoRegistro" data-id="${e(i.id)}">${icon('plus', 14)} Registrar</button>` : ''}</td></tr>`).join('');
    this.body(`<div class="grid g-kpi">${k}</div>
      <section class="card"><div class="card-h"><div><h3>Revisiones pendientes</h3><p>Vencidas, sin registros o con vencimiento en los próximos 30 días</p></div></div>
        <div class="card-b flush">${pendientes.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Instrumento</th><th>Ámbito</th><th>Magnitud</th><th>Última</th><th>Próxima</th><th>Estado</th><th></th></tr></thead><tbody>${filasPend}</tbody></table></div>`
        : vacio('check', 'Todo al día', 'No hay revisiones pendientes en los próximos 30 días.')}</div></section>
      <section class="card"><div class="card-h"><div><h3>Últimos registros</h3><p>Calibraciones y verificaciones más recientes</p></div><div class="r"><button class="btn btn-ghost btn-sm" data-act="irTab" data-v="registros">Ver todos ${icon('chevron', 14)}</button></div></div>
        <div class="card-b flush">${ultimos.length ? this.tablaRegistros(ultimos, { compacta: true }) : vacio('doc', 'Aún no hay registros')}</div></section>`);
  }

  // ── Instrumentos ────────────────────────────────────────────
  renderInstrumentos({ items, filtros, puedeRegistrar, puedeGestionar }) {
    const filas = items.map((i) => `<tr data-ficha="${e(i.id)}" class="click ${i.activo === false ? 'baja' : ''}">
        <td><b class="mono">${e(i.tag)}</b>${i.activo === false ? ' ' + tag('Baja', 'mute', true) : ''}<div class="muted sm">${e(i.modelo || '')}</div></td>
        <td>${e(i.descripcion || '—')}<div class="muted sm">${e(i.ubicacion || '')}</div></td>
        <td>${e(magnitud(i.magnitud).t)}<div class="muted sm">${e(i.rango || i.unidad || '')}</div></td>
        <td>${e(this.nombreAmbito(i.ambito))}</td>
        <td class="num">${num(i.frecuencia)} d</td>
        <td>${i.est.ultimo ? `${fechaCorta(i.est.ultimo.fecha)} ${tagTipo(i.est.ultimo.tipo)}` : '—'}</td>
        <td>${i.est.proxima ? fechaCorta(i.est.proxima) : '—'}</td>
        <td>${i.activo === false ? '' : tag(i.est.venc.texto, i.est.venc.clase)}</td>
        <td class="r nowrap">
          ${puedeRegistrar && i.activo !== false ? `<button class="icon-btn sm" data-act="nuevoRegistro" data-id="${e(i.id)}" title="Registrar calibración/verificación">${icon('plus', 15)}</button>` : ''}
          ${puedeGestionar ? `<button class="icon-btn sm" data-act="editarInstrumento" data-id="${e(i.id)}" title="Editar">${icon('edit', 15)}</button>` : ''}
        </td></tr>`).join('');
    this.body(`<section class="card"><div class="card-h"><div><h3>Instrumentos</h3><p>${items.length} equipos · pulsa una fila para ver su ficha e historial</p></div>
        <div class="r cal-filtros"><div class="search">${icon('search', 16)}<input data-q value="${e(filtros.q || '')}" placeholder="Buscar TAG, descripción, ubicación…" aria-label="Buscar"></div>
        <label class="chk-l"><input type="checkbox" data-f="bajas" ${filtros.bajas ? 'checked' : ''}> Ver bajas</label></div></div>
      <div class="card-b flush">${items.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>TAG</th><th>Descripción</th><th>Magnitud</th><th>Ámbito</th><th class="num">Frec.</th><th>Último registro</th><th>Próxima</th><th>Estado</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>`
        : vacio('target', filtros.q ? 'Ningún instrumento coincide' : 'Sin instrumentos', puedeGestionar ? 'Da de alta los equipos con «Instrumento» o impórtalos del programa anterior.' : 'Pide a un supervisor que dé de alta los equipos.')}</div></section>`);
  }

  // ── Registros ───────────────────────────────────────────────
  renderRegistros({ items, filtros, instrumentos, puedeGestionar }) {
    const opt = (v, t, sel) => `<option value="${e(v)}" ${v === sel ? 'selected' : ''}>${e(t)}</option>`;
    this.body(`<section class="card"><div class="card-h"><div><h3>Registros</h3><p>${items.length} calibraciones y verificaciones</p></div>
        <div class="r cal-filtros">
          <select class="select" data-f="instr" aria-label="Instrumento">${opt('', 'Todos los instrumentos', filtros.instr)}${instrumentos.map((i) => opt(i.id, i.tag, filtros.instr)).join('')}</select>
          <select class="select" data-f="tipo" aria-label="Tipo">${opt('', 'Todos los tipos', filtros.tipo)}${Object.entries(TIPOS_REGISTRO).map(([k, v]) => opt(k, v.texto, filtros.tipo)).join('')}</select>
          <select class="select" data-f="res" aria-label="Resultado">${opt('', 'Todos los resultados', filtros.res)}${Object.entries(RESULTADOS).map(([k, v]) => opt(k, v.texto, filtros.res)).join('')}</select>
        </div></div>
      <div class="card-b flush">${items.length ? this.tablaRegistros(items, { puedeBorrar: puedeGestionar }) : vacio('doc', 'Sin registros con estos filtros')}</div></section>`);
  }

  tablaRegistros(items, { compacta = false, puedeBorrar = false, sinTag = false } = {}) {
    return `<div class="table-wrap"><table class="t"><thead><tr><th>Fecha</th>${sinTag ? '' : '<th>Instrumento</th>'}<th>Tipo</th><th>Patrón → lectura</th><th class="num">Desv. máx.</th><th>Resultado</th>${compacta ? '' : '<th>Ajuste / patrón</th>'}<th>Técnico</th><th></th></tr></thead><tbody>
      ${items.map((r) => `<tr data-id="${e(r.id)}" data-ficha="${e(r.instrumentoId)}" class="click">
        <td class="nowrap">${fechaCorta(r.fecha)}</td>${sinTag ? '' : `<td><b class="mono">${e(r.tag)}</b></td>`}<td>${tagTipo(r.tipo)}</td>
        <td class="mono sm">${e(puntosTxt(r))} <span class="muted">${e(r.unidad || '')}</span></td>
        <td class="num ${r.resultado ? 'c-' + r.resultado : ''}"><b>${r.balanza ? (r.balanza.indicacion?.errMaxMg == null ? '—' : num(r.balanza.indicacion.errMaxMg, 2) + ' mg') : pctTxt(r.desvMaxPct)}</b></td><td>${tagRes(r.resultado)}</td>
        ${compacta ? '' : `<td class="sm">${e(r.ajuste || '')}${r.ajuste && r.referencia ? '<br>' : ''}<span class="muted">${e(r.referencia || '')}${r.lote ? ' · lote ' + e(r.lote) : ''}</span></td>`}
        <td class="sm">${e(r.tecnico || r.creadoPor?.nombre || '—')}</td>
        <td class="r nowrap">${r.balanza ? `<button class="icon-btn sm" data-act="hojaBalanza" data-id="${e(r.id)}" title="Ver / imprimir hoja de balanza">${icon('doc', 15)}</button>` : ''}${puedeBorrar ? `<button class="icon-btn sm" data-act="borrarRegistro" data-id="${e(r.id)}" title="Eliminar registro">${icon('trash', 15)}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
  }

  // ── Calendario ──────────────────────────────────────────────
  renderCalendario({ anio, mes, eventos }) {
    const primero = new Date(anio, mes, 1);
    const off = (primero.getDay() + 6) % 7;
    const dim = new Date(anio, mes + 1, 0).getDate();
    const total = Math.ceil((off + dim) / 7) * 7;
    const hoy = isoDate();
    const celdas = [];
    for (let c = 0; c < total; c++) {
      const d = new Date(anio, mes, c - off + 1);
      const iso = isoDate(d);
      const evs = eventos[iso] || [];
      celdas.push(`<div class="cal-d ${d.getMonth() !== mes ? 'otro' : ''} ${iso === hoy ? 'hoy' : ''}"><span class="n">${d.getDate()}</span>
        ${evs.slice(0, 4).map((x) => `<button class="cal-ev ${x.cls}" data-ficha="${e(x.id)}" title="${e(x.titulo)}">${e(x.tag)}</button>`).join('')}
        ${evs.length > 4 ? `<span class="muted sm">+${evs.length - 4}</span>` : ''}</div>`);
    }
    this.body(`<section class="card"><div class="card-h"><div><h3>${MESES[mes]} ${anio}</h3><p>Registros realizados y revisiones programadas</p></div>
        <div class="r"><button class="icon-btn" data-act="mes" data-v="-1" aria-label="Mes anterior">${icon('back', 18)}</button>
        <button class="btn btn-ghost btn-sm" data-act="mes" data-v="0">Hoy</button>
        <button class="icon-btn" data-act="mes" data-v="1" aria-label="Mes siguiente">${icon('chevron', 18)}</button></div></div>
      <div class="card-b"><div class="cal-leyenda"><span class="cal-ev cal">Calibración</span><span class="cal-ev ver">Verificación</span><span class="cal-ev prog">Programada</span><span class="cal-ev venc">Vencida</span></div>
        <div class="cal-grid">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => `<div class="cal-dow">${x}</div>`).join('')}${celdas.join('')}</div></div></section>`);
  }

  // ── Criterios ───────────────────────────────────────────────
  renderCriterios({ umbrales, items, puedeGestionar }) {
    const caja = (cls, t, v, s) => `<div class="crit ${cls}"><span>${t}</span><b>${v}</b><small>${s}</small></div>`;
    this.body(`<section class="card"><div class="card-h"><div><h3>Criterio global de aceptación</h3><p>Se aplica a los instrumentos que no tienen umbral propio en su ficha</p></div>
        ${puedeGestionar ? `<div class="r"><button class="btn btn-ghost btn-sm" data-act="editarUmbrales">${icon('edit', 14)} Editar</button></div>` : ''}</div>
      <div class="card-b"><div class="crit-grid">
        ${caja('ok', 'Apto', `≤ ${num(umbrales.ok, 2)} %`, RESULTADOS.ok.largo)}
        ${caja('warn', 'Atención', `${num(umbrales.ok, 2)} – ${num(umbrales.warn, 2)} %`, RESULTADOS.warn.largo)}
        ${caja('bad', 'No apto', `> ${num(umbrales.warn, 2)} %`, RESULTADOS.bad.largo)}</div>
        <div class="crit-nota"><b>¿Cómo se calcula?</b> Desviación = lectura del equipo − valor patrón · Desviación % = desviación / |patrón| × 100.
        El criterio se aplica al valor absoluto. Si un registro tiene varios puntos (p. ej. tampones pH 4, 7 y 10) el resultado es el del <b>peor punto</b>.
        Un umbral propio de instrumento fija el límite verde; el ámbar llega hasta 2,5 veces ese valor.<br>
        <span class="muted">Ejemplo: sonda pH, patrón 7,00 y lectura 7,12 → +0,12 pH = +1,71 % → Apto con el criterio de 2 %.</span></div></div></section>
      <section class="card"><div class="card-h"><div><h3>Criterio por instrumento</h3><p>Umbral propio (ficha del instrumento) o global</p></div></div>
      <div class="card-b flush">${items.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>TAG</th><th>Descripción</th><th>Magnitud</th><th class="num">Apto</th><th class="num">Atención</th><th class="num">No apto</th><th>Fuente</th></tr></thead><tbody>
        ${items.map((i) => `<tr data-ficha="${e(i.id)}" class="click"><td><b class="mono">${e(i.tag)}</b></td><td>${e(i.descripcion || '')}</td><td>${e(magnitud(i.magnitud).t)}</td>
          <td class="num c-ok">≤ ${num(i.umb.ok, 2)} %</td><td class="num c-warn">≤ ${num(i.umb.warn, 2)} %</td><td class="num c-bad">&gt; ${num(i.umb.warn, 2)} %</td>
          <td>${i.umb.propio ? tag('Propio', 'teal', true) : tag('Global', 'mute', true)}</td></tr>`).join('')}</tbody></table></div>` : vacio('shield', 'Sin instrumentos')}</div></section>`);
  }

  // ── Ficha (en ventana) ──────────────────────────────────────
  fichaHtml({ inst, regs, umb, puedeRegistrar, puedeGestionar }) {
    const est = inst.est;
    const kv = (t, v) => `<dt>${t}</dt><dd>${v}</dd>`;
    return `<div class="ficha-cal">
      <div class="ficha-top">${tag(est.venc.texto, inst.activo === false ? 'mute' : est.venc.clase)} ${inst.activo === false ? tag('Dado de baja', 'mute', true) : ''}
        <span class="muted sm">Próxima revisión: <b>${est.proxima ? fechaCorta(est.proxima) : '—'}</b> · cada ${num(inst.frecuencia)} días</span></div>
      <dl class="kv kv-2">
        ${kv('Descripción', e(inst.descripcion || '—'))}${kv('Ámbito', e(this.nombreAmbito(inst.ambito)))}
        ${kv('Magnitud', `${e(magnitud(inst.magnitud).t)} ${inst.unidad ? `(${e(inst.unidad)})` : ''}`)}${kv('Rango', e(inst.rango || '—'))}
        ${kv('Ubicación', e(inst.ubicacion || '—'))}${kv('Fabricante / modelo', e(inst.modelo || '—'))}
        ${kv('Nº de serie', e(inst.nSerie || '—'))}${inst.magnitud === 'masa'
          ? kv('Balanza', `Max ${num(cfgBalanza(inst).max, 4)} g · d = ${num(cfgBalanza(inst).d, 5)} g · pesas clase ${e(cfgBalanza(inst).clasePesas || '—')}`) + kv('Criterio', `EMT ± ${num(cfgBalanza(inst).tolEmt, 3)} mg · excentricidad ${num(cfgBalanza(inst).tolExc, 3)} mg · s ≤ ${num(cfgBalanza(inst).tolRep, 3)} mg`)
          : kv('Criterio', `Apto ≤ ${num(umb.ok, 2)} % · No apto &gt; ${num(umb.warn, 2)} % <span class="muted">(${umb.propio ? 'propio' : 'global'})</span>`)}
        ${inst.notas ? kv('Notas', e(inst.notas)) : ''}
      </dl>
      ${regs.filter((r) => r.desvMaxPct != null).length > 1 ? '<div class="chart-box" style="height:200px"><canvas data-ficha-chart></canvas></div>' : ''}
      <h4 class="ficha-h">Historial (${regs.length})</h4>
      ${regs.length ? this.tablaRegistros(regs, { sinTag: true, puedeBorrar: puedeGestionar }) : vacio('doc', 'Sin registros', 'Registra la primera calibración o verificación.')}
      <div class="ficha-acc">
        ${puedeRegistrar && inst.activo !== false ? `<button class="btn btn-primary btn-sm" data-fa="registrar">${icon('plus', 14)} Registrar</button>` : ''}
        <button class="btn btn-ghost btn-sm" data-fa="imprimir">${icon('doc', 14)} Imprimir ficha</button>
        ${puedeGestionar ? `<button class="btn btn-ghost btn-sm" data-fa="editar">${icon('edit', 14)} Editar</button>
          <button class="btn btn-ghost btn-sm" data-fa="baja">${icon(inst.activo === false ? 'check' : 'x', 14)} ${inst.activo === false ? 'Reactivar' : 'Dar de baja'}</button>
          <button class="btn btn-ghost btn-sm c-bad" data-fa="borrar">${icon('trash', 14)} Eliminar</button>` : ''}
      </div></div>`;
  }

  /** Balanzas: error máximo de indicación (mg) frente a la tolerancia ± EMT. */
  graficaBalanza(canvas, regs) {
    const rs = [...regs].filter((r) => r.balanza?.indicacion?.errMaxMg != null).reverse();
    const tol = rs.length ? rs[rs.length - 1].balanza.cfg?.tolEmt : null;
    return new Chart(canvas, {
      type: 'line',
      data: {
        labels: rs.map((r) => fechaCorta(r.fecha)),
        datasets: [
          { label: 'Error máx. (mg)', data: rs.map((r) => r.balanza.indicacion.errMaxMg), borderColor: marca(), pointBackgroundColor: rs.map((r) => (r.resultado === 'bad' ? '#d6363d' : '#0e9f8e')), pointRadius: 4, tension: 0.2 },
          ...(tol != null ? [{ label: 'EMT', data: rs.map(() => tol), borderColor: 'rgba(214,54,61,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1 }] : []),
        ],
      },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { filter: (i) => i.datasetIndex === 0 } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, title: { display: true, text: 'error máx. mg' } } } },
    });
  }

  /** Gráfica de deriva: desviación % de cada registro con las bandas del criterio. */
  graficaFicha(canvas, regs, umb) {
    if (!canvas) return null;
    if (regs.some((r) => r.balanza)) return this.graficaBalanza(canvas, regs);
    const rs = [...regs].filter((r) => r.desvMaxPct != null).reverse();
    const banda = (v) => rs.map(() => v);
    return new Chart(canvas, {
      type: 'line',
      data: {
        labels: rs.map((r) => fechaCorta(r.fecha)),
        datasets: [
          { label: 'Desviación %', data: rs.map((r) => r.desvMaxPct), borderColor: marca(), pointBackgroundColor: rs.map((r) => (r.resultado === 'bad' ? '#d6363d' : r.resultado === 'warn' ? '#c77700' : '#0e9f8e')), pointRadius: 4, tension: 0.2 },
          { label: 'Apto', data: banda(umb.ok), borderColor: 'rgba(199,119,0,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1 },
          { label: '', data: banda(-umb.ok), borderColor: 'rgba(199,119,0,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1 },
          { label: 'No apto', data: banda(umb.warn), borderColor: 'rgba(214,54,61,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1 },
          { label: '', data: banda(-umb.warn), borderColor: 'rgba(214,54,61,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1 },
        ],
      },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { filter: (i) => i.datasetIndex === 0 } }, scales: { x: { grid: { display: false } }, y: { title: { display: true, text: 'desv. %' } } } },
    });
  }
}
