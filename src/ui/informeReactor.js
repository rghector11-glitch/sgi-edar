import { escapeHtml as e, num, fechaCorta } from '../utils/format.js';
import { METRICAS } from '../views/ReactorView.js';
import { consejoPurga, RANGOS, rangoEdad, rangoDe, estadoRango } from '../models/reactor/calculos.js';
import { graficaImagen } from './graficaInforme.js';
import { rellenarHuecos } from '../utils/series.js';

/** Gráficas del informe del reactor, en este orden. */
const GRAFICAS_INFORME = [
  { k: 'q', color: '#2f6fd0' },
  { k: 'mlss', color: '#0e9f8e' },
  { k: 'edad', color: '#7a4fd1' },
  { k: 'fm', color: '#c77700' },
];

/** Pinta un HTML en #print-area y abre el diálogo de impresión (o «Guardar como PDF»). */
export function imprimirHtml(html, titulo) {
  let area = document.getElementById('print-area');
  if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
  area.innerHTML = html;
  document.body.classList.add('printing');
  const t = document.title;
  document.title = titulo;
  const fin = () => { document.body.classList.remove('printing'); document.title = t; window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin);
  const imgs = [...area.querySelectorAll('img')];
  Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))).then(() => {
    try { window.print(); } catch { /* bloqueado */ }
    setTimeout(fin, 1500);
  });
}

/** Informe del reactor biológico: periodo, medias, día seleccionado y gráfica. */
export function imprimirInformeReactor({ linea, inst, lista, res, idx, instalacion, appName, autor }) {
  const media = (k) => { const v = res.map((r) => r[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const rango = (k) => { const v = res.map((r) => r[k]).filter((x) => x != null); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const x = lista[idx], r = res[idx];
  const consejo = consejoPurga(r);
  const ahora = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  const labels = lista.map((d) => fechaCorta(d.fecha));
  const graficas = GRAFICAS_INFORME.map(({ k, color }) => {
    const m = METRICAS.find((x) => x.k === k);
    const rg = rangoDe(k, inst);
    const serie = rellenarHuecos(res.map((r) => r[k]));
    const hay = serie.data.some((v) => v != null) && lista.length > 1;
    const nivelR = (v) => { const e = rg ? estadoRango(v, rg) : null; return e === 'ok' ? null : e; };
    const lineasR = rg?.rmin != null ? [{ value: rg.rmin, label: `Alarma < ${num(rg.rmin, m.dec)}`, color: '#8f1d2c', abajo: true }, { value: rg.rmax, label: `Alarma > ${num(rg.rmax, m.dec)}`, color: '#8f1d2c' }] : [];
    return {
      m, rg,
      img: hay ? graficaImagen({ labels, serie, color, unidad: m.u, dec: m.dec, banda: rg ? { min: rg.min, max: rg.max } : null, nivel: nivelR, lineas: lineasR }) : null,
    };
  });
  const html = `<style>
    #print-area{font:10pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}
    @page{size:A4;margin:14mm 12mm}
    #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0e9f8e;padding-bottom:10px;margin-bottom:12px}
    #print-area h1{font-size:17pt;margin:0}#print-area .sub{color:#46566b;font-size:9.5pt}
    #print-area h2{font-size:10pt;text-transform:uppercase;letter-spacing:.06em;color:#0a6c61;margin:14px 0 6px;border-bottom:1px solid #e4e9f0;padding-bottom:3px}
    #print-area table{width:100%;border-collapse:collapse;margin:4px 0 8px}
    #print-area th,#print-area td{border:1px solid #d4dce6;padding:3px 6px;font-size:8.6pt;text-align:right}
    #print-area th{background:#f4f6f9}#print-area td:first-child,#print-area th:first-child{text-align:left}
    #print-area .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    #print-area .kpis div{border:1px solid #d4dce6;border-top:3px solid #0e9f8e;border-radius:4px;padding:4px 8px}
    #print-area .kpis span{display:block;font-size:8pt;color:#7b889a}#print-area .kpis b{font-size:13pt}
    #print-area .box{border-left:3px solid #c77700;background:#fdf3e0;padding:5px 10px;border-radius:4px;margin:6px 0;font-size:9pt}
    #print-area .grs{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px}
    #print-area .gr{border:1px solid #e4e9f0;border-radius:6px;padding:6px 8px;break-inside:avoid}
    #print-area .gr p{margin:0 0 3px;font-size:9pt;font-weight:700;display:flex;justify-content:space-between}
    #print-area .gr p small{font-weight:600;color:#7b889a;font-size:7.8pt}
    #print-area .gr img{width:100%;display:block}
    #print-area .vacio{font-size:8.4pt;color:#7b889a;padding:30px 0;text-align:center;border:1px dashed #d4dce6;border-radius:4px}
    #print-area .ley{font-size:7.8pt;color:#7b889a;margin-top:4px}
    #print-area footer{margin-top:18px;display:flex;justify-content:space-between;font-size:8.5pt;color:#7b889a;border-top:1px solid #e4e9f0;padding-top:6px}
  </style>
  <header><div><h1>Informe del reactor biológico</h1><div class="sub">${e(instalacion || 'EDAR')} · ${e(linea.nombre)} · ${fechaCorta(lista[0].fecha)} – ${fechaCorta(lista.at(-1).fecha)}</div></div>
    <div class="sub" style="text-align:right">Emitido: ${ahora}<br>${e(autor || '')}</div></header>
  <h2>Instalación</h2>
  <table><tr><th>Volumen reactor</th><th>Edad objetivo</th><th>Superficie decantador</th><th>Altura decantador</th></tr>
    <tr><td style="text-align:right">${inst.volumen ? num(inst.volumen, 1) + ' m³' : 'según Excel'}</td><td>${num(inst.edadObjetivo, 1)} d</td><td>${inst.supDec ? num(inst.supDec, 1) + ' m²' : '—'}</td><td>${inst.altDec ? num(inst.altDec, 2) + ' m' : '—'}</td></tr></table>
  <h2>Medias del periodo (${lista.length} días)</h2>
  <div class="kpis">${METRICAS.map((m) => { const v = media(m.k), rg = rango(m.k); return `<div><span>${m.t} (${m.u})</span><b>${v == null ? '—' : num(v, m.dec)}</b>${rg ? `<span>mín ${num(rg[0], m.dec)} · máx ${num(rg[1], m.dec)}</span>` : ''}</div>`; }).join('')}</div>
  <h2>Día ${fechaCorta(x.fecha)}</h2>
  <table><tr>${METRICAS.map((m) => `<th>${m.t}</th>`).join('')}</tr><tr>${METRICAS.map((m) => `<td>${r[m.k] == null ? '—' : num(r[m.k], m.dec)}</td>`).join('')}</tr></table>
  <table><tr><th>Purga actual</th><th>Purga necesaria</th><th>Masa en reactor</th><th>Sólidos purgados</th><th>Recirculación teórica</th></tr>
    <tr><td>${num(r.entradas.Qw)} m³/d</td><td>${num(r.qPurgaNec)} m³/d</td><td>${num(r.M)} kg</td><td>${num(r.salPurga)} kg/d</td><td>${num(r.qRecTeorica)} m³/d</td></tr></table>
  ${consejo ? `<div class="box">${e(consejo.texto)}</div>` : ''}
  <h2>Evolución del periodo</h2>
  <div class="grs">${graficas.map(({ m, rg, img }) => `<div class="gr"><p>${e(m.t)} (${e(m.u)})${rg ? `<small>referencia ${e(rg.txt)}</small>` : ''}</p>${img ? `<img src="${img}" alt="">` : '<div class="vacio">Sin datos suficientes</div>'}</div>`).join('')}</div>
  <p class="ley">Línea continua y puntos: dato del día · discontinua: día sin dato (aproximado) · franja verde: rango sin aviso · líneas granates: límites de alarma roja · punto ámbar: aviso · punto rojo: alarma.</p>
  <h2>Resultados por día</h2>
  <table><thead><tr><th>Fecha</th><th>Q m³/d</th><th>SS reactor</th><th>SS recirc.</th><th>Purga m³/d</th><th>Edad d</th><th>F/M</th><th>Cv</th><th>IR %</th><th>IVF</th></tr></thead><tbody>
  ${lista.map((d, i) => `<tr><td>${fechaCorta(d.fecha)}</td><td>${num(d.d.q)}</td><td>${num(d.d.ssr)}</td><td>${num(d.d.ssrec)}</td><td>${num(d.d.qPur)}</td><td>${num(res[i].edad, 1)}</td><td>${num(res[i].fm, 3)}</td><td>${num(res[i].cv, 2)}</td><td>${num(res[i].ir)}</td><td>${num(res[i].ivf)}</td></tr>`).join('')}
  </tbody></table>
  <footer><span>${e(appName)} · Reactor biológico</span><span>${e(autor || '')}</span></footer>`;
  imprimirHtml(html, `Informe reactor ${linea.nombre}`);
}
