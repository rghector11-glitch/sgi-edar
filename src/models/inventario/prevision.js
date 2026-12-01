/**
 * Previsión de consumo e inventario (funciones puras, sin DOM ni base de datos).
 *
 * Criterios acordados:
 *  - Se cuenta la semana actual entera, aunque ya esté empezada.
 *  - Se calcula justo hasta la semana objetivo (sin sumar el stock mínimo).
 *  - Sin descontar semanas sin actividad: mejor pasarse que quedarse corto.
 *  - Lo que ya está pedido y sin recibir se descuenta de lo que hay que pedir.
 */

const DIA = 864e5;

/** Semana ISO-8601 de una fecha (lunes a domingo; la semana 1 es la del primer jueves). */
export function semanaISO(fecha = new Date()) {
  const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
  const dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia); // jueves de esa semana
  const anio = d.getUTCFullYear();
  const semana = Math.ceil(((d - Date.UTC(anio, 0, 1)) / DIA + 1) / 7);
  return { anio, semana };
}

/** Lunes (UTC) de la semana ISO indicada. */
export function lunesISO(anio, semana) {
  const ene4 = new Date(Date.UTC(anio, 0, 4));
  const lunesS1 = ene4.getTime() - ((ene4.getUTCDay() || 7) - 1) * DIA;
  return new Date(lunesS1 + (semana - 1) * 7 * DIA);
}

/** Número de semanas ISO que tiene un año (52 o 53). */
export function semanasDelAnio(anio) {
  return semanaISO(new Date(anio, 11, 28)).semana;
}

/** Semanas desde la actual (incluida, entera) hasta la objetivo (incluida). */
export function semanasHasta(objetivo, hoy = new Date()) {
  const act = semanaISO(hoy);
  const n = Math.round((lunesISO(objetivo.anio, objetivo.semana) - lunesISO(act.anio, act.semana)) / (7 * DIA)) + 1;
  return Math.max(0, n);
}

/** Suma `n` semanas a una semana ISO. */
export function sumarSemanas({ anio, semana }, n) {
  const d = new Date(lunesISO(anio, semana).getTime() + n * 7 * DIA);
  return semanaISO(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export const fmtSemana = ({ anio, semana }, actual) => (anio === actual?.anio ? `sem. ${semana}` : `sem. ${semana}/${String(anio).slice(2)}`);

/** Domingo de una semana ISO como texto dd/mm/aa. */
export function domingoTxt({ anio, semana }) {
  const d = new Date(lunesISO(anio, semana).getTime() + 6 * DIA);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCFullYear()).slice(2)}`;
}

/**
 * Consumo real medio por semana a partir de las salidas registradas.
 * Usa las últimas `semanas` semanas completas (sin contar la actual).
 * Devuelve null si no hay ninguna salida en ese periodo.
 */
export function consumoReal(movimientos, articuloId, { semanas = 8, hoy = new Date() } = {}) {
  const act = semanaISO(hoy);
  const fin = lunesISO(act.anio, act.semana).getTime();
  const ini = fin - semanas * 7 * DIA;
  const salidas = movimientos.filter((m) => m.articuloId === articuloId && m.tipo === 'salida' && m.en >= ini && m.en < fin);
  if (!salidas.length) return null;
  const total = salidas.reduce((s, m) => s + Math.abs(Number(m.cantidad) || 0), 0);
  return Math.round((total / semanas) * 10) / 10;
}

/**
 * Previsión de un artículo hasta la semana objetivo.
 * @returns {{ semanas, consumo, necesario, stock, enCamino, falta, cajas, unidadesPedido, sobrante,
 *            cubreHasta, cubre, agotado }}
 */
export function prevision(art, { objetivo, enCamino = 0, hoy = new Date() }) {
  const consumo = Number(art.consumoSemanal) || 0;
  const porCaja = Number(art.porCaja) || 0;
  const stock = Math.max(0, Number(art.cantidad) || 0);
  const semanas = semanasHasta(objetivo, hoy);
  const necesario = consumo * semanas;
  const falta = Math.max(0, necesario - stock - enCamino);
  const cajas = porCaja > 0 ? Math.ceil(falta / porCaja - 1e-9) : null;
  const unidadesPedido = cajas != null ? cajas * porCaja : falta;
  const act = semanaISO(hoy);

  // Hasta qué semana llega el stock (con y sin lo pedido): semanas enteras cubiertas
  const semCubiertas = consumo > 0 ? Math.floor(stock / consumo + 1e-9) : Infinity;
  const semConPedido = consumo > 0 ? Math.floor((stock + enCamino) / consumo + 1e-9) : Infinity;
  const ultima = (n) => (n === Infinity ? null : n === 0 ? null : sumarSemanas(act, n - 1));
  return {
    semanas, consumo, porCaja, necesario, stock, enCamino, falta, cajas, unidadesPedido,
    sobrante: unidadesPedido - falta,
    cubreSemanas: semCubiertas, cubreHasta: ultima(semCubiertas), cubreConPedido: ultima(semConPedido),
    cubre: semCubiertas >= semanas, // el stock actual llega a la semana objetivo
    cubreConLoPedido: semConPedido >= semanas,
  };
}
