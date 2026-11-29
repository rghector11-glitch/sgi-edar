import { OBYID, OLD_GEN, IDX_DESC } from './filamentos.js';
import { filamentosDeColumnas } from './identificacion.js';
import { diagnosticoMicrofauna, mensajes } from './microfauna.js';
import { MA_FIELDS } from './macroscopia.js';
import { isoDate } from '../../utils/format.js';

/**
 * Estado del editor de un análisis biológico y conversión a/desde el
 * documento que se guarda en Firestore (colección «biologia»).
 */
export const NCOL = 4;
export const NUM_CABECERA = ['ivf', 'sst', 'edad', 'fm', 'od', 'temp'];

export function estadoVacio(analista = '') {
  const d = new Date();
  return {
    id: null,
    cab: { fecha: isoDate(d), hora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, punto: 'Reactor biológico', analista, ivf: null, sst: null, edad: null, fm: null, od: null, temp: null, obs: '' },
    cols: Array.from({ length: NCOL }, () => ({ obs: { ot: [] }, final: '', ab: '' })),
    indice: null, floculo: null,
    mf: { items: {}, cont: { n: null, gotas: 2 } },
    macro: {},
    fotos: { micro: [], lm: [], esp: [] }, // [{ id?, data }]
  };
}

/** Documento → estado del editor. */
export function estadoDesdeRegistro(r, fotos = []) {
  const s = estadoVacio();
  s.id = r.id;
  s.cab = { ...s.cab, fecha: r.fecha, hora: r.hora || '', punto: r.punto || s.cab.punto, analista: r.analista?.nombre || r.operador || '', obs: r.obs || '' };
  ['ivf', 'sst', 'edad', 'fm', 'od', 'temp'].forEach((k) => (s.cab[k] = r[k] ?? null));
  s.indice = r.indice ?? null;
  s.floculo = r.floculo || null;
  if (r.filamentos?.length) {
    r.filamentos.slice(0, NCOL).forEach((f, i) => { s.cols[i] = { obs: { ot: [], ...f.obs }, final: f.manual ? f.identificacion : '', ab: f.abundancia ?? '' }; });
  } else {
    (r.generos || []).map((g) => OLD_GEN[g]).filter(Boolean).slice(0, NCOL).forEach((id, i) => (s.cols[i].final = id));
  }
  if (r.microfauna) s.mf = { items: { ...(r.microfauna.items || {}) }, cont: { n: null, gotas: 2, ...(r.microfauna.cont || {}) } };
  s.macro = { ...(r.macro?.f || {}) };
  fotos.forEach((f) => (s.fotos[f.seccion] || s.fotos.micro).push({ id: f.id, data: f.data }));
  return s;
}

/** Estado del editor → documento (sin fotos, que van en la subcolección). */
export function registroDesdeEstado(s) {
  const fil = filamentosDeColumnas(s.cols);
  let indice = s.indice;
  if (indice == null) {
    const ab = fil.map((f) => f.abundancia).filter((x) => x != null);
    if (ab.length) indice = Math.max(...ab);
  }
  const dom = fil.slice().sort((a, b) => (b.abundancia ?? -1) - (a.abundancia ?? -1))[0];
  const tr = (v) => (v === '+' ? 'pos' : v === '-' ? 'neg' : 'nd');
  const hayMf = Object.keys(s.mf.items).length || s.mf.cont.n != null;
  const macroF = {};
  MA_FIELDS.forEach((F) => { const v = s.macro[F.k]; if (v != null && v !== '') macroF[F.k] = v; });
  const c = s.cab;
  return {
    fecha: c.fecha, hora: c.hora || '', punto: c.punto || '', analistaNombre: c.analista || '',
    ivf: c.ivf, sst: c.sst, edad: c.edad, fm: c.fm, od: c.od, temp: c.temp,
    indice: indice ?? null, floculo: s.floculo || null,
    filamentos: fil.map((f) => ({ ...f, obs: limpiarObs(f.obs) })),
    generos: [...new Set(fil.map((f) => f.nombre).filter(Boolean))],
    gram: dom ? tr(dom.obs.g) : 'nd', neisser: dom ? tr(dom.obs.nt) : 'nd',
    microfauna: hayMf ? { items: { ...s.mf.items }, cont: { ...s.mf.cont }, diag: diagnosticoMicrofauna(s.mf, { fm: c.fm }) } : null,
    macro: Object.keys(macroF).length ? { f: macroF } : null,
    obs: c.obs || '',
    nFotos: { micro: s.fotos.micro.length, lm: s.fotos.lm.length, esp: s.fotos.esp.length },
  };
}

/** Firestore no admite «undefined»: se quitan claves vacías de las observaciones. */
function limpiarObs(obs) {
  const o = {};
  Object.entries(obs || {}).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) o[k] = v; });
  if (!o.ot) o.ot = [];
  return o;
}

export function hayDatos(s) {
  return s.cols.some((c) => Object.keys(c.obs).some((k) => k !== 'ot' && c.obs[k] != null && c.obs[k] !== '') || c.obs.ot.length || c.final)
    || s.indice != null || Object.keys(s.mf.items).length || Object.keys(s.macro).length
    || s.fotos.micro.length + s.fotos.lm.length + s.fotos.esp.length > 0;
}

/** Alertas de la cabecera (IVF, índice, OD). Devuelve [[nivel, html]] */
export function alertasCabecera(s) {
  const a = [];
  const { ivf, od } = s.cab;
  if (ivf > 200) a.push(['bad', `<b>IVF ${ivf} ml/g: bulking probable.</b> Activa el protocolo urgente.`]);
  else if (ivf > 150) a.push(['warn', `IVF ${ivf} ml/g, por encima del umbral de 150. Vigila el decantador.`]);
  if (s.indice != null && s.indice >= 4) a.push(['bad', `<b>Índice ${s.indice}: acción urgente.</b> Valora la cloración selectiva y aumenta la frecuencia de análisis.`]);
  else if (s.indice === 3) a.push(['warn', '<b>Índice 3: filamentosas moderadas.</b> Revisa F/M, edad de fango y OD.']);
  if (od != null && od <= 0.3) a.push(['warn', 'OD ≤ 0,3 mg/l favorece S. natans, H. hydrossis, M. parvicella, N. limicola y los tipos 1701 y 1863.']);
  return a;
}

/** Alertas del historial (último registro + tendencia). */
export function alertasHistorial(R) {
  const a = [];
  const u = R[0];
  if (!u) return a;
  if (u.indice >= 4) a.push(['bad', `Índice ${u.indice} en el último análisis (${u.fecha}). Acción urgente.`]);
  if (u.ivf > 200) a.push(['bad', `IVF ${u.ivf} ml/g: bulking filamentoso probable.`]);
  else if (u.ivf > 150) a.push(['warn', `IVF ${u.ivf} ml/g, por encima del umbral.`]);
  const md = u.microfauna?.diag;
  if (md) {
    if (md.cal) a.push([md.calLvl === 'g' ? 'ok' : md.calLvl === 'a' ? 'warn' : 'bad', `Microfauna: calidad estimada <b>${md.cal.toLowerCase()}</b> · ${md.riq} taxones de ciliados.`]);
    mensajes(md).filter((m) => m[0] === 'r').forEach((m) => a.push(['bad', m[1]]));
  }
  const c = [...new Set((u.filamentos || []).flatMap((f) => f.causas || []))];
  if (c.length) a.push(['warn', `Causas probables según los filamentos identificados: <b>${c.join(', ')}</b>.`]);
  const h = new Date(); h.setDate(h.getDate() - 7);
  const l7 = R.filter((r) => new Date(r.fecha) >= h && r.indice != null);
  if (l7.length >= 3 && l7[0].indice > l7[l7.length - 1].indice + 1) a.push(['warn', 'Tendencia creciente de filamentosas en los últimos 7 días.']);
  const d = Math.round((Date.now() - new Date(u.fecha + 'T12:00')) / 864e5);
  if (d >= 5) a.push(['warn', `El último análisis es de hace ${d} días. Se recomiendan 1 o 2 por semana.`]);
  return a;
}

/** Filamentos más frecuentes en el historial: [[nombre, n]] */
export function frecuencias(R) {
  const c = {};
  R.forEach((r) => (r.generos || []).forEach((g0) => { const g = OLD_GEN[g0] ? OBYID[OLD_GEN[g0]].n : g0; c[g] = (c[g] || 0) + 1; }));
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8);
}

export { IDX_DESC };
