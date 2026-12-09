import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { barrasParametros, bannerEstado, kpi, tareaItem, vacio } from '../ui/partials.js';
import { lineChart, SERIE_COLORES, Chart } from '../ui/charts.js';
import { num, pct, fechaLarga, fechaCorta, isoDate } from '../utils/format.js';

/** Panel de control: estado del efluente, indicadores, tareas y tendencia. */
export class PanelView extends View {
  render({ saludo, nombre, plantas, planta, puedeRegistrar, periodos, periodo }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>${saludo}, ${nombre.split(' ')[0]}</h2><p>${fechaLarga(isoDate())}</p></div>
        <div class="actions">
          ${raw(plantas.length > 1 ? `<div class="seg" role="tablist">${plantas.map((p) => `<button data-planta="${p.id}" class="${p.id === planta ? 'on' : ''}">${p.nombre}</button>`).join('')}</div>` : '')}
          ${raw(puedeRegistrar ? `<button class="btn btn-primary" data-act="nueva">${icon('plus', 16)} Registrar analítica</button>` : '')}
        </div>
      </div>
      <div data-banner><div class="skeleton" style="height:68px"></div></div>
      <div class="grid g-kpi" data-kpis>${raw('<div class="skeleton" style="height:118px"></div>'.repeat(4))}</div>
      <div class="grid g-2">
        <section class="card">
          <div class="card-h"><div><h3>Efluente · última analítica</h3><p>Concentración de salida frente al límite del RD 509/1996</p></div><a class="r btn btn-ghost btn-sm" href="#/analiticas">Ver histórico ${raw(icon('chevron', 14))}</a></div>
          <div class="card-b flush" data-params></div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3 data-tareas-t>Tareas pendientes</h3><p>Ordenadas por vencimiento</p></div><a class="r btn btn-ghost btn-sm" href="#/tareas">Todas ${raw(icon('chevron', 14))}</a></div>
          <div class="card-b flush"><div class="list" data-tareas></div></div>
        </section>
      </div>
      <div class="pn-sec">
        <div><h3>Caudal y energía</h3><p data-per-sub></p></div>
        <div class="seg" role="tablist" aria-label="Periodo">${raw(periodos.map((p) => `<button data-periodo="${p.k}" class="${p.k === periodo ? 'on' : ''}">${p.t}</button>`).join(''))}</div>
      </div>
      <div class="grid g-2">
        <section class="card">
          <div class="card-h"><div><h3>Caudal de entrada</h3><p data-q-sub>m³/d</p></div><div class="r pn-res" data-q-res></div></div>
          <div class="card-b"><div class="chart-box sm"><canvas data-chart-q aria-label="Caudal de entrada a planta"></canvas></div></div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3>Consumo eléctrico</h3><p data-e-sub>kWh/d</p></div><div class="r pn-res" data-e-res></div></div>
          <div class="card-b"><div class="chart-box sm"><canvas data-chart-e aria-label="Consumo eléctrico de la planta"></canvas></div></div>
        </section>
      </div>
      <section class="card">
        <div class="card-h"><div><h3>Tendencia 30 días</h3><p>Salida como % del límite legal · línea roja = 100 % · los días sin dato se estiman</p></div><div class="r legend" data-legend></div></div>
        <div class="card-b"><div class="chart-box"><canvas data-chart aria-label="Tendencia de parámetros de salida"></canvas></div></div>
      </section>`;

    this.on('click', '[data-planta]', (e, b) => this.fire('planta', b.dataset.planta));
    this.on('click', '[data-periodo]', (e, b) => this.fire('periodo', b.dataset.periodo));
    this.on('click', '[data-act="nueva"]', () => this.fire('nueva'));
    this.on('click', '[data-act="toggle"]', (e, b) => this.fire('toggleTarea', b.closest('[data-id]').dataset.id));
  }

  setPeriodo(p) { this.$$('[data-periodo]').forEach((b) => b.classList.toggle('on', b.dataset.periodo === p)); }

  setPlanta(id) { this.$$('[data-planta]').forEach((b) => b.classList.toggle('on', b.dataset.planta === id)); }

  renderCalidad({ ultimoDia, evaluacion, planta, serie, conformidad30, rendDQO, rendDBO }) {
    this.$('[data-banner]').innerHTML = bannerEstado(evaluacion, ultimoDia, planta.nombre);
    this.$('[data-params]').innerHTML = barrasParametros(evaluacion.parametros);
    this._kpiCalidad = [
      kpi({ ico: 'shield', lbl: 'Conformidad 30 días', val: conformidad30 === null ? '—' : num(conformidad30, 0), unit: conformidad30 === null ? '' : '%', sub: 'Muestras que cumplen todos los parámetros', cls: conformidad30 !== null && conformidad30 < 95 ? 'warn' : '' }),
      kpi({ ico: 'trend', lbl: 'Rendimiento medio', val: rendDQO === null ? '—' : num(rendDQO, 1), unit: rendDQO === null ? '' : '% DQO', sub: rendDBO !== null ? `DBO₅ ${pct(rendDBO, 1)}` : 'Eliminación de materia orgánica', cls: 'info' }),
    ];
    this.#pintarKpis();
    this.#chart(serie);
  }

  renderTareas({ items, titulo, puedeCompletar, pendientes, vencidas, ncAbiertas }) {
    this.$('[data-tareas-t]').textContent = titulo;
    this.$('[data-tareas]').innerHTML = items.length
      ? items.slice(0, 6).map((t) => tareaItem(t, { puedeCompletar: puedeCompletar(t) })).join('')
      : vacio('tasks', 'Todo al día', 'No hay tareas pendientes.');
    this._kpiOps = [
      kpi({ ico: 'tasks', lbl: 'Tareas pendientes', val: pendientes, sub: vencidas ? `<b class="c-bad">${vencidas} vencida(s)</b>` : 'Ninguna vencida', cls: vencidas ? 'bad' : '' }),
      kpi({ ico: 'alert', lbl: 'No conformidades abiertas', val: ncAbiertas, sub: ncAbiertas ? 'Requieren seguimiento' : 'Sin acciones pendientes', cls: ncAbiertas ? 'warn' : '' }),
    ];
    this.#pintarKpis();
  }

  #pintarKpis() {
    if (!this._kpiCalidad || !this._kpiOps) return;
    this.$('[data-kpis]').innerHTML = [...this._kpiCalidad, ...this._kpiOps].join('');
  }

  renderExplotacion({ labels, mensual, desde, hasta, caudal, energia, resumen }) {
    const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const etiqueta = (l) => (l.mes ? `${MESES[+l.k.slice(5, 7) - 1]} ${l.k.slice(2, 4)}` : fechaCorta(l.k));
    const per = desde ? `${fechaCorta(desde)} – ${fechaCorta(hasta)}` : 'Sin datos';
    this.$('[data-per-sub]').textContent = desde ? `Del ${per}${mensual ? ' · media diaria de cada mes' : ' · valores diarios'}` : 'Sin datos de explotación';
    this.$('[data-q-sub]').textContent = mensual ? 'Media diaria por mes · m³/d' : 'Diario · m³/d';
    this.$('[data-e-sub]').textContent = mensual ? 'Media diaria por mes · kWh/d' : 'Diario · kWh/d';
    const res = (pares) => pares.map(([l, v, c]) => `<div><span>${l}</span><b class="${c ? 'c-' + c : ''}" ${c && c !== 'ok' ? `title="${c === 'bad' ? 'Alarma roja' : 'Aviso amarillo'}: consumo específico por encima del umbral de la línea"` : ''}>${v}</b></div>`).join('');
    this.$('[data-q-res]').innerHTML = res([['Media', num(resumen.qMedia, 0)], ['Último', num(resumen.qUlt, 0)]]);
    this.$('[data-e-res]').innerHTML = res([['Media', num(resumen.eMedia, 0)], ['kWh/m³', num(resumen.ratio, 2), resumen.ratioNivel === 'ok' ? '' : resumen.ratioNivel]]);
    const lbs = labels.map(etiqueta);
    const sufijo = mensual ? ' (media del mes)' : '';
    this.chartQ = this.#serieSimple(this.chartQ, '[data-chart-q]', lbs, caudal, { nombre: 'Caudal entrada' + sufijo, unidad: 'm³/d', color: '#2f6fd0', tipo: mensual ? 'bar' : 'line', puntos: labels.length <= 31 });
    this.chartE = this.#serieSimple(this.chartE, '[data-chart-e]', lbs, energia, { nombre: 'Consumo' + sufijo, unidad: 'kWh/d', color: '#c77700', tipo: 'bar' });
  }

  /** Gráfica de una sola serie con los días estimados marcados. */
  #serieSimple(prev, sel, labels, { data, estimado }, { nombre, unidad, color, tipo, puntos = true }) {
    prev?.destroy();
    const cv = this.$(sel);
    if (!cv) return null;
    const hayDatos = data.some((v) => v !== null);
    const box = cv.parentElement;
    box.querySelector('.empty')?.remove();
    cv.style.display = hayDatos ? '' : 'none';
    if (!hayDatos) { box.insertAdjacentHTML('beforeend', vacio(tipo === 'bar' ? 'trend' : 'drop', 'Sin datos', 'Cárgalos desde «Carga de datos» con el Excel diario.')); return null; }
    const claro = color + '55';
    const ch = new Chart(cv, {
      type: tipo,
      data: {
        labels,
        datasets: [{
          label: nombre, data,
          borderColor: color,
          backgroundColor: tipo === 'bar' ? data.map((_, i) => (estimado[i] ? claro : color)) : color + '1f',
          fill: tipo === 'line', borderRadius: 4, maxBarThickness: 18,
          pointRadius: tipo === 'line' && puntos ? data.map((_, i) => (estimado[i] ? 0 : 2)) : 0,
          segment: tipo === 'line' ? { borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [4, 4] : undefined) } : undefined,
        }],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        elements: { line: { tension: 0.35, borderWidth: 2 }, point: { hoverRadius: 4 } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
          y: { beginAtZero: tipo === 'bar', grace: '8%', ticks: { callback: (v) => num(v, 0) } },
        },
        plugins: { tooltip: { callbacks: { label: (c) => ` ${nombre}: ${num(c.parsed.y, 0)} ${unidad}${estimado[c.dataIndex] ? ' (estimado)' : ''}` } } },
      },
    });
    return ch;
  }

  #chart({ labels, series }) {
    const cv = this.$('[data-chart]');
    if (!cv) return;
    this.chart?.destroy();
    this.$('[data-legend]').innerHTML = series.map((s, i) => `<span><i style="background:${SERIE_COLORES[i]}"></i>${s.nombre}</span>`).join('');
    this.chart = lineChart(cv, {
      labels: labels.map(fechaCorta),
      datasets: series.map((s, i) => ({
        label: s.nombre, data: s.data, borderColor: SERIE_COLORES[i], backgroundColor: SERIE_COLORES[i], spanGaps: true,
        segment: { borderDash: (c) => (s.estimado[c.p0DataIndex] && s.estimado[c.p1DataIndex] ? [4, 4] : undefined) },
      })),
      yMax: 120, yTitle: '% del límite', limite: { value: 100, label: 'Límite' },
    });
    this.chart.options.plugins.tooltip.callbacks = { label: (c) => ` ${c.dataset.label}: ${num(c.parsed.y, 0)} %${series[c.datasetIndex].estimado[c.dataIndex] ? ' (estimado)' : ''}` };
  }

  destroy() { this.chart?.destroy(); this.chartQ?.destroy(); this.chartE?.destroy(); super.destroy(); }
}
