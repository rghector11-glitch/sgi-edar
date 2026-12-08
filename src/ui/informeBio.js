import { IDX_DESC, ORG, CAUSES, PROBLEMAS } from '../models/bio/filamentos.js';
import { MF_GROUPS, MF, AB_LBL, diagnosticoMicrofauna, mensajes } from '../models/bio/microfauna.js';
import { MA_SECS, ivfDesdeV30, factorDilucion } from '../models/bio/macroscopia.js';
import { escapeHtml as e, fechaCorta } from '../utils/format.js';

/**
 * Informe de biología del fango, listo para imprimir o «Guardar como PDF».
 * Se pinta en #print-area y se lanza window.print(): sin ventanas emergentes.
 * @param {object} r      registro (formato registroDesdeEstado + analista)
 * @param {object} fotos  { micro:[{data}], lm:[], esp:[] }
 * @param {object} ctx    { instalacion, appName }
 */
export function imprimirInformeBio(r, fotos, ctx) {
  let area = document.getElementById('print-area');
  if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
  area.innerHTML = informeHtml(r, fotos, ctx);
  document.body.classList.add('printing');
  const titulo = document.title;
  document.title = `Informe biologia ${r.fecha}`;
  const fin = () => { document.body.classList.remove('printing'); document.title = titulo; window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin);
  // Esperar a que carguen las fotos antes de imprimir
  const imgs = [...area.querySelectorAll('img')];
  Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))).then(() => {
    try { window.print(); } catch { /* el navegador lo impide */ }
    setTimeout(fin, 1500);
  });
}

function informeHtml(r, fotos, { instalacion, appName }) {
  const ahora = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  const fil = r.filamentos || [];
  const causas = [...new Set(fil.flatMap((f) => f.causas || []))];
  const analista = r.analista?.nombre || r.analistaNombre || '—';
  const cls = (i) => (i <= 1 ? 'ok' : i <= 3 ? 'warn' : 'bad');
  const n1 = (v, d = 0) => (v == null || v === '' ? '—' : Number(v).toLocaleString('es-ES', { maximumFractionDigits: d }));

  // Filamentosas: solo identificación y bioindicación (sin la descripción morfológica)
  const OB = Object.fromEntries(ORG.map((o) => [o.id, o]));
  const AB = IDX_DESC; // misma escala 0–5 que en pantalla
  const filId = fil.filter((f) => f.nombre);
  const filTab = filId.length ? `<h2>Bacterias filamentosas · bioindicación</h2>
    <table><thead><tr><th style="width:24%">Organismo</th><th style="width:12%">Abundancia</th><th>Qué indica (causas probables)</th><th style="width:16%">Problemas que produce</th><th style="width:11%">IVF típico</th></tr></thead><tbody>
    ${filId.map((f) => { const o = OB[f.identificacion] || {}; const causasF = f.causas?.length ? f.causas : (o.c || []).map((x) => CAUSES[x]); return `<tr>
      <td><b><i>${e(f.nombre)}</i></b>${o.a ? `<br><small>${e(o.a)}</small>` : ''}${f.manual ? '<br><small>asignada por el analista</small>' : f.confianza != null ? `<br><small>coincidencia ${Math.round(f.confianza)} %</small>` : ''}</td>
      <td>${f.abundancia == null ? '—' : `${f.abundancia} · ${AB[f.abundancia] || ''}`}</td>
      <td>${e(causasF.join(', ') || 'Sin causa operacional asociada')}</td>
      <td>${e((o.p || []).map((x) => PROBLEMAS[x]).join(', ') || '—')}</td>
      <td>${e(o.ivf || '—')}</td></tr>`; }).join('')}</tbody></table>
    ${causas.length ? `<div class="box warn"><b>Causas probables de proliferación:</b> ${e(causas.join(', '))}.</div>` : ''}` : '';

  // Macroscopía
  const m = r.macro?.f || {};
  const ivfCalc = ivfDesdeV30(m, r.sst);
  const kpis = [['v30', 'V30', 'ml'], ['v5', 'V5', 'ml'], ['ph', 'pH', ''], ['cond', 'Conductividad', 'µS/cm']].filter(([k]) => m[k] != null && m[k] !== '');
  const filasMa = (S) => S.fields.filter((F) => !F.num && m[F.k]).map((F) => `<tr><td class="l">${F.l}</td><td>${e(m[F.k])}</td></tr>`).join('');
  let nFig = 0;
  const fig = (src, cap) => `<figure><img src="${src}" alt=""><figcaption>Foto ${++nFig} · ${cap}</figcaption></figure>`;
  const fLm = fotos.lm || [], fEsp = fotos.esp || [];
  const r1 = filasMa(MA_SECS[0]), r2 = filasMa(MA_SECS[1]);
  const macro = kpis.length || ivfCalc != null || r1 || r2 || fLm.length || fEsp.length ? `<h2>Descripción macroscópica</h2>
    ${kpis.length || ivfCalc != null ? `<div class="kpis">${kpis.map(([k, l, u]) => `<div><span>${l}</span><b>${n1(m[k], 2)}</b><em>${u}</em></div>`).join('')}${ivfCalc != null ? `<div><span>IVF (V30/SS reactor)${factorDilucion(m.dil) > 1 ? ' · dil. ' + e(m.dil) : ''}</span><b>${ivfCalc}</b><em>ml/g</em></div>` : ''}</div>` : ''}
    ${r1 || fLm.length ? `<h3>Licor mezcla · ensayo de decantación (V30)</h3>${r1 ? `<table><tbody>${r1}</tbody></table>` : ''}${fLm.length ? `<div class="figs">${fLm.map((f) => fig(f.data, 'licor mezcla / V30')).join('')}</div>` : ''}` : ''}
    ${r2 || fEsp.length ? `<h3>Espumas en probeta y reactores</h3>${r2 ? `<table><tbody>${r2}</tbody></table>` : ''}${fEsp.length ? `<div class="figs">${fEsp.map((f) => fig(f.data, 'espumas / reactores')).join('')}</div>` : ''}` : ''}` : '';

  // Microfauna
  const mf = r.microfauna;
  let micro = '';
  if (mf && Object.keys(mf.items || {}).length) {
    const d = mf.diag || diagnosticoMicrofauna(mf, { fm: r.fm });
    const LV = { g: 'ok', a: 'warn', r: 'bad', i: 'info' };
    micro = `<h2>Protozoos y metazoos (bioindicación)</h2>
      <p class="resumen">${d?.cal ? `<span class="badge ${LV[d.calLvl]}">Calidad estimada: ${e(d.cal)}</span>` : ''} Taxones de ciliados: <b>${d ? d.riq : '—'}</b>${d?.indml != null ? ` · Ciliados: <b>${d.indml.toLocaleString('es-ES')} ind/ml</b>` : ''}</p>
      <table><thead><tr><th style="width:20%">Grupo</th><th style="width:34%">Organismos observados<br><small>+ escaso · ++ frecuente · +++ abundante · D dominante</small></th><th>Qué indica</th></tr></thead><tbody>
      ${MF_GROUPS.map((G) => { const t = MF.filter((x) => x.g === G.id && mf.items[x.id] > 0); return t.length ? `<tr><td class="l">${G.n}</td><td>${t.map((x) => `${e(x.n)} <b>${AB_LBL[mf.items[x.id]]}</b>`).join(' · ')}</td><td>${e(G.bio || '')}</td></tr>` : ''; }).join('')}</tbody></table>
      ${d ? mensajes(d).map(([l, t]) => `<div class="box ${LV[l]}">${e(t)}</div>`).join('') : ''}`;
  }

  const fMic = fotos.micro || [];
  const indiceBox = r.indice != null ? `<div class="indice"><span class="badge big ${cls(r.indice)}">${r.indice} / 5 · ${IDX_DESC[r.indice]}</span>
    <div class="box ${cls(r.indice)}">${r.indice >= 4 ? 'Acción correctora urgente. Valorar cloración selectiva en recirculación.' : r.indice === 3 ? 'Filamentosas moderadas. Se recomienda intervención operacional.' : 'Nivel bajo o aceptable. Mantener vigilancia.'}</div></div>` : '';

  return `<style>
    #print-area{font:10.5pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}
    @page{size:A4;margin:14mm 12mm}
    #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #print-area header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;padding-bottom:10px;border-bottom:3px solid #0e9f8e;margin-bottom:14px}
    #print-area header h1{font-size:17pt;margin:0;font-weight:800}
    #print-area header .sub{color:#46566b;font-size:9.5pt;margin-top:2px}
    #print-area header .meta{text-align:right;font-size:9pt;color:#46566b}
    #print-area h2{font-size:10pt;text-transform:uppercase;letter-spacing:.06em;color:#0a6c61;margin:16px 0 6px;padding-bottom:3px;border-bottom:1px solid #e4e9f0;break-after:avoid}
    #print-area h3{font-size:9.5pt;color:#46566b;margin:10px 0 4px}
    #print-area table{width:100%;border-collapse:collapse;margin:4px 0 8px;break-inside:auto}
    #print-area th,#print-area td{border:1px solid #d4dce6;padding:3px 6px;font-size:8.8pt;text-align:left;vertical-align:top}
    #print-area th{background:#f4f6f9;font-weight:700}
    #print-area td.l{background:#f8fafc;color:#46566b}
    #print-area small{color:#7b889a;font-size:7.8pt;font-weight:400}
    #print-area tr.hl td{background:#ecfaf7}
    #print-area .badge{display:inline-block;padding:3px 10px;border-radius:99px;font-weight:700;font-size:9pt}
    #print-area .badge.big{font-size:12pt;padding:5px 14px}
    #print-area .ok{background:#e6f6ec;color:#17663d;border-color:#23955a}#print-area .warn{background:#fdf3e0;color:#7a4a00;border-color:#c77700}
    #print-area .bad{background:#fdecec;color:#8e1b21;border-color:#d6363d}#print-area .info{background:#e9f1fd;color:#1f4f99;border-color:#2f6fd0}
    #print-area .box{border-left:3px solid;border-radius:4px;padding:5px 10px;margin:5px 0;font-size:9pt}
    #print-area .indice{display:flex;gap:12px;align-items:center}
    #print-area .kpis{display:flex;gap:8px;margin:6px 0}#print-area .kpis div{flex:1;border:1px solid #d4dce6;border-top:3px solid #0e9f8e;border-radius:4px;padding:4px 8px}
    #print-area .kpis span{display:block;font-size:8pt;color:#7b889a}#print-area .kpis b{font-size:14pt}#print-area .kpis em{font-style:normal;font-size:8pt;color:#7b889a;margin-left:3px}
    #print-area .figs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0}
    #print-area figure{margin:0;break-inside:avoid}#print-area figure img{width:100%;aspect-ratio:4/3;object-fit:cover;border:1px solid #d4dce6;border-radius:4px}
    #print-area figcaption{font-size:7.5pt;color:#7b889a;text-align:center}
    #print-area footer{margin-top:22px;display:flex;justify-content:space-between;align-items:flex-end;font-size:8.5pt;color:#7b889a;border-top:1px solid #e4e9f0;padding-top:8px}
    #print-area .firma{text-align:center;color:#152132}#print-area .firma div{width:200px;border-top:1px solid #152132;margin-top:34px;padding-top:3px}
  </style>
  <header>
    <div><h1>Informe de biología del fango activo</h1><div class="sub">${e(instalacion || 'EDAR')} · ${e(r.punto || 'Reactor biológico')}</div></div>
    <div class="meta">Análisis: <b>${fechaCorta(r.fecha)}${r.hora ? ' · ' + e(r.hora) : ''}</b><br>Analista: <b>${e(analista)}</b><br>Emitido: ${ahora}</div>
  </header>
  ${indiceBox ? `<h2>Índice de filamentosas (escala de Jenkins)</h2>${indiceBox}` : ''}
  <h2>Parámetros operacionales</h2>
  <table><thead><tr><th>Parámetro</th><th>Valor</th><th>Unidad</th><th>Parámetro</th><th>Valor</th><th>Unidad</th></tr></thead><tbody>
    <tr><td class="l">IVF</td><td class="${r.ivf > 200 ? 'bad' : r.ivf > 150 ? 'warn' : ''}">${n1(r.ivf)}</td><td>ml/g</td><td class="l">F/M</td><td>${n1(r.fm, 3)}</td><td>kgDBO/kgSS·d</td></tr>
    <tr><td class="l">SS reactor</td><td>${n1(r.sst)}</td><td>mg/l</td><td class="l">OD reactor</td><td>${n1(r.od, 1)}</td><td>mg/l</td></tr>
    <tr><td class="l">Edad de fango</td><td>${n1(r.edad, 1)}</td><td>días</td><td class="l">Temperatura afluente</td><td>${n1(r.temp, 1)}</td><td>°C</td></tr>
    <tr><td class="l">Morfología del flóculo</td><td colspan="5">${e(r.floculo || '—')}</td></tr></tbody></table>
  ${r.ivf > 200 ? '<div class="box bad">IVF superior a 200 ml/g: bulking filamentoso probable.</div>' : r.ivf > 150 ? '<div class="box warn">IVF por encima de 150 ml/g. Vigilar la decantación.</div>' : ''}
  ${macro}${filTab}${micro}
  ${r.obs ? `<h2>Observaciones</h2><p>${e(r.obs)}</p>` : ''}
  ${fMic.length ? `<h2>Fotografías microscópicas</h2><div class="figs">${fMic.map((f) => fig(f.data, 'microscopía')).join('')}</div>` : ''}
  <h2>Referencia de actuación</h2>
  <table><thead><tr><th>Índice</th><th>Descripción</th><th>Acción</th></tr></thead><tbody>
    <tr><td>0–1</td><td>Ausentes / muy escasas</td><td>Sin intervención</td></tr><tr><td>2</td><td>Escasas</td><td>Vigilar tendencia</td></tr>
    <tr><td>3</td><td>Moderadas</td><td>Intervención operacional</td></tr><tr><td>4</td><td>Abundantes</td><td>Acción correctora urgente</td></tr>
    <tr><td>5</td><td>Muy abundantes (bulking)</td><td>Cloración selectiva y revisión del proceso</td></tr></tbody></table>
  <footer><span>${e(appName)} · Biología del fango · ${e(instalacion || '')}</span><div class="firma"><div>${e(analista)}</div></div></footer>`;
}
