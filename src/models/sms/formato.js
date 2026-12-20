/**
 * Formato del SMS diario de explotación (mismo texto que el SGI anterior).
 * Cada campo indica de dónde sale su valor:
 *   an: ruta en la analítica del día · ex: ruta en los datos de explotación
 */
export const CAMPOS = [
  { k: 'q_ent', sec: 'entrada', etiqueta: 'Q', sms: 'Q(m3/d)', u: 'm³/d', ex: 'caudalEntrada', an: 'caudal', dec: 0 },
  { k: 'dqo_ent', sec: 'entrada', etiqueta: 'DQO', sms: 'DQO (mg/L)', u: 'mg/L', an: 'entrada.dqo' },
  { k: 'sst_ent', sec: 'entrada', etiqueta: 'SST', sms: 'SST (mg/L)', u: 'mg/L', an: 'entrada.sst' },
  { k: 'q_sal', sec: 'salida', etiqueta: 'Q', sms: 'Q (m3/d)', u: 'm³/d', ex: 'caudalSalida', an: 'caudalSalida', dec: 0 },
  { k: 'dqo_sal', sec: 'salida', etiqueta: 'DQO', sms: 'DQO (mg/L)', u: 'mg/L', an: 'salida.dqo' },
  { k: 'sst_sal', sec: 'salida', etiqueta: 'SST', sms: 'SST (mg/L)', u: 'mg/L', an: 'salida.sst' },
  { k: 'ntu', sec: 'salida', etiqueta: 'NTU', sms: 'NTU', u: '', an: 'extra.turb' },
  { k: 'ce', sec: 'salida', etiqueta: 'C.E', sms: 'C.E (us/cm)', u: 'µS/cm', an: 'extra.cond' },
];

const get = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);

/** Valores del día de una línea a partir de su analítica y sus datos de explotación. */
export function valoresDesdeDatos(analitica, explotacion) {
  const v = {};
  for (const c of CAMPOS) {
    const x = (c.ex && get(explotacion, c.ex)) ?? (c.an && get(analitica, c.an));
    if (x != null && x !== '') v[c.k] = c.dec === 0 && Number.isFinite(Number(x)) ? Math.round(Number(x)) : x;
  }
  return v;
}

/** Número para el SMS: entero sin decimales; decimal con coma; vacío → 0 (como el SGI anterior). */
export function numSms(v, dec) {
  if (v == null || v === '') return '0';
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  if (dec === 0) return String(Math.round(n)); // caudales: siempre sin decimales
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Encabezado del mensaje de una línea (configurable en Ajustes). */
export const tituloSms = (linea) => (linea.smsTitulo || linea.nombre || '').toUpperCase();

/** Texto completo del SMS de una línea. Fecha en formato AAAA/MM/DD. */
export function textoSms(linea, fecha, v) {
  const f = (fecha || '').replace(/-/g, '/');
  const fila = (c) => `${c.sms}: ${numSms(v[c.k], c.dec)}`;
  return [
    tituloSms(linea), f,
    '-----ENTRADA-----', ...CAMPOS.filter((c) => c.sec === 'entrada').map(fila),
    '-----SALIDA-----', ...CAMPOS.filter((c) => c.sec === 'salida').map(fila),
  ].join('\n');
}
