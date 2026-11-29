import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { estadoTag, tag, vacio } from '../ui/partials.js';
import { lineChart } from '../ui/charts.js';
import { num, pct, fechaCorta, escapeHtml as e } from '../utils/format.js';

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
          ${raw(puedeCrear ? `<button class="btn btn-primary" data-act="nueva">${icon('plus', 16)} Nueva analítica</button>` : '')}
        </div>
      </div>
      <div class="grid g-kpi" data-resumen></div>
      <section class="card">
        <div class="card-h"><div><h3 data-chart-t>Evolución</h3><p>Concentración de salida y límite legal</p></div><div class="r"><div class="seg" data-params></div></div></div>
        <div class="card-b"><div class="chart-box"><canvas data-chart></canvas></div></div>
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

  renderChart(param, filas) {
    const asc = [...filas].reverse();
    this.$('[data-chart-t]').textContent = `Evolución · ${param.nombre}`;
    this.chart?.destroy();
    this.chart = lineChart(this.$('[data-chart]'), {
      labels: asc.map((a) => fechaCorta(a.fecha)),
      datasets: [
        { label: 'Salida', data: asc.map((a) => a.salida?.[param.id] ?? null), borderColor: '#0e9f8e', backgroundColor: 'rgba(14,159,142,.10)', fill: true, spanGaps: true,
          pointRadius: asc.map((a) => ((a.salida?.[param.id] ?? 0) > param.limite ? 4 : 0)), pointBackgroundColor: '#d6363d' },
      ],
      yMax: param.limite * 1.3, yTitle: param.unidad, limite: { value: param.limite, label: `Límite ${num(param.limite, param.decimales)}` },
    });
  }

  renderTabla({ filas, params, puede, total }) {
    this.$('[data-count]').textContent = `${filas.length} de ${total} registros`;
    if (!filas.length) { this.$('[data-tabla]').innerHTML = vacio('flask', 'Sin analíticas', 'No hay registros para este filtro.'); return; }
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Fecha</th>
      ${params.map((p) => `<th class="num">${e(p.nombre)}</th>`).join('')}<th>Estado</th><th>Validación</th><th></th></tr></thead><tbody>
      ${filas.map(({ a, ev }) => `<tr class="click" data-id="${e(a.id)}"><td class="nowrap"><b>${fechaCorta(a.fecha)}</b></td>
        ${params.map((p) => { const x = ev.parametros.find((q) => q.id === p.id); const c = x?.estado === 'incumple' ? 'bad' : x?.estado === 'vigilar' ? 'warn' : ''; return `<td class="num ${c}">${num(x?.salida, p.decimales)}</td>`; }).join('')}
        <td>${estadoTag(ev.estado)}</td>
        <td>${a.validado ? tag('Validada', 'ok') : tag('Pendiente', 'mute')}</td>
        <td class="acts">
          ${puede.validar && !a.validado ? `<button class="btn btn-ghost btn-sm" data-row-act="validar">${icon('check', 14)} Validar</button>` : ''}
          ${puede.editar(a) ? `<button class="icon-btn sm" data-row-act="editar" title="Editar">${icon('edit', 15)}</button>` : ''}
          ${puede.borrar ? `<button class="icon-btn sm" data-row-act="borrar" title="Borrar">${icon('trash', 15)}</button>` : ''}
        </td></tr>`).join('')}</tbody></table>`;
  }

  destroy() { this.chart?.destroy(); super.destroy(); }
}
