import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num, fechaCorta } from '../utils/format.js';
import { IDX_DESC, IDX_CLASE } from '../models/bio/filamentos.js';
import { nMacro } from '../models/bio/macroscopia.js';
import { alertaHtml } from './BioAnalisisView.js';
import { vacio } from '../ui/partials.js';
import { Chart } from '../ui/charts.js';

/** Historial de análisis biológicos, tendencia índice/IVF y alertas. */
export class BioHistorialView extends View {
  render({ puedeCrear }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Biología del fango</h2><p>Filamentosos, protozoos y metazoos · bioindicación</p></div>
        <div class="actions">
          <a class="btn btn-ghost" href="#/biologia/guia">${raw(icon('microscope', 16))} Guía de identificación</a>
          <button class="btn btn-ghost" data-act="csv">${raw(icon('download', 16))} CSV</button>
          ${raw(puedeCrear ? `<a class="btn btn-primary" href="#/biologia/analisis/nuevo">${icon('plus', 16)} Nuevo análisis</a>` : '')}
        </div>
      </div>
      <div class="grid g-kpi" data-kpis></div>
      <div class="grid g-2">
        <section class="card">
          <div class="card-h"><div><h3>Índice de filamentosas e IVF</h3><p>Últimos 20 análisis · línea azul discontinua = IVF 150 ml/g</p></div></div>
          <div class="card-b"><div class="chart-box" style="height:260px"><canvas data-chart></canvas></div></div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3>Alertas</h3><p>Según el último análisis y la tendencia</p></div></div>
          <div class="card-b" data-alertas></div>
          <div class="card-h" style="padding-top:0"><div><h3>Filamentos más frecuentes</h3></div></div>
          <div class="card-b" data-freq></div>
        </section>
      </div>
      <section class="card"><div class="card-h"><div><h3>Registros</h3><p data-count></p></div></div><div class="card-b flush" data-lista></div></section>`;
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    this.on('click', '[data-reg]', (ev, b) => this.fire(b.dataset.reg, b.closest('[data-id]').dataset.id));
  }

  renderKpis(R) {
    const u = R[0];
    const ivfs = R.slice(0, 10).map((r) => r.ivf).filter((x) => x != null);
    const k = (ico, cls, lbl, v, sub) => `<div class="card kpi"><div class="top"><div class="ico ${cls}">${icon(ico, 18)}</div><div class="lbl">${lbl}</div></div><div class="val">${v}</div><div class="sub">${sub}</div></div>`;
    this.$('[data-kpis]').innerHTML = [
      k('microscope', u?.indice >= 4 ? 'bad' : u?.indice >= 2 ? 'warn' : '', 'Último índice', u?.indice ?? '—', u?.indice != null ? `${IDX_DESC[u.indice]} · ${fechaCorta(u.fecha)}` : 'Sin análisis'),
      k('gauge', u?.ivf > 200 ? 'bad' : u?.ivf > 150 ? 'warn' : 'info', 'Último IVF', u?.ivf != null ? `${num(u.ivf)}<small>ml/g</small>` : '—', ivfs.length > 1 ? `Media 10 últimos: ${num(ivfs.reduce((a, b) => a + b, 0) / ivfs.length)} ml/g` : 'Índice volumétrico de fangos'),
      k('drop', u?.microfauna?.diag?.calLvl === 'r' ? 'bad' : u?.microfauna?.diag?.calLvl === 'a' ? 'warn' : '', 'Microfauna', u?.microfauna?.diag?.cal ? e(u.microfauna.diag.cal) : '—', u?.microfauna?.diag ? `${u.microfauna.diag.riq} taxones de ciliados` : 'Sin datos en el último análisis'),
      k('clock', '', 'Análisis registrados', R.length, R.length ? `Desde ${fechaCorta(R[R.length - 1].fecha)}` : 'Aún no hay registros'),
    ].join('');
  }

  renderAlertas(alertas) {
    this.$('[data-alertas]').innerHTML = alertas.length ? alertas.map(alertaHtml).join('') : alertaHtml(['ok', 'Sin alertas activas.']);
  }

  renderFrecuencias(f) {
    this.$('[data-freq]').innerHTML = f.length
      ? `<div class="freq">${f.map(([g, n]) => `<span><i style="background:none;height:auto;font-style:italic">${e(g)}</i></span><b class="mono">${n}</b><span style="background:var(--line);border-radius:4px"><i style="width:${Math.round((n / f[0][1]) * 100)}%"></i></span>`).join('')}</div>`
      : '<span class="nota-mini">Aún no hay filamentos registrados.</span>';
  }

  renderLista(R, puede) {
    this.$('[data-count]').textContent = `${R.length} análisis`;
    if (!R.length) { this.$('[data-lista]').innerHTML = vacio('microscope', 'Sin análisis todavía', 'Pulsa «Nuevo análisis» para registrar el primero.'); return; }
    this.$('[data-lista]').innerHTML = R.map((r) => {
      const d = r.microfauna?.diag;
      const nm = nMacro(r.macro?.f);
      const nf = r.nFotos ? (r.nFotos.micro || 0) + (r.nFotos.lm || 0) + (r.nFotos.esp || 0) : 0;
      return `<div class="reg" data-id="${e(r.id)}">
        <div class="h"><b>${fechaCorta(r.fecha)}${r.hora ? ' · ' + e(r.hora) : ''}</b>
          ${r.indice != null ? `<span class="tag ${IDX_CLASE[r.indice]}">Índice ${r.indice} · ${IDX_DESC[r.indice]}</span>` : ''}
          ${r.ivf != null ? `<span class="chip">IVF ${num(r.ivf)} ml/g</span>` : ''}
          <span class="muted" style="font-size:12px">${e(r.punto || '')}</span>
          <span style="margin-left:auto;display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm" data-reg="informe">${icon('doc', 14)} Informe</button>
            ${puede.editar(r) ? `<button class="btn btn-ghost btn-sm" data-reg="abrir">${icon('edit', 14)} Abrir</button>` : ''}
            ${puede.borrar ? `<button class="icon-btn sm" data-reg="borrar" title="Eliminar">${icon('trash', 15)}</button>` : ''}
          </span></div>
        <div class="st"><span>SS reactor <b>${num(r.sst)}</b></span><span>Edad <b>${num(r.edad, 1)}</b> d</span><span>F/M <b>${num(r.fm, 2)}</b></span><span>OD <b>${num(r.od, 1)}</b></span><span>Flóculo <b>${e(r.floculo || '—')}</b></span><span>Analista <b>${e(r.analista?.nombre || r.operador || '—')}</b></span></div>
        <div class="chips">${(r.filamentos || []).filter((f) => f.nombre).map((f) => `<span class="chip"><i>${e(f.nombre)}</i>${f.abundancia != null ? ` · ${f.abundancia}` : ''}${f.confianza != null && !f.manual ? ` · ${Math.round(f.confianza)}%` : ''}</span>`).join('')}
          ${d ? `<span class="chip">${d.n} taxones microfauna${d.cal ? ` · ${e(d.cal.toLowerCase())}` : ''}</span>` : ''}
          ${nm ? `<span class="chip">Macroscopía · ${nm} datos${r.macro.f.v30 != null ? ` · V30 ${num(r.macro.f.v30)} ml` : ''}</span>` : ''}
          ${nf ? `<span class="chip">${icon('microscope', 12)} ${nf} foto${nf === 1 ? '' : 's'}</span>` : ''}</div>
        ${r.obs ? `<p class="nota-mini" style="margin-top:6px;font-style:italic">«${e(r.obs)}»</p>` : ''}
      </div>`;
    }).join('');
  }

  renderTendencia(R) {
    const data = R.filter((r) => r.indice != null || r.ivf != null).slice(0, 20).reverse();
    this.chart?.destroy();
    const cv = this.$('[data-chart]');
    if (data.length < 2) { cv.parentElement.innerHTML = '<div class="empty"><b>Sin tendencia todavía</b><span>Hacen falta al menos 2 análisis.</span></div>'; return; }
    this.chart = new Chart(cv, {
      type: 'line',
      data: {
        labels: data.map((r) => fechaCorta(r.fecha)),
        datasets: [
          { label: 'Índice', data: data.map((r) => r.indice), borderColor: '#c77700', backgroundColor: '#c77700', yAxisID: 'y', tension: 0.3, pointRadius: 3, spanGaps: true },
          { label: 'IVF (ml/g)', data: data.map((r) => r.ivf), borderColor: '#2f6fd0', backgroundColor: '#2f6fd0', borderDash: [5, 3], yAxisID: 'y2', tension: 0.3, pointRadius: 2, spanGaps: true },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10 } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 7, maxRotation: 0 } },
          y: { min: 0, max: 5, ticks: { stepSize: 1 }, title: { display: true, text: 'Índice 0–5' } },
          y2: { position: 'right', beginAtZero: true, suggestedMax: 220, grid: { display: false }, title: { display: true, text: 'IVF ml/g' } },
        },
      },
      plugins: [{
        id: 'ivf150',
        afterDatasetsDraw(ch) {
          const { ctx, chartArea: a, scales } = ch;
          const py = scales.y2.getPixelForValue(150);
          if (py < a.top || py > a.bottom) return;
          ctx.save(); ctx.strokeStyle = 'rgba(47,111,208,.45)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke(); ctx.restore();
        },
      }],
    });
  }

  destroy() { this.chart?.destroy(); super.destroy(); }
}
