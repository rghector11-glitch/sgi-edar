/**
 * Utilidades para series diarias de gráficas (funciones puras).
 */

/**
 * Rellena los huecos de una serie para que la gráfica no caiga a cero.
 * - Huecos = null, undefined, NaN o 0 (un 0 en una analítica o en el Excel
 *   suele significar «no se midió», no un valor real).
 * - Entre dos datos reales se interpola en línea recta.
 * - Antes del primer dato o después del último se mantiene el valor más cercano.
 * Devuelve { data, estimado } — estimado[i] = true si el punto es calculado.
 */
export function rellenarHuecos(valores, { ceroEsHueco = true } = {}) {
  const real = valores.map((v) => {
    const n = v == null || v === '' ? NaN : Number(v);
    return Number.isFinite(n) && !(ceroEsHueco && n === 0) ? n : null;
  });
  const idx = real.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0);
  if (!idx.length) return { data: real, estimado: real.map(() => false) };

  const data = real.slice();
  const estimado = real.map((v) => v === null);
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== null) continue;
    const prev = [...idx].reverse().find((j) => j < i);
    const next = idx.find((j) => j > i);
    if (prev === undefined) data[i] = real[next];
    else if (next === undefined) data[i] = real[prev];
    else data[i] = real[prev] + ((real[next] - real[prev]) * (i - prev)) / (next - prev);
  }
  return { data, estimado };
}

/** Lista de fechas ISO de los `n` días que terminan en `hasta` (incluido). */
export function diasHasta(hasta, n) {
  const fin = Date.parse(`${hasta}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(fin - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
}

/** Lista de meses 'AAAA-MM' de los `n` meses que terminan en el mes de `hasta`. */
export function mesesHasta(hasta, n) {
  const [y, m] = hasta.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

const media = (arr) => { const v = arr.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export { media };
