/**
 * Umbrales de alerta operativos (aviso amarillo / alarma roja), por línea.
 * Son criterios técnicos internos: el cumplimiento legal se evalúa aparte
 * con los límites de vertido (AVM / RD 509/1996). Rojo prevalece sobre amarillo.
 *
 * tipo 'rango' → amarillo fuera de a=[min,max]; rojo fuera de r=[min,max]
 * tipo 'max'   → amarillo si > a; rojo si > r
 * tipo 'min'   → amarillo si < a; rojo si < r
 */
export const GRUPOS_UMBRAL = [
  { k: 'reactor', t: 'Reactor biológico' },
  { k: 'efluente', t: 'Efluente (salida)' },
  { k: 'rendimiento', t: 'Rendimientos de eliminación' },
  { k: 'fangos', t: 'Fangos' },
  { k: 'energia', t: 'Energía' },
];

export const UMBRALES = [
  { id: 'od', g: 'reactor', t: 'Oxígeno disuelto', u: 'mg/L', tipo: 'rango', a: [2, 3.5], r: [1, 4.5] },
  { id: 'sslm', g: 'reactor', t: 'SSLM', u: 'g/L', tipo: 'rango', a: [1.8, 4], r: [1, 5] },
  { id: 'ivf', g: 'reactor', t: 'IVF', u: 'mL/g', tipo: 'rango', a: [60, 150], r: [40, 200] },
  { id: 'edad', g: 'reactor', t: 'Edad del fango', u: 'días', tipo: 'rango', a: [10, 35], r: [5, 50] },
  { id: 'fm', g: 'reactor', t: 'Carga másica', u: 'kg DBO₅/kg SSLM·d', tipo: 'rango', a: [0.05, 0.2], r: [0.025, 0.35] },
  { id: 'cv', g: 'reactor', t: 'Carga volumétrica', u: 'kg DBO₅/m³·d', tipo: 'rango', a: [0.1, 0.5], r: [0.05, 0.8] },
  { id: 'ir', g: 'reactor', t: 'Recirculación externa', u: '%', tipo: 'rango', a: [50, 120], r: [25, 150] },
  { id: 'ph', g: 'efluente', t: 'pH salida', u: '', tipo: 'rango', a: [6.5, 8.5], r: [6, 9], avm: true },
  { id: 'dbo5', g: 'efluente', t: 'DBO₅ salida', u: 'mg/L', tipo: 'max', a: 15, r: 25, avm: true },
  { id: 'dqo', g: 'efluente', t: 'DQO salida', u: 'mg/L', tipo: 'max', a: 80, r: 125, avm: true },
  { id: 'sst', g: 'efluente', t: 'SS salida', u: 'mg/L', tipo: 'max', a: 15, r: 35, avm: '*' },
  { id: 'nt', g: 'efluente', t: 'N total salida', u: 'mg/L', tipo: 'max', a: 10, r: 15 },
  { id: 'pt', g: 'efluente', t: 'P total salida', u: 'mg/L', tipo: 'max', a: 5, r: 10 },
  { id: 'turb', g: 'efluente', t: 'Turbidez salida', u: 'NTU', tipo: 'max', a: 5, r: 15 },
  { id: 'r_dbo5', g: 'rendimiento', t: 'Rendimiento DBO₅', u: '%', tipo: 'min', a: 90, r: 70, avm: true },
  { id: 'r_dqo', g: 'rendimiento', t: 'Rendimiento DQO', u: '%', tipo: 'min', a: 85, r: 75, avm: true },
  { id: 'r_sst', g: 'rendimiento', t: 'Rendimiento SS', u: '%', tipo: 'min', a: 95, r: 90, avm: '*' },
  { id: 'r_nt', g: 'rendimiento', t: 'Rendimiento N total', u: '%', tipo: 'min', a: 70, r: 50 },
  { id: 'r_pt', g: 'rendimiento', t: 'Rendimiento P total', u: '%', tipo: 'min', a: 40, r: 20 },
  { id: 'sequedad', g: 'fangos', t: 'Sequedad del fango', u: '%', tipo: 'rango', a: [18, 25], r: [12, 35] },
  { id: 'ssv', g: 'fangos', t: 'SSV/SS fango espesado', u: '%', tipo: 'rango', a: [55, 85], r: [40, 100] },
  { id: 'kwh', g: 'energia', t: 'Consumo específico', u: 'kWh/m³', tipo: 'max', a: 1.4, r: 1.7 },
];
export const UMBRAL = Object.fromEntries(UMBRALES.map((u) => [u.id, u]));

export const NOTA_UMBRALES = 'AVM: autorización de vertido (condición CUARTA). * SST: referencia de diseño y parámetro optativo en RD 509/1996. '
  + 'El cumplimiento se evalúa conforme a la AVM y al RD 509/1996; el color no acredita incumplimiento. Resto: criterios técnicos internos. Rojo prevalece sobre amarillo.';

const nn = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Umbrales efectivos de una línea: los guardados en la instalación o, si faltan, los de por defecto. */
export function umbralesDe(config, plantaId) {
  const guardados = config?.umbrales?.[plantaId] || {};
  return Object.fromEntries(UMBRALES.map((u) => {
    const g = guardados[u.id];
    const ok = (x) => (u.tipo === 'rango' ? Array.isArray(x) && x.length === 2 && x.every((v) => nn(v) != null) : nn(x) != null);
    return [u.id, { ...u, a: g && ok(g.a) ? g.a : u.a, r: g && ok(g.r) ? g.r : u.r, propio: !!g, activo: g?.activo !== false }];
  }));
}

/** Nivel de un valor: 'ok' · 'warn' (aviso amarillo) · 'bad' (alarma roja) · null si no hay dato o umbral. */
export function nivel(u, valor) {
  const v = nn(valor);
  if (v == null || !u || u.activo === false) return null;
  if (u.tipo === 'max') return v > u.r ? 'bad' : v > u.a ? 'warn' : 'ok';
  if (u.tipo === 'min') return v < u.r ? 'bad' : v < u.a ? 'warn' : 'ok';
  const [amin, amax] = u.a, [rmin, rmax] = u.r;
  if (v < rmin || v > rmax) return 'bad';
  if (v < amin || v > amax) return 'warn';
  return 'ok';
}

/** El peor de varios niveles. */
export const peor = (...ns) => (ns.includes('bad') ? 'bad' : ns.includes('warn') ? 'warn' : ns.includes('ok') ? 'ok' : null);

const f = (v) => Number(v).toLocaleString('es-ES', { maximumFractionDigits: 3 });
/** Texto del criterio, como en la tabla: «Fuera de 2–3,5», «> 15», «< 90 %». */
export function textoUmbral(u, cual = 'a') {
  const x = u[cual];
  const pct = u.u === '%' ? ' %' : '';
  if (u.tipo === 'max') return `> ${f(x)}${pct}`;
  if (u.tipo === 'min') return `< ${f(x)}${pct}`;
  return `Fuera de ${f(x[0])}–${f(x[1])}${pct}`;
}
/** Texto corto del rango «bueno» (para subtítulos de KPI). */
export function textoBueno(u) {
  if (!u) return '';
  if (u.tipo === 'max') return `≤ ${f(u.a)} ${u.u}`.trim();
  if (u.tipo === 'min') return `≥ ${f(u.a)} ${u.u}`.trim();
  return `${f(u.a[0])}–${f(u.a[1])} ${u.u}`.trim();
}
