import { PARAMETROS, UMBRAL_VIGILAR } from '../config/app.config.js';
import { umbralesDe, nivel, peor } from '../config/umbrales.js';

/**
 * Lógica de negocio de calidad del efluente (funciones puras, fáciles de probar).
 * Evalúa cada parámetro frente a dos criterios del RD 509/1996:
 *   1) concentración de salida ≤ límite   ó   2) % de reducción ≥ mínimo.
 * Se cumple si se satisface cualquiera de los dos.
 */

export const ESTADOS = {
  ok:        { id: 'ok',        texto: 'Conforme',  clase: 'ok' },
  vigilar:   { id: 'vigilar',   texto: 'Aviso',     clase: 'warn' },
  alarma:    { id: 'alarma',    texto: 'Alarma',    clase: 'bad' },
  incumple:  { id: 'incumple',  texto: 'Incumple',  clase: 'bad' },
  sin_dato:  { id: 'sin_dato',  texto: 'Sin dato',  clase: 'mute' },
};

/**
 * Límites efectivos: los de la instalación o, si faltan, los del RD 509/1996.
 * Con plantaId se añaden los umbrales de alerta de esa línea (aviso amarillo / alarma roja).
 */
export function limitesEfectivos(config, plantaId) {
  const out = {};
  const umb = plantaId ? umbralesDe(config, plantaId) : null;
  PARAMETROS.forEach((p) => {
    const c = config?.limites?.[p.id] || {};
    out[p.id] = { ...p, limite: num(c.limite) ?? p.limite, reduccionMin: num(c.reduccionMin) ?? p.reduccionMin,
      ...(umb ? { umb: umb[p.id], umbRend: umb['r_' + p.id] } : {}) };
  });
  return out;
}

export function evaluarParametro(param, entrada, salida) {
  const s = num(salida), e = num(entrada);
  if (s === null) return { ...param, salida: null, entrada: e, ratio: null, rendimiento: null, estado: 'sin_dato' };
  const ratio = param.limite ? s / param.limite : null;
  const rendimiento = e && e > 0 ? Math.max(0, (1 - s / e) * 100) : null;
  const cumpleConc = ratio !== null && ratio <= 1;
  const cumpleRend = rendimiento !== null && rendimiento >= param.reduccionMin;
  // Umbrales de alerta de la línea (si se han pasado): rojo prevalece sobre amarillo
  const alertaConc = param.umb ? nivel(param.umb, s) : null;
  const alertaRend = param.umbRend ? nivel(param.umbRend, rendimiento) : null;
  const alerta = peor(alertaConc, alertaRend);
  let estado = 'ok';
  if (!cumpleConc && !cumpleRend) estado = 'incumple';
  else if (param.umb || param.umbRend) estado = alerta === 'bad' ? 'alarma' : alerta === 'warn' ? 'vigilar' : 'ok';
  else if (ratio !== null && ratio >= UMBRAL_VIGILAR) estado = 'vigilar';
  return { ...param, salida: s, entrada: e, ratio, rendimiento, cumpleConc, cumpleRend, estado, alertaConc, alertaRend };
}

/** Evalúa una analítica completa → { parametros[], estado global, nIncumple } */
export function evaluarAnalitica(a, limites, idsParametros) {
  const ids = idsParametros || Object.keys(limites);
  const parametros = ids.filter((id) => limites[id]).map((id) =>
    evaluarParametro(limites[id], a?.entrada?.[id], a?.salida?.[id]));
  const conDato = parametros.filter((p) => p.estado !== 'sin_dato');
  const nIncumple = conDato.filter((p) => p.estado === 'incumple').length;
  const nVigilar = conDato.filter((p) => p.estado === 'vigilar').length;
  const nAlarma = conDato.filter((p) => p.estado === 'alarma').length;
  const estado = !conDato.length ? 'sin_dato' : nIncumple ? 'incumple' : nAlarma ? 'alarma' : nVigilar ? 'vigilar' : 'ok';
  return { parametros, estado, nIncumple, nVigilar, nAlarma };
}

/** % de muestras conformes por parámetro en una serie. */
export function conformidadSerie(analiticas, limites, ids) {
  const res = {};
  ids.forEach((id) => {
    const evals = analiticas.map((a) => evaluarParametro(limites[id], a.entrada?.[id], a.salida?.[id]))
      .filter((e) => e.estado !== 'sin_dato');
    const ok = evals.filter((e) => e.estado !== 'incumple').length;
    const media = evals.length ? evals.reduce((s, e) => s + e.salida, 0) / evals.length : null;
    const rend = evals.filter((e) => e.rendimiento !== null);
    res[id] = {
      n: evals.length, conformes: ok,
      pct: evals.length ? (ok / evals.length) * 100 : null,
      mediaSalida: media,
      mediaRendimiento: rend.length ? rend.reduce((s, e) => s + e.rendimiento, 0) / rend.length : null,
    };
  });
  return res;
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
