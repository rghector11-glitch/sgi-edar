import { marca } from '../ui/apariencia.js';
import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num, fechaCorta, fechaLarga } from '../utils/format.js';
import { RANGOS, estadoRango, rangoEdad, rangoDe } from '../models/reactor/calculos.js';
import { Chart } from '../ui/charts.js';
import { rellenarHuecos } from '../utils/series.js';
import { vacio } from '../ui/partials.js';

/** Indicadores que se muestran en tarjetas, gráficas y tabla. */
export const METRICAS = [
  { k: 'edad', c: 'Edad', t: 'Edad del fango', u: 'd', dec: 1, ico: 'clock' },
  { k: 'fm', c: 'F/M', t: 'Carga másica F/M', u: 'kgDBO₅/kgSS·d', dec: 3, ico: 'gauge' },
  { k: 'cv', c: 'Cv', t: 'Carga volúmica', u: 'kgDBO₅/m³·d', dec: 2, ico: 'box' },
  { k: 'trh', c: 'TRH', t: 'Tiempo de retención', u: 'h', dec: 1, ico: 'clock' },
  { k: 'ir', c: 'Recirc.', t: 'Recirculación', u: '% de Q', dec: 0, ico: 'route' },
  { k: 'ivf', c: 'IVF', t: 'IVF', u: 'mL/g', dec: 0, ico: 'flask' },
  { k: 'mlss', c: 'MLSS', t: 'SS reactor', u: 'mg/L', dec: 0, ico: 'drop' },
  { k: 'od', c: 'OD', t: 'Oxígeno disuelto', u: 'mg/L', dec: 1, ico: 'wave' },
  { k: 'q', c: 'Caudal', t: 'Caudal de entrada', u: 'm³/d', dec: 0, ico: 'drop' },
];

const SIM = [
  { k: 'q', t: 'Caudal al biológico', u: 'm³/d', step: 10 },
  { k: 'qPur', t: 'Caudal de purga', u: 'm³/d', step: 1 },
  { k: 'qRec', t: 'Caudal de recirculación', u: 'm³/d', step: 10 },
  { k: 'ssr', t: 'SS reactor', u: 'mg/L', step: 50 },
  { k: 'ssrec', t: 'SS recirculación', u: 'mg/L', step: 100 },
  { k: 'dboIn', t: 'DBO₅ entrada', u: 'mg/L', step: 5 },
];

const rango = (k, inst) => rangoDe(k, inst);
/**
 * Barra de zonas: rojo · ámbar · verde · ámbar · rojo, con una marca en el valor.
 * Si el rango no trae bandas rojas propias, se estiman como en estadoRango (½ del ancho a cada lado).
 */
function zonas(v, rg) {
  if (!rg) return '<div class="rx-zona vacia"></div>';
  const ancho = rg.max - rg.min || rg.max || 1;
  const rmin = rg.rmin ?? rg.min - ancho * 0.5;
  const rmax = rg.rmax ?? rg.max + ancho * 0.5;
  const pad = (rmax - rmin) * 0.14;
  const lo = Math.max(rmin >= 0 ? 0 : -Infinity, rmin - pad), hi = rmax + pad;
  const pct = (x) => Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100));
  const seg = (a, b, c) => `<i class="${c}" style="left:${pct(a)}%;width:${pct(b) - pct(a)}%"></i>`;
  const marca = v == null ? '' : `<b class="rx-marca ${estadoRango(v, rg) || ''}" style="left:${pct(v)}%"></b>`;
  return `<div class="rx-zona" aria-hidden="true">${seg(lo, rmin, 'r')}${seg(rmin, rg.min, 'a')}${seg(rg.min, rg.max, 'v')}${seg(rg.max, rmax, 'a')}${seg(rmax, hi, 'r')}${marca}</div>`;
}

const tagEstado = (est) => (est ? `<span class="tag ${est} plain" style="height:18px;font-size:10.5px">${est === 'ok' ? 'en rango' : est === 'warn' ? 'aviso' : 'alarma'}</span>` : '');

export class ReactorView extends View {
  render({ lineas, linea, dias, puedeConfigurar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Reactor biológico</h2><p>Edad del fango, cargas, purgas y decantador con los datos diarios</p></div>
        <div class="actions">
          ${raw(lineas.length > 1 ? `<select class="select" data-linea aria-label="Línea">${lineas.map((l) => `<option value="${e(l.id)}" ${l.id === linea ? 'selected' : ''}>${e(l.nombre)}</option>`).join('')}</select>` : '')}
          <div class="seg">${raw([30, 60, 90].map((d) => `<button data-dias="${d}" class="${d === dias ? 'on' : ''}">${d} d</button>`).join(''))}</div>
          ${raw(puedeConfigurar ? `<button class="btn btn-ghost" data-act="parametros">${icon('settings', 16)} Instalación</button>` : '')}
          <button class="btn btn-ghost" data-act="csv">${raw(icon('download', 16))} CSV</button>
          <button class="btn btn-ghost" data-act="informe">${raw(icon('doc', 16))} Informe</button>
        </div>
      </div>
      <div data-aviso></div>
      <div data-cuerpo class="reactor-body"><div class="skeleton" style="height:300px"></div></div>`;
    this.on('change', '[data-linea]', (ev, s) => this.fire('linea', s.value));
    this.on('click', '[data-dias]', (ev, b) => { this.$$('[data-dias]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('dias', +b.dataset.dias); });
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act, b.dataset.v));
    this.on('change', '[data-dia]', (ev, s) => this.fire('dia', s.value));
    this.on('input', '[data-sim]', (ev, el) => this.fire('sim', el.dataset.sim, el.value, el.type));
    this.on('click', '[data-desglose]', (ev, b) => this.fire('desglose', b.dataset.desglose));
    this.on('click', '[data-met]', (ev, b) => { this.$$('[data-met]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('metrica', b.dataset.met); });
  }

  renderAviso(inst, puedeConfigurar) {
    const falta = [!inst.volumen && 'el volumen del reactor', !inst.supDec && 'la superficie del decantador', !inst.altDec && 'la altura del decantador'].filter(Boolean);
    this.$('[data-aviso]').innerHTML = falta.length
      ? `<div class="status warn"><div class="dot">${icon('settings', 20)}</div><div><b>Faltan datos de la instalación</b><span>Indica ${falta.join(', ')} para completar los cálculos${inst.volumen ? '' : ' (si el Excel trae el volumen del reactor, se usa ese)'}.</span></div>${puedeConfigurar ? `<button class="r btn btn-ghost btn-sm" data-act="parametros">Configurar</button>` : ''}</div>`
      : '';
  }

  renderVacio() {
    this.$('[data-cuerpo]').innerHTML = `<section class="card">${vacio('flask', 'Sin datos del reactor en este periodo', 'Sube el Excel diario con SS reactor, purga y recirculación (Carga de datos).')}<div style="text-align:center;padding-bottom:20px"><a class="btn btn-primary" href="#/carga-datos">${icon('upload', 16)} Ir a Carga de datos</a></div></section>`;
  }

  renderCuerpo({ lista, idx, inst }) {
    const opciones = [...lista].reverse().map((x) => `<option value="${x.fecha}" ${x.fecha === lista[idx].fecha ? 'selected' : ''}>${fechaCorta(x.fecha)}</option>`).join('');
    this.$('[data-cuerpo]').innerHTML = `
      <section class="card">
        <div class="card-h"><div><h3 data-dia-t></h3><p data-dia-sub></p></div>
          <div class="r"><button class="icon-btn" data-act="diaAnt" aria-label="Día anterior">${icon('back', 18)}</button><select class="select" data-dia aria-label="Día">${opciones}</select><button class="icon-btn" data-act="diaSig" aria-label="Día siguiente">${icon('chevron', 18)}</button></div></div>
        <div class="card-b"><div class="grid g-kpi" data-kpis></div></div>
      </section>
      <div class="grid g-2e">
        <section class="card"><div class="card-h"><div><h3>Purga y balance de sólidos</h3><p>Para mantener la edad del fango objetivo (${num(inst.edadObjetivo, 0)} d)</p></div></div><div class="card-b" data-purga></div></section>
        <section class="card"><div class="card-h"><div><h3>Decantador secundario y rendimientos</h3><p>Cargas superficiales, lecho de fangos y eliminación</p></div></div><div class="card-b" data-dec></div></section>
      </div>
      <section class="card">
        <div class="card-h"><div><h3>Simulador: ¿qué pasa si…?</h3><p>Parte de los datos del día. Mueve los valores y mira cómo cambia el proceso (no se guarda nada)</p></div><div class="r"><button class="btn btn-ghost btn-sm" data-act="simReset">${icon('back', 14)} Volver a los datos del día</button></div></div>
        <div class="card-b"><div class="sim-wrap"><div class="sim-in" data-sim-in></div><div data-sim-out></div></div></div>
      </section>
      <section class="card">
        <div class="card-h"><div><h3>Tendencias</h3><p>Valores calculados cada día · banda = rango de referencia · línea discontinua = día sin dato (aproximado)</p></div><div class="r"><div class="seg" data-mets>${METRICAS.filter((m) => m.k !== 'od').map((m, i) => `<button data-met="${m.k}" class="${i === 0 ? 'on' : ''}">${m.c}</button>`).join('')}<button data-met="qpur">Q / Purga</button></div></div></div>
        <div class="card-b"><div class="chart-box"><canvas data-chart></canvas></div></div>
      </section>
      <section class="card">
        <div class="card-h"><div><h3>Resultados por día</h3><p data-tabla-sub></p></div></div>
        <div class="card-b flush"><div class="table-wrap tall" data-tabla></div></div>
      </section>
      <details class="card formulas"><summary>${icon('doc', 16)} Fórmulas aplicadas</summary><div class="card-b">${FORMULAS}</div></details>`;
  }

  renderDia(x, r, inst) {
    this.inst = inst;
    this.$('[data-dia-t]').textContent = `Día ${fechaLarga(x.fecha)}`;
    this.$('[data-dia-sub]').textContent = x.dboDe ? `DBO₅ de entrada del ${fechaCorta(x.dboDe)} (último dato disponible)` : 'Indicadores del proceso';
    this.$('[data-kpis]').innerHTML = METRICAS.map((m) => {
      const v = r[m.k];
      const rg = rango(m.k, inst);
      const est = estadoRango(v, rg);
      const hoy = m.k === 'edad' && r.edadDia != null && Math.abs(r.edadDia - r.edad) > 0.5 ? r.edadDia : null;
      const dRg = m.dec > 1 ? m.dec : m.dec === 1 ? 1 : 0;
      const corto = (x) => Number(x).toLocaleString('es-ES', { maximumFractionDigits: dRg });
      const objetivo = rg ? `${corto(rg.min)}–${corto(rg.max)} ${m.u.split(/[·/ ]/)[0] === '%' ? '%' : ''}`.trim() : '';
      const titulo = [m.t, rg?.txt ? `Rango: ${rg.txt} ${m.u}` : '', m.k === 'edad' ? 'Media móvil de 7 días' : '', hoy != null ? `Solo hoy: ${num(hoy, 1)} d` : '', 'Pulsa para ver cómo se calcula'].filter(Boolean).join('\n');
      return `<button class="card kpi rx-kpi ${est ? 'est-' + est : ''}" data-desglose="${m.k}" title="${e(titulo)}">
        <div class="top"><div class="ico ${est === 'bad' ? 'bad' : est === 'warn' ? 'warn' : ''}">${icon(m.ico, 18)}</div><div class="lbl">${m.t}</div><span class="rx-q">?</span></div>
        <div class="val">${v == null ? '—' : num(v, m.dec)}<small>${v == null ? '' : m.u}</small></div>
        ${zonas(v, rg)}
        <div class="rx-pie">${tagEstado(est)}<span>${objetivo || (m.k === 'q' ? 'dato del día' : '')}</span></div></button>`;
    }).join('');
  }

  renderPurga(r, consejo) {
    const f = (l, v, u, dec = 0, cls = '') => `<div class="kv-row ${cls}"><span>${l}</span><b>${v == null ? '—' : num(v, dec)}</b><em>${u}</em></div>`;
    this.$('[data-purga]').innerHTML = `
      ${consejo ? `<div class="alerta ${consejo.nivel}" style="margin-bottom:12px">${icon(consejo.nivel === 'ok' ? 'check' : 'alert', 16)}<div>${e(consejo.texto)}</div></div>` : ''}
      <div class="kv-list">
        ${f('Purga actual', r.entradas.Qw, 'm³/d')}
        ${f('Purga necesaria', r.qPurgaNec, 'm³/d', 0, 'hl')}
        ${f('Masa de fango en el reactor', r.M, 'kg SS')}
        ${f('Sólidos purgados', r.salPurga, 'kg/d')}
        ${f('Sólidos perdidos con el efluente', r.salEfl, 'kg/d', 1)}
        ${f('Recirculación teórica (balance decantador)', r.qRecTeorica, 'm³/d')}
        ${f('Recirculación actual', r.entradas.Qr, 'm³/d')}
      </div>`;
  }

  renderDecantador(r, inst) {
    const f = (l, k, v, u, dec = 1) => { const est = estadoRango(v, RANGOS[k]); return `<div class="kv-row"><span>${l} ${tagEstado(est)}</span><b>${v == null ? '—' : num(v, dec)}</b><em>${u}</em></div>`; };
    const rend = (l, v) => `<div class="kv-row"><span>${l}</span><b>${v == null ? '—' : num(v, 1)}</b><em>%</em></div>`;
    this.$('[data-dec]').innerHTML = `<div class="kv-list">
      ${f('Carga hidráulica superficial', 'chs', r.chs, 'm/h', 2)}
      ${f('Carga de sólidos', 'css', r.css, 'kgSS/m²·h', 2)}
      ${f('Tiempo de retención', 'trhDec', r.trhDec, 'h', 1)}
      ${f('Lecho de fangos', 'lecho', r.lecho, '% altura', 0)}
      <div class="kv-row"><span>Margen libre sobre el lecho</span><b>${r.margen == null ? '—' : num(r.margen, 2)}</b><em>m</em></div>
      <div class="kv-sep">Rendimientos de eliminación</div>
      ${rend('DBO₅', r.rendDbo)}${rend('DQO', r.rendDqo)}${rend('N total', r.rendNt)}${rend('P total', r.rendPt)}
      </div>${!inst.supDec || !inst.altDec ? '<p class="nota-mini" style="margin-top:8px">Indica la superficie y la altura del decantador en «Instalación» para calcular sus cargas.</p>' : ''}`;
  }

  renderSimEntradas(sim, base) {
    this.$('[data-sim-in]').innerHTML = SIM.map((s) => {
      const b = base[s.k];
      const max = Math.max(10, Math.round((b || 100) * 2.5));
      return `<div class="sim-f"><div class="sim-l"><span>${s.t}</span><span><input type="number" class="input" data-sim="${s.k}" value="${sim[s.k] ?? ''}" step="${s.step}"> <em>${s.u}</em></span></div>
        <input type="range" data-sim="${s.k}" min="0" max="${max}" step="${s.step}" value="${sim[s.k] ?? 0}" aria-label="${s.t}"></div>`;
    }).join('') + `<div class="sim-f"><div class="sim-l"><span>Edad del fango objetivo</span><span><input type="number" class="input" data-sim="objetivo" value="${sim.objetivo}" step="0.5"> <em>d</em></span></div>
      <input type="range" data-sim="objetivo" min="3" max="40" step="0.5" value="${sim.objetivo}" aria-label="Edad objetivo"></div>`;
  }

  syncSim(k, v, desde) {
    this.$$(`[data-sim="${k}"]`).forEach((el) => { if (el.type !== desde) el.value = v; });
  }

  renderSimResultado(real, sim, consejo) {
    const filas = [['Edad del fango (solo el día)', 'edadDia', 'd', 1], ['F/M', 'fm', 'kg/kg·d', 3], ['Carga volúmica', 'cv', 'kg/m³·d', 2], ['TRH', 'trh', 'h', 1], ['Recirculación', 'ir', '%', 0], ['Purga necesaria', 'qPurgaNec', 'm³/d', 0], ['Carga de sólidos decantador', 'css', 'kg/m²·h', 2]];
    this.$('[data-sim-out]').innerHTML = `<table class="t sim-t"><thead><tr><th>Indicador</th><th class="num">Día real</th><th class="num">Simulado</th><th class="num">Cambio</th></tr></thead><tbody>
      ${filas.map(([t, k, u, d]) => {
        const a = real[k], b = sim[k];
        const dif = a != null && b != null ? b - a : null;
        const est = estadoRango(b, rangoDe(k, { ...this.inst, edadObjetivo: sim.entradas.objetivo }));
        return `<tr><td>${t} <span class="muted" style="font-size:11px">${u}</span></td><td class="num">${a == null ? '—' : num(a, d)}</td><td class="num ${est === 'bad' ? 'bad' : est === 'warn' ? 'warn' : ''}"><b>${b == null ? '—' : num(b, d)}</b></td><td class="num">${dif == null || Math.abs(dif) < 10 ** -d ? '' : (dif > 0 ? '▲ ' : '▼ ') + num(Math.abs(dif), d)}</td></tr>`;
      }).join('')}</tbody></table>
      ${consejo ? `<div class="alerta ${consejo.nivel}" style="margin-top:10px">${icon('bell', 16)}<div>${e(consejo.texto)}</div></div>` : ''}`;
  }

  renderGrafica(lista, resultados, metrica, inst) {
    if (metrica === 'qpur') return this.graficaQPurga(lista, resultados);
    const m = METRICAS.find((x) => x.k === metrica);
    const rg = rango(metrica, inst);
    const cv = this.$('[data-chart]');
    this.chart?.destroy();
    const { data: suave, estimado } = rellenarHuecos(resultados.map((r) => r[metrica]));
    const data = suave.map((v) => (v == null ? null : +v.toFixed(m.dec)));
    const banda = (v) => lista.map(() => v);
    this.chart = new Chart(cv, {
      type: 'line',
      data: {
        labels: lista.map((x) => fechaCorta(x.fecha)),
        datasets: [
          { label: m.t, data, borderColor: marca(), backgroundColor: marca(), fill: false, tension: 0.3, spanGaps: true,
            pointRadius: data.map((_, i) => (estimado[i] ? 0 : 2)),
            segment: {
              borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [5, 5] : undefined),
              borderColor: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? marca() + '8c' : undefined),
            } },
          ...(rg && rg.min > 0 ? [{ label: 'mín.', data: banda(rg.min), borderColor: 'rgba(199,119,0,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1.2, fill: false }] : []),
          ...(rg ? [{ label: 'máx.', data: banda(rg.max), borderColor: 'rgba(214,54,61,.6)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1.2, fill: false }] : []),
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } }, y: { beginAtZero: metrica !== 'q', title: { display: true, text: m.u }, ticks: { callback: (v) => num(v, m.dec > 1 ? 2 : m.dec) } } },
        plugins: { tooltip: { filter: (i) => i.datasetIndex === 0, callbacks: { label: (c) => ` ${m.t}: ${num(c.parsed.y, m.dec)} ${m.u}${estimado[c.dataIndex] ? ' (aprox., sin dato ese día)' : ''}` } } },
      },
    });
  }

  /** Caudal de entrada (línea, eje izq.) frente a caudal de purga (barras, eje dcho.). */
  graficaQPurga(lista, resultados) {
    const cv = this.$('[data-chart]');
    this.chart?.destroy();
    const { data: q, estimado } = rellenarHuecos(resultados.map((r) => r.entradas?.Q), { ceroEsHueco: true });
    const pur = resultados.map((r) => (r.entradas?.Qw == null ? null : +r.entradas.Qw));
    const qv = q.map((v) => (v == null ? null : Math.round(v)));
    this.chart = new Chart(cv, {
      data: {
        labels: lista.map((x) => fechaCorta(x.fecha)),
        datasets: [
          { type: 'line', label: 'Caudal de entrada', data: qv, yAxisID: 'y', borderColor: marca(), backgroundColor: marca(), fill: false, tension: 0.3, spanGaps: true, order: 1,
            pointRadius: qv.map((_, i) => (estimado[i] ? 0 : 2)),
            segment: {
              borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [5, 5] : undefined),
              borderColor: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? marca() + '8c' : undefined),
            } },
          { type: 'bar', label: 'Caudal de purga', data: pur, yAxisID: 'y2', backgroundColor: 'rgba(199,119,0,.55)', borderColor: 'rgba(199,119,0,.9)', borderWidth: 1, borderRadius: 3, maxBarThickness: 14, order: 2 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
          y: { beginAtZero: false, position: 'left', title: { display: true, text: 'Entrada m³/d' }, ticks: { callback: (v) => num(v) } },
          y2: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Purga m³/d' }, ticks: { callback: (v) => num(v) } },
        },
        plugins: {
          legend: { display: true },
          tooltip: { callbacks: {
            label: (c) => (c.datasetIndex === 0
              ? ` Entrada: ${num(c.parsed.y)} m³/d${estimado[c.dataIndex] ? ' (aprox., sin dato ese día)' : ''}`
              : ` Purga: ${c.parsed.y == null ? '—' : num(c.parsed.y, 1) + ' m³/d'}`),
            footer: (items) => { const i = items[0]?.dataIndex; const a = qv[i], b = pur[i]; return a && b != null ? `Purga = ${num((b / a) * 100, 2)} % del caudal de entrada` : ''; },
          } },
        },
      },
    });
  }

  imagenGrafica() { try { return this.chart?.toBase64Image('image/png', 1); } catch { return null; } }

  renderTabla(lista, resultados, idx) {
    this.$('[data-tabla-sub]').textContent = `${lista.length} días con datos · pulsa un día para verlo arriba`;
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Fecha</th><th class="num">Q m³/d</th><th class="num">SS reactor</th><th class="num">SS recirc.</th><th class="num">Purga m³/d</th><th class="num">Edad d</th><th class="num">F/M</th><th class="num">Cv</th><th class="num">IR %</th><th class="num">IVF</th></tr></thead><tbody>
      ${[...lista].map((x, i) => [x, resultados[i], i]).reverse().map(([x, r, i]) => `<tr class="click ${i === idx ? 'sel' : ''}" data-act="irDia" data-v="${x.fecha}"><td class="nowrap"><b>${fechaCorta(x.fecha)}</b></td>
        <td class="num">${num(x.d.q)}</td><td class="num">${num(x.d.ssr)}</td><td class="num">${num(x.d.ssrec)}</td><td class="num">${num(x.d.qPur)}</td>
        <td class="num"><b>${num(r.edad, 1)}</b></td><td class="num">${num(r.fm, 3)}</td><td class="num">${num(r.cv, 2)}</td><td class="num">${num(r.ir)}</td><td class="num">${num(r.ivf)}</td></tr>`).join('')}
      </tbody></table>`;
  }

  destroy() { this.chart?.destroy(); super.destroy(); }
}

const FORMULAS = `<dl class="kv ficha formulas-dl">
  <dt>Masa en el reactor</dt><dd>M = SS reactor · V / 1000 (kg)</dd>
  <dt>Edad del fango</dt><dd>EF = M / (Qpurga · SS recirculación + Qsalida · SS efluente) · 1000 (d)</dd>
  <dt>Carga másica F/M</dt><dd>Q · DBO₅ entrada / M / 1000 (kgDBO₅/kgSS·d)</dd>
  <dt>Carga volúmica</dt><dd>Q · DBO₅ entrada / V / 1000 (kgDBO₅/m³·d)</dd>
  <dt>Tiempo de retención</dt><dd>TRH = V / Q · 24 (h)</dd>
  <dt>Recirculación</dt><dd>IR = Qrecirculación / Q · 100 (%) · teórica: Qr = Q · X / (Xr − X)</dd>
  <dt>Purga necesaria</dt><dd>(M / EF objetivo − Qsalida · SS efluente / 1000) · 1000 / SS recirculación (m³/d)</dd>
  <dt>IVF</dt><dd>V30 (mL/L) · 1000 / SS reactor (mg/L) (mL/g)</dd>
  <dt>Decantador</dt><dd>CHS = Q / 24 / S (m/h) · CSS = (Q + Qr) · X / 1000 / 24 / S (kgSS/m²·h) · TRH = S · H / Q · 24 (h)</dd>
  <dt>Datos que faltan</dt><dd>Si un día no tiene DBO₅ de entrada se usa la última de los 7 días anteriores (se indica en el día).</dd></dl>`;
