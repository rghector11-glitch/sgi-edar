import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { barrasParametros, bannerEstado, kpi, tareaItem, vacio } from '../ui/partials.js';
import { lineChart, SERIE_COLORES } from '../ui/charts.js';
import { num, pct, fechaLarga, fechaCorta, isoDate } from '../utils/format.js';

/** Panel de control: estado del efluente, indicadores, tareas y tendencia. */
export class PanelView extends View {
  render({ saludo, nombre, plantas, planta, puedeRegistrar }) {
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
      <section class="card">
        <div class="card-h"><div><h3>Tendencia 30 días</h3><p>Salida como % del límite legal · línea roja = 100 %</p></div><div class="r legend" data-legend></div></div>
        <div class="card-b"><div class="chart-box"><canvas data-chart aria-label="Tendencia de parámetros de salida"></canvas></div></div>
      </section>`;

    this.on('click', '[data-planta]', (e, b) => this.fire('planta', b.dataset.planta));
    this.on('click', '[data-act="nueva"]', () => this.fire('nueva'));
    this.on('click', '[data-act="toggle"]', (e, b) => this.fire('toggleTarea', b.closest('[data-id]').dataset.id));
  }

  setPlanta(id) { this.$$('[data-planta]').forEach((b) => b.classList.toggle('on', b.dataset.planta === id)); }

  renderCalidad({ ultima, evaluacion, planta, serie, conformidad30, rendDQO, rendDBO }) {
    this.$('[data-banner]').innerHTML = bannerEstado(evaluacion, ultima?.fecha, planta.nombre);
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

  #chart({ labels, series }) {
    const cv = this.$('[data-chart]');
    if (!cv) return;
    this.chart?.destroy();
    this.$('[data-legend]').innerHTML = series.map((s, i) => `<span><i style="background:${SERIE_COLORES[i]}"></i>${s.nombre}</span>`).join('');
    this.chart = lineChart(cv, {
      labels: labels.map(fechaCorta),
      datasets: series.map((s, i) => ({
        label: s.nombre, data: s.data, borderColor: SERIE_COLORES[i], backgroundColor: SERIE_COLORES[i], spanGaps: true,
      })),
      yMax: 120, yTitle: '% del límite', limite: { value: 100, label: 'Límite' },
    });
    this.chart.options.plugins.tooltip.callbacks = { label: (c) => ` ${c.dataset.label}: ${num(c.parsed.y, 0)} %` };
  }

  destroy() { this.chart?.destroy(); super.destroy(); }
}
