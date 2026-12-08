/**
 * Calibración / verificación de balanzas (analíticas o de precisión).
 * Reproduce la plantilla «Calibración Balanza Analítica»:
 *   A) Error de indicación y linealidad (barrido de pesas patrón)
 *   B) Excentricidad (carga descentrada, desviación frente al centro)
 *   C) Repetibilidad (n pesadas de la misma pesa) + carga mínima USP
 * Las tolerancias son del instrumento (se editan en su ficha).
 */

export const BALANZA_DEF = {
  max: 220, d: 0.0001, clasePesas: 'E2', certPesas: '', fechaPesas: '',
  tolEmt: 0.5, tolExc: 0.5, tolRep: 0.1, usp: 0.1,
};

export const POSICIONES = [
  { k: 'centro', t: 'Centro' },
  { k: 'fi', t: 'Frontal izquierda' },
  { k: 'fd', t: 'Frontal derecha' },
  { k: 'ti', t: 'Trasera izquierda' },
  { k: 'td', t: 'Trasera derecha' },
];

export const N_INDICACION = 8;
export const N_REPETIBILIDAD = 10;

/** Configuración de la balanza con los valores por defecto donde falten. */
export function cfgBalanza(inst) {
  const b = inst?.balanza || {};
  const out = { ...BALANZA_DEF };
  Object.keys(BALANZA_DEF).forEach((k) => { if (b[k] !== undefined && b[k] !== null && b[k] !== '') out[k] = b[k]; });
  return out;
}

const n = (v) => (v == null || v === '' || Number.isNaN(+v) ? null : +v);
const r4 = (v) => (v == null ? null : +(+v).toFixed(4));
const veredicto = (ok) => (ok == null ? null : ok ? 'APTO' : 'NO APTO');

function desvEstandar(xs) {
  if (xs.length < 2) return null;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

/**
 * Evalúa la hoja completa.
 * datos = { indicacion: [{nominal, lectura}], excentricidad: { pesa, lecturas: {centro, fi, …} }, repetibilidad: { pesa, lecturas: [] } }
 */
export function evaluarBalanza(datos, cfg) {
  // A) Error de indicación
  const filas = (datos.indicacion || []).map((p) => ({ nominal: n(p.nominal), lectura: n(p.lectura) }))
    .filter((p) => p.nominal != null || p.lectura != null)
    .map((p) => {
      if (p.nominal == null || p.lectura == null) return { ...p, errG: null, errMg: null, ok: null };
      const errG = r4(p.lectura - p.nominal);
      const errMg = +(errG * 1000).toFixed(2);
      return { ...p, errG, errMg, ok: Math.abs(errMg) <= cfg.tolEmt + 1e-9 };
    });
  const conErr = filas.filter((f) => f.errMg != null);
  const indicacion = {
    filas,
    errMaxMg: conErr.length ? Math.max(...conErr.map((f) => Math.abs(f.errMg))) : null,
    veredicto: conErr.length ? veredicto(conErr.every((f) => f.ok)) : null,
  };

  // B) Excentricidad
  const lec = datos.excentricidad?.lecturas || {};
  const centro = n(lec.centro);
  const posiciones = POSICIONES.map((p) => {
    const v = n(lec[p.k]);
    const desvMg = v != null && centro != null ? +((v - centro) * 1000).toFixed(2) : null;
    return { ...p, lectura: v, desvMg, ok: desvMg == null ? null : Math.abs(desvMg) <= cfg.tolExc + 1e-9 };
  });
  const conDesv = posiciones.filter((p) => p.desvMg != null && p.k !== 'centro');
  const excentricidad = {
    pesa: n(datos.excentricidad?.pesa),
    posiciones,
    maxMg: conDesv.length ? Math.max(...conDesv.map((p) => Math.abs(p.desvMg))) : null,
    veredicto: conDesv.length ? veredicto(conDesv.every((p) => p.ok)) : null,
  };

  // C) Repetibilidad
  const xs = (datos.repetibilidad?.lecturas || []).map(n).filter((v) => v != null);
  const s = desvEstandar(xs);
  const media = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const sEf = s == null ? null : Math.max(s, 0.41 * cfg.d);
  const repetibilidad = {
    pesa: n(datos.repetibilidad?.pesa),
    lecturas: xs,
    n: xs.length,
    media: media == null ? null : +media.toFixed(6),
    max: xs.length ? Math.max(...xs) : null,
    min: xs.length ? Math.min(...xs) : null,
    rangoMg: xs.length ? +((Math.max(...xs) - Math.min(...xs)) * 1000).toFixed(3) : null,
    sMg: s == null ? null : +(s * 1000).toFixed(4),
    rsd: s == null || !media ? null : +((s / media) * 100).toFixed(5),
    sEfMg: sEf == null ? null : +(sEf * 1000).toFixed(4),
    cargaMinG: sEf == null || !cfg.usp ? null : +((2 * sEf) / (cfg.usp / 100)).toFixed(4),
    veredicto: s == null ? null : veredicto(s * 1000 <= cfg.tolRep + 1e-9),
  };

  // Dictamen: el de la plantilla (indicación + excentricidad) y el global con repetibilidad
  const vs = [indicacion.veredicto, excentricidad.veredicto];
  const dictamenCal = vs.includes('NO APTO') ? 'NO APTO' : vs.every((v) => v === 'APTO') ? 'APTO' : null;
  const todos = [indicacion.veredicto, excentricidad.veredicto, repetibilidad.veredicto].filter(Boolean);
  const global = !todos.length ? null : todos.includes('NO APTO') ? 'NO APTO' : 'APTO';

  return { indicacion, excentricidad, repetibilidad, dictamenCal, global, resultado: global == null ? null : global === 'APTO' ? 'ok' : 'bad' };
}

/** Puntos «patrón → lectura» para el historial y la gráfica general. */
export const puntosDeBalanza = (ev) => ev.indicacion.filas.filter((f) => f.nominal != null && f.lectura != null)
  .map((f) => ({ patron: f.nominal, lectura: f.lectura, desv: f.errG, desvPct: f.nominal ? +((f.errG / f.nominal) * 100).toFixed(5) : null, res: f.ok ? 'ok' : 'bad' }));
