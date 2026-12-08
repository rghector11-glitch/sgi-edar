import { Chart } from './charts.js';
import { imprimirHtml } from './informeReactor.js';
import { rellenarHuecos } from '../utils/series.js';
import { evaluarAnalitica, conformidadSerie } from '../models/calidad.js';
import { escapeHtml as e, num, fechaCorta } from '../utils/format.js';

/**
 * Informe PDF de Control de calidad:
 *  - resumen de KPI por parámetro (conformidad, medias, rendimiento, incumplimientos)
 *  - por cada parámetro: gráfica de concentración de salida y de rendimiento de eliminación
 *  - lista de incumplimientos del periodo
 * Las gráficas se dibujan como imágenes con colores fijos claros (se imprimen bien
 * aunque la app esté en modo oscuro). Los días sin dato van en línea discontinua.
 */

const C = { tinta: '#46566b', rejilla: '#e4e9f0', limite: '#d6363d', conc: '#0e9f8e', rend: '#2f6fd0' };
const val = (v) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; };

/** Dibuja una gráfica fuera de pantalla y devuelve su imagen (PNG en base64). */
function graficaImagen({ labels, serie, color, unidad, dec, limite, malo, yMin, yMax }) {
  const { data, estimado } = serie;
  const canvas = document.createElement('canvas');
  canvas.width = 760; canvas.height = 430;
  const ch = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data, borderColor: color, backgroundColor: color + '1a', fill: true, spanGaps: true, borderWidth: 3, tension: 0.3,
        pointRadius: data.map((v, i) => (estimado[i] || v == null ? 0 : malo(v) ? 6.5 : 3.5)),
        pointBackgroundColor: data.map((v) => (v != null && malo(v) ? C.limite : color)),
        pointBorderColor: data.map((v) => (v != null && malo(v) ? C.limite : color)),
        segment: {
          borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [8, 7] : undefined),
          borderColor: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? color + '99' : undefined),
        },
      }],
    },
    options: {
      responsive: false, animation: false, devicePixelRatio: 1.6,
      layout: { padding: { top: 6, right: 10 } },
      scales: {
        x: { grid: { display: false }, border: { color: C.rejilla }, ticks: { color: C.tinta, maxTicksLimit: 6, maxRotation: 0, font: { size: 19 } } },
        y: {
          beginAtZero: yMin == null, min: yMin ?? undefined, suggestedMax: yMax, max: unidad === '%' ? 100 : undefined,
          grid: { color: C.rejilla }, border: { display: false },
          ticks: { color: C.tinta, font: { size: 19 }, maxTicksLimit: 6, callback: (v) => num(v, unidad === '%' ? 0 : dec > 1 ? 1 : dec) },
          title: { display: true, text: unidad, color: C.tinta, font: { size: 18 } },
        },
      },
      plugins: { legend: { display: false }, tooltip: { enabled: false }, limite: { value: limite.value, label: limite.label, escala: 1.7 } },
    },
  });
  const url = canvas.toDataURL('image/png');
  ch.destroy();
  return url;
}

export function imprimirInformeCalidad({ instalacion, planta, params, limites, items, dias, autor }) {
  const asc = [...items].reverse().filter((a) => a.fecha <= new Date().toISOString().slice(0, 10));
  const ids = params.map((p) => p.id);
  const conf = conformidadSerie(asc, limites, ids);
  const evals = asc.map((a) => ({ a, ev: evaluarAnalitica(a, limites, ids) }));
  const conDatos = evals.filter((x) => x.ev.estado !== 'sin_dato');
  const conformes = conDatos.filter((x) => x.ev.estado !== 'incumple').length;
  const validadas = asc.filter((a) => a.validado).length;
  const incumplimientos = evals.flatMap(({ a, ev }) => ev.parametros.filter((p) => p.estado === 'incumple').map((p) => ({ fecha: a.fecha, p })));
  const desde = asc[0]?.fecha, hasta = asc.at(-1)?.fecha;
  const labels = asc.map((a) => fechaCorta(a.fecha));
  const ahora = new Date().toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' });

  // Datos por parámetro (medias, extremos y gráficas)
  const bloques = params.map((p) => {
    const c = conf[p.id];
    const sal = asc.map((a) => val(a.salida?.[p.id]));
    const ent = asc.map((a) => val(a.entrada?.[p.id]));
    const rendBruto = asc.map((_, i) => (sal[i] && ent[i] && ent[i] > 0 ? Math.max(0, Math.min(100, (1 - sal[i] / ent[i]) * 100)) : null));
    const reales = (arr) => arr.filter((v) => v != null && v > 0);
    const mediaEnt = reales(ent).length ? reales(ent).reduce((s, v) => s + v, 0) / reales(ent).length : null;
    const maxSal = reales(sal).length ? Math.max(...reales(sal)) : null;
    const minRend = reales(rendBruto).length ? Math.min(...reales(rendBruto)) : null;
    const nInc = incumplimientos.filter((x) => x.p.id === p.id).length;
    const rend = rellenarHuecos(rendBruto);
    const hay = sal.some((v) => v) && asc.length > 1;
    return {
      p, c, mediaEnt, maxSal, minRend, nInc,
      imgConc: hay ? graficaImagen({ labels, serie: rellenarHuecos(sal), color: C.conc, unidad: p.unidad, dec: p.decimales, malo: (v) => v > p.limite, yMax: p.limite * 1.3, limite: { value: p.limite, label: `Límite ${num(p.limite, p.decimales)}` } }) : null,
      imgRend: rend.data.some((v) => v != null) && asc.length > 1 ? graficaImagen({ labels, serie: rend, color: C.rend, unidad: '%', dec: 1, malo: (v) => v < p.reduccionMin, yMin: Math.floor(Math.max(0, Math.min(p.reduccionMin - 15, ...rend.data.filter((v) => v != null)) - 5) / 5) * 5, limite: { value: p.reduccionMin, label: `Mínimo ${num(p.reduccionMin, 0)} %` } }) : null,
    };
  });

  const color = (pctv) => (pctv == null ? '#7b889a' : pctv < 90 ? '#d6363d' : pctv < 100 ? '#c77700' : '#23955a');
  const html = `<style>
    #print-area{font:9.4pt/1.42 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}@page{size:A4;margin:12mm 12mm}
    #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0e9f8e;padding-bottom:8px;margin-bottom:10px}
    #print-area h1{font-size:17pt;margin:0}#print-area .sub{color:#46566b;font-size:9pt}
    #print-area h2{font-size:9.6pt;text-transform:uppercase;letter-spacing:.06em;color:#0b8f80;margin:12px 0 6px;border-bottom:1px solid #e4e9f0;padding-bottom:3px;break-after:avoid}
    #print-area .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    #print-area .kpi{border:1px solid #d4dce6;border-top:3px solid #0e9f8e;border-radius:4px;padding:5px 9px}
    #print-area .kpi span{display:block;font-size:7.6pt;color:#7b889a;text-transform:uppercase;letter-spacing:.04em}#print-area .kpi b{font-size:13pt}#print-area .kpi small{color:#46566b;font-size:8pt}
    #print-area table{width:100%;border-collapse:collapse}
    #print-area th,#print-area td{border:1px solid #d4dce6;padding:3px 6px;font-size:8.4pt;text-align:right}
    #print-area th{background:#f4f6f9;text-align:center}#print-area td:first-child,#print-area th:first-child{text-align:left}
    #print-area .par{break-inside:avoid;margin-top:10px;border:1px solid #e4e9f0;border-radius:6px;padding:8px 10px}
    #print-area .par h3{margin:0 0 4px;font-size:11.5pt;display:flex;justify-content:space-between;align-items:baseline}
    #print-area .par h3 small{font-size:8.4pt;font-weight:600;color:#46566b}
    #print-area .mini{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:6px}
    #print-area .mini div{background:#f4f6f9;border-radius:4px;padding:3px 7px}
    #print-area .mini span{display:block;font-size:7.2pt;color:#7b889a}#print-area .mini b{font-size:10pt}
    #print-area .gr{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    #print-area .gr p{margin:0 0 2px;font-size:8.2pt;font-weight:700;color:#46566b}
    #print-area .gr img{width:100%;display:block}
    #print-area .vacio{font-size:8.4pt;color:#7b889a;padding:20px 0;text-align:center;border:1px dashed #d4dce6;border-radius:4px}
    #print-area .ley{font-size:7.8pt;color:#7b889a;margin-top:4px}
    #print-area .bad{color:#d6363d;font-weight:700}
    #print-area .firmas{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:26px;break-inside:avoid}
    #print-area .firmas div{border-top:1px solid #152132;padding-top:4px;font-size:8.5pt}
    #print-area footer{margin-top:12px;display:flex;justify-content:space-between;font-size:8pt;color:#7b889a;border-top:1px solid #e4e9f0;padding-top:6px}
  </style>
  <header><div><h1>Informe de control de calidad</h1><div class="sub">${e(planta)} · ${desde ? `del ${fechaCorta(desde)} al ${fechaCorta(hasta)}` : 'sin analíticas'} (últimos ${dias} días)</div></div>
    <div class="sub" style="text-align:right">${e(instalacion || '')}<br>Emitido: ${ahora}</div></header>

  <h2>Resumen del periodo</h2>
  <div class="kpis">
    <div class="kpi"><span>Analíticas</span><b>${asc.length}</b> <small>${validadas} validadas</small></div>
    <div class="kpi"><span>Días conformes</span><b style="color:${color(conDatos.length ? (conformes / conDatos.length) * 100 : null)}">${conDatos.length ? num((conformes / conDatos.length) * 100, 0) + ' %' : '—'}</b> <small>${conformes} de ${conDatos.length}</small></div>
    <div class="kpi"><span>Incumplimientos</span><b style="color:${incumplimientos.length ? '#d6363d' : '#23955a'}">${incumplimientos.length}</b> <small>parámetro·día</small></div>
    <div class="kpi"><span>Criterio</span><b>RD 509/1996</b> <small>límite o % de reducción</small></div>
  </div>

  <h2>Indicadores por parámetro</h2>
  <table><thead><tr><th>Parámetro</th><th>n</th><th>% conforme</th><th>Entrada media</th><th>Salida media</th><th>Salida máx.</th><th>Límite</th><th>Rend. medio</th><th>Rend. mín.</th><th>Rend. exigido</th><th>Incumpl.</th></tr></thead>
  <tbody>${bloques.map(({ p, c, mediaEnt, maxSal, minRend, nInc }) => `<tr><td><b>${e(p.nombre)}</b> <small>${e(p.unidad)}</small></td><td>${c.n}</td>
    <td style="color:${color(c.pct)};font-weight:700">${c.pct == null ? '—' : num(c.pct, 0) + ' %'}</td><td>${num(mediaEnt, p.decimales)}</td><td>${num(c.mediaSalida, p.decimales)}</td>
    <td class="${maxSal != null && maxSal > p.limite ? 'bad' : ''}">${num(maxSal, p.decimales)}</td><td>${num(p.limite, p.decimales)}</td>
    <td>${c.mediaRendimiento == null ? '—' : num(c.mediaRendimiento, 1) + ' %'}</td><td class="${minRend != null && minRend < p.reduccionMin ? 'bad' : ''}">${minRend == null ? '—' : num(minRend, 1) + ' %'}</td>
    <td>${num(p.reduccionMin, 0)} %</td><td class="${nInc ? 'bad' : ''}">${nInc}</td></tr>`).join('')}</tbody></table>

  <h2>Evolución y rendimiento de eliminación por parámetro</h2>
  ${bloques.map(({ p, c, mediaEnt, nInc, imgConc, imgRend }) => `<div class="par">
    <h3>${e(p.nombre)} <small>límite ${num(p.limite, p.decimales)} ${e(p.unidad)} · reducción mínima ${num(p.reduccionMin, 0)} %</small></h3>
    <div class="mini">
      <div><span>Conformidad</span><b style="color:${color(c.pct)}">${c.pct == null ? '—' : num(c.pct, 0) + ' %'}</b></div>
      <div><span>Entrada media</span><b>${num(mediaEnt, p.decimales)}</b></div>
      <div><span>Salida media</span><b>${num(c.mediaSalida, p.decimales)}</b></div>
      <div><span>Rendimiento medio</span><b>${c.mediaRendimiento == null ? '—' : num(c.mediaRendimiento, 1) + ' %'}</b></div>
      <div><span>Incumplimientos</span><b class="${nInc ? 'bad' : ''}">${nInc}</b></div>
    </div>
    <div class="gr">
      <div><p>Concentración de salida (${e(p.unidad)})</p>${imgConc ? `<img src="${imgConc}" alt="">` : '<div class="vacio">Sin datos suficientes</div>'}</div>
      <div><p>Rendimiento de eliminación (%)</p>${imgRend ? `<img src="${imgRend}" alt="">` : '<div class="vacio">Sin entrada y salida el mismo día</div>'}</div>
    </div>
  </div>`).join('')}
  <p class="ley">Línea continua y puntos: dato medido · línea discontinua: día sin dato o a 0 (valor aproximado entre dos medidas) · línea roja: límite de vertido o rendimiento mínimo · punto rojo: fuera de límite.</p>

  <h2>Incumplimientos del periodo</h2>
  ${incumplimientos.length ? `<table><thead><tr><th>Fecha</th><th>Parámetro</th><th>Entrada</th><th>Salida</th><th>Límite</th><th>Rendimiento</th><th>Exigido</th></tr></thead><tbody>
    ${incumplimientos.map(({ fecha, p }) => `<tr><td>${fechaCorta(fecha)}</td><td>${e(p.nombre)}</td><td>${num(p.entrada, p.decimales)}</td><td class="bad">${num(p.salida, p.decimales)}</td><td>${num(p.limite, p.decimales)}</td><td class="bad">${p.rendimiento == null ? '—' : num(p.rendimiento, 1) + ' %'}</td><td>${num(p.reduccionMin, 0)} %</td></tr>`).join('')}</tbody></table>`
    : '<p>Ningún incumplimiento en el periodo: todas las analíticas cumplen la concentración máxima o el porcentaje de reducción exigido.</p>'}

  <div class="firmas"><div>Elaborado por: ${e(autor || '')}</div><div>Revisado / aprobado por:</div></div>
  <footer><span>${e(instalacion || '')} · ${e(planta)} · Control de calidad</span><span>${ahora}</span></footer>`;
  imprimirHtml(html, `Informe de calidad — ${planta}`);
}
