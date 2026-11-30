/**
 * Motor de cálculo del reactor biológico (fangos activos).
 * Funciones puras: se usan para el día real y para el simulador «qué pasa si».
 *
 * Unidades: Q en m³/d · V en m³ · SS en mg/L (= g/m³) · masas en kg.
 */

/** Rangos de referencia (fangos activos convencionales). */
export const RANGOS = {
  edad: { min: 5, max: 30, u: 'd', txt: 'objetivo ±20 %' },
  fm: { min: 0.1, max: 0.4, u: 'kgDBO₅/kgSS·d', txt: '0,10–0,40' },
  cv: { min: 0.3, max: 1.0, u: 'kgDBO₅/m³·d', txt: '0,3–1,0' },
  trh: { min: 10, max: 60, u: 'h', txt: '10–60 h' },
  ir: { min: 20, max: 150, u: '%', txt: '20–150 %' },
  ivf: { min: 0, max: 150, u: 'mL/g', txt: '< 150 bueno' },
  mlss: { min: 2000, max: 5000, u: 'mg/L', txt: '2.000–5.000' },
  od: { min: 1.5, max: 3, u: 'mg/L', txt: '1,5–3' },
  chs: { min: 0, max: 1.5, u: 'm/h', txt: '< 1,5 m/h' },
  css: { min: 0, max: 6, u: 'kgSS/m²·h', txt: '< 6' },
  trhDec: { min: 1.5, max: 6, u: 'h', txt: '1,5–6 h' },
  lecho: { min: 0, max: 70, u: '%', txt: '< 70 % de la altura' },
};

const n = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const div = (a, b) => (a == null || b == null || b === 0 ? null : a / b);

/** Estado de un valor respecto a su rango: ok · warn (fuera, cerca) · bad (muy fuera) · null */
export function estadoRango(v, r) {
  if (v == null || !r) return null;
  if (v >= r.min && v <= r.max) return 'ok';
  const ancho = r.max - r.min || r.max || 1;
  const fuera = v < r.min ? (r.min - v) / ancho : (v - r.max) / ancho;
  return fuera > 0.5 ? 'bad' : 'warn';
}

/**
 * Calcula todos los indicadores.
 * @param {object} d  datos del día: { q, qSal, qRec, qPur, ssr, ssrec, sse, dboIn, dboEf, dqoIn, dqoEf, ntIn, ntEf, ptIn, ptEf, od, v30, temp, hlf }
 * @param {object} inst parámetros de la instalación: { volumen, edadObjetivo, supDec, altDec }
 */
export function calcular(d, inst) {
  const Q = n(d.q), Qe = n(d.qSal) ?? Q, Qr = n(d.qRec), Qw = n(d.qPur);
  const V = n(inst.volumen) ?? n(d.volumen);
  const X = n(d.ssr), Xr = n(d.ssrec), Xe = n(d.sse) ?? 0;
  const objetivo = n(inst.edadObjetivo) ?? 15;
  const S = n(inst.supDec), H = n(inst.altDec);

  // Masas (kg) y flujos de sólidos (kg/d)
  const M = X != null && V != null ? (X * V) / 1000 : null;
  const salPurga = Qw != null && Xr != null ? (Qw * Xr) / 1000 : null;
  const salEfl = Qe != null ? (Qe * Xe) / 1000 : null;
  const salidas = salPurga != null || salEfl != null ? (salPurga || 0) + (salEfl || 0) : null;
  const edad = div(M, salidas);

  // Cargas
  const dbo = n(d.dboIn);
  const cargaDbo = Q != null && dbo != null ? (Q * dbo) / 1000 : null; // kgDBO/d
  const fm = div(cargaDbo, M);
  const cv = div(cargaDbo, V);
  const trh = Q && V ? (V / Q) * 24 : null;
  const ir = Q && Qr != null ? (Qr / Q) * 100 : null;

  // Purga necesaria para la edad objetivo (purgando desde la recirculación)
  const purgaNecKg = M != null ? Math.max(0, M / objetivo - (salEfl || 0)) : null;
  const qPurgaNec = purgaNecKg != null && Xr ? (purgaNecKg * 1000) / Xr : null;
  // Recirculación teórica por balance en el decantador: Qr = Q·X / (Xr − X)
  const qRecTeorica = Q != null && X != null && Xr != null && Xr > X ? (Q * X) / (Xr - X) : null;

  // Sedimentabilidad
  const ivf = n(d.v30) != null && X ? (n(d.v30) * 1000) / X : null;

  // Rendimientos
  const rend = (a, b) => (n(a) && n(b) != null ? Math.max(0, (1 - n(b) / n(a)) * 100) : null);

  // Decantador secundario
  const chs = Q != null && S ? Q / 24 / S : null;
  const css = Q != null && X != null && S ? ((Q + (Qr || 0)) * X) / 1000 / 24 / S : null;
  const trhDec = Q && S && H ? ((S * H) / Q) * 24 : null;
  const hlf = n(d.hlf);
  const lecho = hlf != null && H ? (hlf / H) * 100 : null;
  const margen = hlf != null && H ? H - hlf : null;

  return {
    entradas: { Q, Qe, Qr, Qw, V, X, Xr, Xe, objetivo, S, H, dbo },
    M, salPurga, salEfl, salidas, edad, cargaDbo, fm, cv, trh, ir,
    purgaNecKg, qPurgaNec, deltaPurga: qPurgaNec != null && Qw != null ? qPurgaNec - Qw : null,
    qRecTeorica, ivf,
    rendDbo: rend(d.dboIn, d.dboEf), rendDqo: rend(d.dqoIn, d.dqoEf), rendNt: rend(d.ntIn, d.ntEf), rendPt: rend(d.ptIn, d.ptEf),
    chs, css, trhDec, lecho, margen,
    od: n(d.od), temp: n(d.temp), mlss: X,
  };
}

/** Rango de la edad del fango centrado en el objetivo (±20 %). */
export const rangoEdad = (objetivo) => ({ ...RANGOS.edad, min: objetivo * 0.8, max: objetivo * 1.2, txt: `objetivo ${objetivo} d ±20 %` });

/** Recomendación de purga en lenguaje llano. */
export function consejoPurga(r) {
  if (r.edad == null || r.qPurgaNec == null || r.entradas.Qw == null) return null;
  const obj = r.entradas.objetivo;
  const d = r.deltaPurga;
  const rel = r.entradas.Qw ? Math.abs(d) / r.entradas.Qw : 1;
  if (rel < 0.1) return { nivel: 'ok', texto: `La purga actual mantiene la edad del fango cerca del objetivo (${obj} d).` };
  if (d > 0) return { nivel: 'warn', texto: `Edad del fango por encima del objetivo: aumenta la purga unos ${Math.round(d)} m³/d (hasta ≈ ${Math.round(r.qPurgaNec)} m³/d) para bajar a ${obj} d.` };
  return { nivel: 'warn', texto: `Edad del fango por debajo del objetivo: reduce la purga unos ${Math.round(-d)} m³/d (hasta ≈ ${Math.round(r.qPurgaNec)} m³/d) para subir a ${obj} d.` };
}
