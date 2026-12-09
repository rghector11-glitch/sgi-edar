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

/**
 * Estado de un valor respecto a su rango: ok · warn (aviso amarillo) · bad (alarma roja) · null.
 * Si el rango trae rmin/rmax (umbrales de la línea), se usan esas bandas; si no, una estimación.
 */
export function estadoRango(v, r) {
  if (v == null || !r) return null;
  if (r.rmin != null && r.rmax != null) return v < r.rmin || v > r.rmax ? 'bad' : v < r.min || v > r.max ? 'warn' : 'ok';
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
    od: n(d.od), temp: n(d.temp), mlss: X, q: Q, v30: n(d.v30),
    edadDia: edad,
  };
}

export const DIAS_MEDIA_EDAD = 7;

/**
 * Edad del fango con la media de los sólidos que salen en los últimos 7 días.
 * La purga suele ser intermitente: un día sin purgar daría una edad «instantánea»
 * de cientos de días. Con la media móvil el valor es estable y comparable.
 * Modifica `res` (lista de resultados en orden cronológico) y la devuelve.
 */
export function aplicarMediaEdad(res, dias = DIAS_MEDIA_EDAD) {
  res.forEach((r, i) => {
    const ventana = res.slice(Math.max(0, i - dias + 1), i + 1).map((x) => x.salidas).filter((v) => v != null && v > 0);
    const media = ventana.length ? ventana.reduce((a, b) => a + b, 0) / ventana.length : null;
    r.salidasMedia = media;
    r.diasMedia = ventana.length;
    r.edad = r.M != null && media ? r.M / media : r.edadDia;
  });
  return res;
}

/**
 * Explicación de un indicador con los números del día, y avisos de datos sospechosos.
 * @returns {{ titulo, formula, pasos: [string], avisos: [string] }}
 */
export function desglose(k, r) {
  const { Q, V, X, Xr, Xe, Qw, Qe, Qr, dbo } = r.entradas;
  const f = (v, dec = 0) => (v == null ? '—' : Number(v).toLocaleString('es-ES', { maximumFractionDigits: dec, minimumFractionDigits: 0 }));
  const avisos = [];
  // Comprobaciones generales de los datos de entrada
  if (V == null) avisos.push('Falta el volumen del reactor: indícalo en «Instalación».');
  if (Q != null && V != null) {
    const h = (V / Q) * 24;
    if (h < 2) avisos.push(`Con Q = ${f(Q)} m³/d y V = ${f(V)} m³ el reactor se vaciaría en ${f(h, 1)} h. ¿El caudal está en m³/d (no en m³/h) y el volumen es el del reactor biológico?`);
    if (h > 240) avisos.push(`Con Q = ${f(Q)} m³/d y V = ${f(V)} m³ el agua estaría ${f(h / 24, 1)} días en el reactor. ¿El caudal está en m³/d (no en m³/h × 24 dos veces) o el volumen tiene un cero de más?`);
  }
  if (X != null && X < 500) avisos.push(`SS reactor = ${f(X)} mg/L es muy bajo para fangos activos (habitual 2.000–5.000).`);
  if (X != null && Xr != null && Xr <= X) avisos.push(`SS recirculación (${f(Xr)}) no es mayor que SS reactor (${f(X)}): revisa los dos valores.`);
  if (dbo != null && dbo > 2000) avisos.push(`DBO₅ de entrada = ${f(dbo)} mg/L es muy alta para agua residual urbana.`);

  const D = {
    edad: {
      titulo: 'Edad del fango',
      formula: 'Edad = masa en el reactor ÷ sólidos que salen al día (media de 7 días)',
      pasos: [
        `Masa = SS reactor × V = ${f(X)} mg/L × ${f(V)} m³ ÷ 1000 = ${f(r.M)} kg`,
        `Sólidos purgados = Q purga × SS recirculación = ${f(Qw)} m³/d × ${f(Xr)} mg/L ÷ 1000 = ${f(r.salPurga)} kg/d`,
        `Sólidos con el efluente = Q salida × SS efluente = ${f(Qe)} m³/d × ${f(Xe, 1)} mg/L ÷ 1000 = ${f(r.salEfl, 1)} kg/d`,
        `Sólidos que salen hoy = ${f(r.salidas)} kg/d · media de ${r.diasMedia || 0} día(s) = ${f(r.salidasMedia)} kg/d`,
        `Edad = ${f(r.M)} ÷ ${f(r.salidasMedia)} = ${f(r.edad, 1)} d   (solo con el día de hoy: ${f(r.edadDia, 1)} d)`,
      ],
    },
    fm: {
      titulo: 'Carga másica F/M',
      formula: 'F/M = kg de DBO₅ que entran al día ÷ kg de fango en el reactor',
      pasos: [
        `Carga DBO₅ = Q × DBO₅ entrada = ${f(Q)} m³/d × ${f(dbo)} mg/L ÷ 1000 = ${f(r.cargaDbo)} kg/d`,
        `Masa = SS reactor × V = ${f(X)} × ${f(V)} ÷ 1000 = ${f(r.M)} kg`,
        `F/M = ${f(r.cargaDbo)} ÷ ${f(r.M)} = ${f(r.fm, 3)} kgDBO₅/kgSS·d`,
      ],
    },
    cv: {
      titulo: 'Carga volúmica',
      formula: 'Cv = kg de DBO₅ que entran al día ÷ volumen del reactor',
      pasos: [
        `Carga DBO₅ = ${f(Q)} m³/d × ${f(dbo)} mg/L ÷ 1000 = ${f(r.cargaDbo)} kg/d`,
        `Cv = ${f(r.cargaDbo)} ÷ ${f(V)} m³ = ${f(r.cv, 2)} kgDBO₅/m³·d`,
      ],
    },
    trh: {
      titulo: 'Tiempo de retención hidráulico',
      formula: 'TRH = volumen ÷ caudal × 24',
      pasos: [`TRH = ${f(V)} m³ ÷ ${f(Q)} m³/d × 24 = ${f(r.trh, 1)} h`],
    },
    ir: {
      titulo: 'Recirculación',
      formula: 'IR = Q recirculación ÷ Q entrada × 100',
      pasos: [`IR = ${f(Qr)} ÷ ${f(Q)} × 100 = ${f(r.ir)} %`],
    },
    ivf: {
      titulo: 'Índice volumétrico del fango (IVF)',
      formula: 'IVF = V30 × 1000 ÷ SS reactor',
      pasos: [`IVF = ${f(r.v30)} mL/L × 1000 ÷ ${f(X)} mg/L = ${f(r.ivf)} mL/g`],
    },
    mlss: { titulo: 'SS reactor', formula: 'Dato del Excel diario (si viene en g/L se pasa a mg/L)', pasos: [`SS reactor = ${f(X)} mg/L`] },
    od: { titulo: 'Oxígeno disuelto', formula: 'Dato del Excel diario', pasos: [`OD = ${f(r.od, 1)} mg/L`] },
    q: { titulo: 'Caudal de entrada al biológico', formula: 'Dato del Excel diario («Q entrada biológico», o si falta «Q entrada»)', pasos: [`Q = ${f(Q)} m³/d`] },
  };
  const x = D[k];
  if (!x) return null;
  // Avisos específicos
  if (k === 'edad' && r.salidas === 0) avisos.push('Hoy no salen sólidos (purga 0 y sin SS de efluente): por eso se usa la media de 7 días.');
  if (k === 'edad' && Xr == null) avisos.push('Falta SS recirculación: sin él no se pueden calcular los sólidos purgados.');
  if ((k === 'fm' || k === 'cv') && dbo == null) avisos.push('No hay DBO₅ de entrada en los últimos 7 días.');
  return { ...x, avisos };
}

/** Rango de la edad del fango centrado en el objetivo (±20 %). */
/** Umbrales de alerta de la línea → rangos del reactor (clave del reactor → id del umbral, factor de unidad). */
const MAPA_UMBRAL = { od: ['od', 1], mlss: ['sslm', 1000], ivf: ['ivf', 1], edad: ['edad', 1], fm: ['fm', 1], cv: ['cv', 1], ir: ['ir', 1] };
export function rangosDeUmbrales(umb) {
  const out = {};
  Object.entries(MAPA_UMBRAL).forEach(([k, [id, f]]) => {
    const u = umb?.[id];
    if (!u || u.activo === false || u.tipo !== 'rango') return;
    const fmt = (x) => (x * f).toLocaleString('es-ES', { maximumFractionDigits: 3 });
    out[k] = { ...RANGOS[k], min: u.a[0] * f, max: u.a[1] * f, rmin: u.r[0] * f, rmax: u.r[1] * f,
      txt: `${fmt(u.a[0])}–${fmt(u.a[1])} (rojo fuera de ${fmt(u.r[0])}–${fmt(u.r[1])})` };
  });
  return out;
}
/** Rango a aplicar a un indicador: el umbral de la línea si existe; si no, el de referencia. */
export const rangoDe = (k, inst = {}) => inst.rangos?.[k] || (k === 'edad' ? rangoEdad(inst.edadObjetivo ?? 15) : RANGOS[k]);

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
