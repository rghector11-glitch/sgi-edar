import { imprimirHtml } from './informeReactor.js';
import { escapeHtml as e } from '../utils/format.js';

/**
 * Procedimiento en A4, listo para plastificar o archivar.
 * Si la calculadora tiene datos, se añaden como hoja de registro.
 */
export function imprimirProcedimiento({ p, categoria, calc, valores, resultados, instalacion, autor }) {
  const ahora = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  const c = p.color;
  let n = 0;
  const tabla = (t) => (t ? `<table><tr>${t.cab.map((x) => `<th>${e(x)}</th>`).join('')}</tr>${t.filas.map((f) => `<tr>${f.map((x) => `<td>${e(x)}</td>`).join('')}</tr>`).join('')}</table>` : '');
  const pasos = p.secciones.map((s) => `<h2>${e(s.titulo)}</h2>${s.pasos.map((st) => { n += 1; return `
    <div class="paso"><div class="num">${n}</div><div>
      <div class="fase">${e(st.fase)}</div><b>${e(st.titulo)}</b><p>${e(st.desc)}</p>
      ${tabla(st.tabla)}
      ${st.detalle ? `<div class="det"><b>${e(st.detalle.titulo)}</b>${st.detalle.items ? `<ol>${st.detalle.items.map((i) => `<li>${e(i)}</li>`).join('')}</ol>` : `<p>${e(st.detalle.texto)}</p>`}</div>` : ''}
      ${st.aviso ? `<div class="box ${e(st.aviso.tipo)}">${e(st.aviso.texto)}</div>` : ''}
    </div></div>`; }).join('')}`).join('');

  const hayDatos = calc && Object.values(valores || {}).some((v) => v !== '' && v != null) && resultados?.length;
  const registro = hayDatos ? `<h2>Registro · ${e(calc.titulo)}</h2>
    <table><tr>${calc.campos.map((f) => `<th>${e(f.lbl)}${f.unit ? ` (${e(f.unit)})` : ''}</th>`).join('')}</tr>
      <tr>${calc.campos.map((f) => `<td>${e(f.tipo === 'select' ? (f.opciones.find(([v]) => v === String(valores[f.k]))?.[1] || '') : (valores[f.k] || '—'))}</td>`).join('')}</tr></table>
    <table><tr>${resultados.map((r) => `<th>${e(r.lbl)}</th>`).join('')}</tr><tr>${resultados.map((r) => `<td><b>${e(String(r.val))}</b> ${e(r.unit || '')}</td>`).join('')}</tr></table>` : '';

  const html = `<style>
    #print-area{font:9.6pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}
    @page{size:A4;margin:13mm 12mm}
    #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #print-area header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid ${c};padding-bottom:8px;margin-bottom:10px}
    #print-area h1{font-size:17pt;margin:0}#print-area .sub{color:#46566b;font-size:9pt}
    #print-area h2{font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;color:${c};margin:12px 0 6px;border-bottom:1px solid #e4e9f0;padding-bottom:3px;break-after:avoid}
    #print-area .info{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    #print-area .info div{border:1px solid #d4dce6;border-top:3px solid ${c};border-radius:4px;padding:4px 8px}
    #print-area .info span{display:block;font-size:7.8pt;color:#7b889a}#print-area .info b{font-size:10.5pt}
    #print-area .mat{columns:3;margin:0;padding-left:16px}#print-area .mat li{margin:1px 0}
    #print-area .paso{display:grid;grid-template-columns:24px 1fr;gap:8px;padding:5px 0;border-bottom:1px dashed #e4e9f0;break-inside:avoid}
    #print-area .num{width:22px;height:22px;border-radius:50%;background:${c};color:#fff;font-weight:800;display:grid;place-items:center;font-size:9pt}
    #print-area .fase{font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#7b889a}
    #print-area .paso p{margin:2px 0}
    #print-area .det{background:#f4f6f9;border-left:3px solid ${c};padding:4px 8px;margin:4px 0;border-radius:0 4px 4px 0}
    #print-area .det ol{margin:2px 0;padding-left:18px}
    #print-area table{border-collapse:collapse;margin:4px 0;min-width:50%}
    #print-area th,#print-area td{border:1px solid #d4dce6;padding:2px 8px;font-size:8.6pt;text-align:left}
    #print-area th{background:#f4f6f9}
    #print-area .box{border-left:3px solid #c77700;background:#fdf3e0;padding:4px 10px;border-radius:4px;margin:4px 0}
    #print-area .box.bad{border-color:#d6363d;background:#fdecec}#print-area .box.ok{border-color:#23955a;background:#e6f6ec}
    #print-area .formula{font-family:'JetBrains Mono',monospace;font-size:9pt;margin:3px 0}
    #print-area .formula small{display:block;font-family:Arial,sans-serif;color:#7b889a;font-size:8pt}
    #print-area .res{display:flex;justify-content:space-between;gap:10px;align-items:center;border:1px solid ${c};border-radius:6px;padding:6px 10px}
    #print-area .res b.u{font-size:12pt;color:${c};white-space:nowrap}
    #print-area ul.ck{margin:0;padding-left:16px}
    #print-area footer{margin-top:16px;display:flex;justify-content:space-between;font-size:8pt;color:#7b889a;border-top:1px solid #e4e9f0;padding-top:6px}
  </style>
  <header><div><h1>${e(p.titulo)}</h1><div class="sub">${e(p.subtitulo)}</div></div>
    <div class="sub" style="text-align:right">${e(instalacion || '')}<br>Procedimiento de laboratorio · ${e(categoria)}</div></header>
  <div class="info">${p.info.map((i) => `<div><span>${e(i.lbl)}</span><b>${e(i.val)}</b></div>`).join('')}</div>
  ${p.conceptos ? `<h2>Conceptos</h2><table><tr>${p.conceptos.map((x) => `<th>${e(x.sigla)} · ${e(x.nombre)}</th>`).join('')}</tr><tr>${p.conceptos.map((x) => `<td>${e(x.desc)}</td>`).join('')}</tr></table>` : ''}
  <h2>Materiales y equipos</h2><ul class="mat">${p.materiales.map((m) => `<li>${e(m)}</li>`).join('')}</ul>
  ${pasos}
  ${p.avisos ? p.avisos.map((a) => `<div class="box ${e(a.tipo)}"><b>${e(a.titulo)}</b><ul class="ck">${a.items.map((i) => `<li>${e(i)}</li>`).join('')}</ul></div>`).join('') : ''}
  ${p.formulas ? `<h2>Fórmulas de cálculo</h2>${p.formulas.map((f) => `<div class="formula"><b>${e(f.nombre)}</b> = ${e(f.expr.replace(/^.*?= /, ''))}${f.leyenda ? `<small>${e(f.leyenda)}</small>` : ''}</div>`).join('')}` : ''}
  <h2>Resultado</h2><div class="res"><div><b>${e(p.resultado.titulo)}</b><br>${e(p.resultado.desc)}</div><b class="u">${e(p.resultado.unidad)}</b></div>
  ${registro}
  ${p.calidad?.length ? `<h2>Control de calidad</h2><ul class="ck">${p.calidad.map((t) => `<li>${e(t)}</li>`).join('')}</ul>` : ''}
  ${p.seguridad?.length ? `<h2>Seguridad</h2><ul class="ck">${p.seguridad.map((t) => `<li>${e(t)}</li>`).join('')}</ul>` : ''}
  <footer><span>Impreso: ${ahora}${autor ? ' · ' + e(autor) : ''}</span><span>Copia no controlada si se imprime</span></footer>`;
  imprimirHtml(html, `${p.corto} — procedimiento`);
}
