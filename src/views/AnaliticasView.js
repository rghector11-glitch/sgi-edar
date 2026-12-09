import { marca } from '../ui/apariencia.js';
import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { estadoTag, tag, vacio } from '../ui/partials.js';
import { lineChart } from '../ui/charts.js';
import { num, pct, fechaCorta, isoDate, escapeHtml as e } from '../utils/format.js';
import { rellenarHuecos } from '../utils/series.js';

const hoy = () => isoDate();

/** Control de calidad: resumen de conformidad, gráfico por parámetro e histórico. */
export class AnaliticasView extends View {
  render({ plantas, planta, dias, puedeCrear }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Control de calidad</h2><p>Analíticas de entrada y salida · RD 509/1996</p></div>
        <div class="actions">
          ${raw(plantas.length > 1 ? `<select class="select" data-planta aria-label="Línea">${plantas.map((p) => `<option value="${e(p.id)}" ${p.id === planta ? 'selected' : ''}>${e(p.nombre)}</option>`).join('')}</select>` : '')}
          <div class="seg">${raw([30, 90, 365].map((d) => `<button data-dias="${d}" class="${d === dias ? 'on' : ''}">${d === 365 ? '1 año' : d + ' d'}</button>`).join(''))}</div>
          <button class="btn btn-ghost" data-act="csv">${raw(icon('download', 16))} CSV</button>
          <button class="btn btn-ghost" data-act="informe">${raw(icon('doc', 16))} Informe PDF</button>
          ${raw(puedeCrear ? `<button class="btn btn-primary" data-act="nueva">${icon('plus', 16)} Nueva analítica</button>` : '')}
        </div>
      </div>
      <div class="grid g-kpi" data-resumen></div>
      <section class="card">
        <div class="card-h"><div><h3 data-chart-t>Evolución</h3><p data-chart-p>Concentración de salida y límite legal</p></div><div class="r"><div class="seg" data-params></div></div></div>
        <div class="card-b">
          <div class="an-charts">
            <div><div class="an-ct"><b>Concentración de salida</b><span data-u1></span></div><div class="chart-box"><canvas data-chart></canvas></div></div>
            <div><div class="an-ct"><b>Rendimiento de eliminación</b><span data-u2></span></div><div class="chart-box"><canvas data-chart-r></canvas></div></div>
          </div>
          <div class="an-leyenda"><span><i class="l"></i> Dato medido</span><span><i class="d"></i> Aproximado (día sin dato o a 0)</span><span><i class="lim"></i> Límite / rendimiento mínimo</span></div>
        </div>
      </section>
      <section class="card">
        <div class="card-h"><div><h3>Histórico de analíticas</h3><p data-count></p></div>
          <div class="r"><div class="seg">${raw(['todas', 'pendientes', 'incumple'].map((f, i) => `<button data-filtro="${f}" class="${i ? '' : 'on'}">${{ todas: 'Todas', pendientes: 'Sin validar', incumple: 'Incumplen' }[f]}</button>`).join(''))}</div></div></div>
        <div class="card-b flush"><div class="table-wrap tall" data-tabla></div></div>
      </section>`;

    this.on('change', '[data-planta]', (ev, s) => this.fire('planta', s.value));
    this.on('click', '[data-dias]', (ev, b) => { this.$$('[data-dias]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('dias', +b.dataset.dias); });
    this.on('click', '[data-param]', (ev, b) => { this.$$('[data-param]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('param', b.dataset.param); });
    this.on('click', '[data-filtro]', (ev, b) => { this.$$('[data-filtro]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('filtro', b.dataset.filtro); });
    this.on('click', '[data-act="nueva"]', () => this.fire('nueva'));
    this.on('click', '[data-act="csv"]', () => this.fire('csv'));
    this.on('click', '[data-act="informe"]', () => this.fire('informe'));
    this.on('click', '[data-row-act]', (ev, b) => { ev.stopPropagation(); this.fire(b.dataset.rowAct, b.closest('tr').dataset.id); });
    this.on('click', 'tr[data-id]', (ev, tr) => this.fire('ver', tr.dataset.id));
  }

  renderResumen(params, conf) {
    this.$('[data-resumen]').innerHTML = params.map((p) => {
      const c = conf[p.id];
      const cls = c.pct === null ? '' : c.pct < 90 ? 'bad' : c.pct < 100 ? 'warn' : '';
      return `<div class="card kpi"><div class="top"><div class="ico ${cls}">${icon('drop', 18)}</div><div class="lbl">${e(p.nombre)}</div></div>
        <div class="val">${c.pct === null ? '—' : num(c.pct, 0)}<small>${c.pct === null ? '' : '% conforme'}</small></div>
        <div class="sub">Media salida <b>${num(c.mediaSalida, p.decimales)}</b> / ${num(p.limite, p.decimales)} ${e(p.unidad)}<br>Rendimiento ${pct(c.mediaRendimiento, 1)} · n = ${c.n}</div></div>`;
    }).join('');
  }

  renderParamTabs(params, actual) {
    this.$('[data-params]').innerHTML = params.map((p) => `<button data-param="${p.id}" class="${p.id === actual ? 'on' : ''}">${e(p.nombre)}</button>`).join('');
  }

  /**
   * Gráficas de concentración y rendimiento del parámetro.
   * Eje = días con analítica (hasta hoy). Los ceros o huecos se aproximan
   * con línea discontinua entre los puntos medidos.
   */
  renderChart(param, filas) {
    const asc = [...filas].reverse().filter((a) => a.fecha <= hoy());
    this.$('[data-chart-t]').textContent = `Evolución · ${param.nombre}`;
    this.$('[data-chart-p]').textContent = asc.length ? `Del ${fechaCorta(asc[0].fecha)} al ${fechaCorta(asc.at(-1).fecha)} · ${asc.length} analíticas` : 'Sin analíticas en el periodo';
    this.$('[data-u1]').textContent = `${param.unidad} · límite ${num(param.limite, param.decimales)}`;
    this.$('[data-u2]').textContent = `% · mínimo ${num(param.reduccionMin, 0)} %`;
    const labels = asc.map((a) => fechaCorta(a.fecha));
    const val = (v) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; };

    const sal = rellenarHuecos(asc.map((a) => val(a.salida?.[param.id])));
    const rendBruto = asc.map((a) => {
      const s = val(a.salida?.[param.id]), en = val(a.entrada?.[param.id]);
      return s && en && en > 0 ? Math.max(0, Math.min(100, (1 - s / en) * 100)) : null;
    });
    const rend = rellenarHuecos(rendBruto);

    this.chart?.destroy();
    this.chartR?.destroy();
    this.chart = this.#grafica('[data-chart]', labels, sal, {
      nombre: 'Salida', unidad: param.unidad, dec: param.decimales, color: marca(),
      malo: (v) => v > param.limite, yMax: param.limite * 1.3,
      limite: { value: param.limite, label: `Límite ${num(param.limite, param.decimales)}`, ...(param.umb?.activo && param.umb.tipo === 'max' ? { aviso: { value: param.umb.a, label: `Aviso ${num(param.umb.a, param.decimales)}` } } : {}) },
    });
    this.chartR = this.#grafica('[data-chart-r]', labels, rend, {
      nombre: 'Rendimiento', unidad: '%', dec: 1, color: '#2f6fd0',
      malo: (v) => v < param.reduccionMin, yMax: 100, yMin: Math.max(0, Math.min(param.reduccionMin - 15, ...rend.data.filter((v) => v != null)) - 5),
      limite: { value: param.reduccionMin, label: `Mínimo ${num(param.reduccionMin, 0)} %`, ...(param.umbRend?.activo && param.umbRend.tipo === 'min' ? { aviso: { value: param.umbRend.a, label: `Aviso ${num(param.umbRend.a, 0)} %` } } : {}) },
    });
  }

  #grafica(sel, labels, { data, estimado }, { nombre, unidad, dec, color, malo, yMax, yMin, limite }) {
    const ch = lineChart(this.$(sel), {
      labels,
      datasets: [{
        label: nombre, data, borderColor: color, backgroundColor: color + '1a', fill: true, spanGaps: true,
        // Puntos: medidos normales, fuera de límite en rojo; aproximados sin punto
        pointRadius: data.map((v, i) => (estimado[i] || v == null ? 0 : malo(v) ? 4.5 : 2.5)),
        pointHoverRadius: 5,
        pointBackgroundColor: data.map((v) => (v != null && malo(v) ? '#d6363d' : color)),
        pointBorderColor: data.map((v) => (v != null && malo(v) ? '#d6363d' : color)),
        segment: {
          borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [5, 5] : undefined),
          borderColor: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? color + '99' : undefined),
        },
      }],
      yMax, yTitle: unidad, limite,
    });
    if (yMin != null) { ch.options.scales.y.beginAtZero = false; ch.options.scales.y.min = Math.floor(yMin / 5) * 5; ch.options.scales.y.max = 100; }
    ch.options.plugins.tooltip.callbacks = {
      label: (c) => ` ${nombre}: ${num(c.parsed.y, dec)} ${unidad}${estimado[c.dataIndex] ? ' (aprox., sin dato ese día)' : ''}`,
    };
    ch.update('none');
    return ch;
  }

  renderTabla({ filas, params, puede, total }) {
    this.$('[data-count]').textContent = `${filas.length} de ${total} registros`;
    if (!filas.length) { this.$('[data-tabla]').innerHTML = vacio('flask', 'Sin analíticas', 'No hay registros para este filtro.'); return; }
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Fecha</th>
      ${params.map((p) => `<th class="num">${e(p.nombre)}</th>`).join('')}<th>Estado</th><th>Validación</th><th></th></tr></thead><tbody>
      ${filas.map(({ a, ev }) => `<tr class="click" data-id="${e(a.id)}"><td class="nowrap"><b>${fechaCorta(a.fecha)}</b></td>
        ${params.map((p) => { const x = ev.parametros.find((q) => q.id === p.id); const c = x?.estado === 'incumple' || x?.estado === 'alarma' ? 'bad' : x?.estado === 'vigilar' ? 'warn' : ''; const por = !x || !c ? '' : x.estado === 'incumple' ? 'Incumple el límite de vertido' : [x.alertaConc && x.alertaConc !== 'ok' ? `salida ${num(x.salida, p.decimales)} ${p.unidad}` : '', x.alertaRend && x.alertaRend !== 'ok' ? `rendimiento ${num(x.rendimiento, 1)} %` : ''].filter(Boolean).join(' y ');
          return `<td class="num ${c}" ${por ? `title="${e((x.estado === 'alarma' ? 'Alarma roja por ' : x.estado === 'vigilar' ? 'Aviso amarillo por ' : '') + por)}"` : ''}>${num(x?.salida, p.decimales)}${x?.alertaRend && x.alertaRend !== 'ok' && x.alertaConc === 'ok' ? '<sup>r</sup>' : ''}</td>`; }).join('')}
        <td>${estadoTag(ev.estado)}</td>
        <td>${a.validado ? tag('Validada', 'ok') : tag('Pendiente', 'mute')}</td>
        <td class="acts">
          ${puede.validar && !a.validado ? `<button class="btn btn-ghost btn-sm" data-row-act="validar">${icon('check', 14)} Validar</button>` : ''}
          ${puede.editar(a) ? `<button class="icon-btn sm" data-row-act="editar" title="Editar">${icon('edit', 15)}</button>` : ''}
          ${puede.borrar ? `<button class="icon-btn sm" data-row-act="borrar" title="Borrar">${icon('trash', 15)}</button>` : ''}
        </td></tr>`).join('')}</tbody></table>`;
  }

  destroy() { this.chart?.destroy(); this.chartR?.destroy(); super.destroy(); }
}
