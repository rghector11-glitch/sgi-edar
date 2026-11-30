import { diasHasta, isoDate } from '../../utils/format.js';

/** Magnitudes habituales en una EDAR (la unidad se propone al elegir el tipo). */
export const MAGNITUDES = [
  { k: 'ph', t: 'pH', u: 'ud. pH' },
  { k: 'redox', t: 'Redox', u: 'mV' },
  { k: 'od', t: 'Oxígeno disuelto', u: 'mg/L' },
  { k: 'sst', t: 'Sólidos en suspensión', u: 'mg/L' },
  { k: 'turbidez', t: 'Turbidez', u: 'NTU' },
  { k: 'conductividad', t: 'Conductividad', u: 'µS/cm' },
  { k: 'temperatura', t: 'Temperatura', u: '°C' },
  { k: 'caudal', t: 'Caudal', u: 'm³/h' },
  { k: 'nivel', t: 'Nivel', u: 'm' },
  { k: 'presion', t: 'Presión', u: 'bar' },
  { k: 'amonio', t: 'Amonio', u: 'mg/L' },
  { k: 'nitratos', t: 'Nitratos', u: 'mg/L' },
  { k: 'cloro', t: 'Cloro', u: 'mg/L' },
  { k: 'masa', t: 'Masa (balanza)', u: 'g' },
  { k: 'volumen', t: 'Volumen (pipeta/dispensador)', u: 'mL' },
  { k: 'otro', t: 'Otro', u: '' },
];
export const magnitud = (k) => MAGNITUDES.find((m) => m.k === k) || { k, t: k || '—', u: '' };

export const TIPOS_REGISTRO = {
  calibracion: { texto: 'Calibración', corto: 'CAL', clase: 'info' },
  verificacion: { texto: 'Verificación', corto: 'VER', clase: 'violet' },
};

export const RESULTADOS = {
  ok: { texto: 'Apto', clase: 'ok', largo: 'Aceptable: sin intervención necesaria' },
  warn: { texto: 'Atención', clase: 'warn', largo: 'Vigilar: calibrar si la desviación persiste o aumenta' },
  bad: { texto: 'No apto', clase: 'bad', largo: 'Calibración obligatoria antes de seguir usándolo' },
};

export const UMBRALES_DEFECTO = { ok: 2, warn: 5 };

/** Umbral que aplica a un instrumento: el suyo (desvMax, ámbar = ×2,5) o el global. */
export function umbralesDe(inst, global = UMBRALES_DEFECTO) {
  const propio = inst?.desvMax != null && inst.desvMax !== '' && !Number.isNaN(+inst.desvMax);
  return propio ? { ok: +inst.desvMax, warn: +(inst.desvMax * 2.5).toFixed(3), propio: true } : { ok: global.ok, warn: global.warn, propio: false };
}

/** Desviación de un punto: absoluta (lectura − patrón) y relativa al patrón. */
export function calcPunto(patron, lectura) {
  if (patron == null || lectura == null || Number.isNaN(patron) || Number.isNaN(lectura)) return { desv: null, desvPct: null };
  const desv = +(lectura - patron).toFixed(4);
  return { desv, desvPct: patron !== 0 ? +((desv / Math.abs(patron)) * 100).toFixed(3) : null };
}

export function clasificar(pct, umb) {
  if (pct == null) return null;
  const a = Math.abs(pct);
  return a <= umb.ok ? 'ok' : a <= umb.warn ? 'warn' : 'bad';
}

/** Evalúa todos los puntos del registro; el resultado es el del peor punto. */
export function evaluar(puntos, umb) {
  const ps = puntos.filter((p) => p.patron != null && p.lectura != null)
    .map((p) => { const c = calcPunto(p.patron, p.lectura); return { patron: p.patron, lectura: p.lectura, ...c, res: clasificar(c.desvPct, umb) }; });
  const conPct = ps.filter((p) => p.desvPct != null);
  const peor = conPct.length ? conPct.reduce((a, b) => (Math.abs(b.desvPct) > Math.abs(a.desvPct) ? b : a)) : null;
  return { puntos: ps, desvMaxPct: peor ? peor.desvPct : null, resultado: peor ? peor.res : null };
}

export function sumarDias(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + Number(n || 0));
  return isoDate(d);
}

/** Estado de vencimiento según los días que faltan para la próxima revisión. */
export function estadoVenc(dias) {
  if (dias === null || dias === undefined) return { k: 'sindatos', texto: 'Sin registros', clase: 'mute', orden: 0 };
  if (dias < 0) return { k: 'vencido', texto: `Vencido hace ${-dias} d`, clase: 'bad', orden: 1 };
  if (dias <= 7) return { k: 'critico', texto: dias === 0 ? 'Vence hoy' : `Vence en ${dias} d`, clase: 'bad', orden: 2 };
  if (dias <= 14) return { k: 'proximo', texto: `En ${dias} d`, clase: 'warn', orden: 3 };
  return { k: 'aldia', texto: `En ${dias} d`, clase: 'ok', orden: 4 };
}
export const diasA = (iso) => diasHasta(iso);
