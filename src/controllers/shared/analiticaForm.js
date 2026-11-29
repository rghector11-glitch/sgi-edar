import { PARAMETROS, PARAMETROS_EXTRA } from '../../config/app.config.js';
import { ConfigModel } from '../../models/ConfigModel.js';
import { AnaliticaModel } from '../../models/AnaliticaModel.js';
import { isoDate } from '../../utils/format.js';

/**
 * Alta / edición de una analítica diaria. Lo usan el Panel y Control de calidad.
 * @returns {Promise<boolean>} true si se guardó
 */
export async function editarAnalitica(ctrl, { planta, existente = null }) {
  const { session, modal, db } = ctrl.ctx;
  const plantas = ConfigModel.plantas(session.config);
  const pl = plantas.find((p) => p.id === (existente?.planta || planta)) || plantas[0];
  const ids = pl.parametros || PARAMETROS.map((p) => p.id);
  const params = PARAMETROS.filter((p) => ids.includes(p.id));

  const campos = [
    { type: 'section', label: 'Muestra' },
    { name: 'planta', label: 'Línea / planta', type: 'select', options: plantas.map((p) => ({ value: p.id, label: p.nombre })), required: true },
    { name: 'fecha', label: 'Fecha de muestreo', type: 'date', required: true, max: isoDate() },
    { type: 'section', label: 'Entrada (agua bruta)' },
    ...params.map((p) => ({ name: `e_${p.id}`, label: p.nombre, type: 'number', step: 'any', min: 0, unit: p.unidad })),
    { type: 'section', label: 'Salida (efluente)' },
    ...params.map((p) => ({ name: `s_${p.id}`, label: p.nombre, type: 'number', step: 'any', min: 0, unit: p.unidad })),
    { type: 'section', label: 'Otros' },
    ...PARAMETROS_EXTRA.map((p) => ({ name: `x_${p.id}`, label: `${p.nombre} salida`, type: 'number', step: 'any', unit: p.unidad })),
    { name: 'caudal', label: 'Caudal tratado', type: 'number', step: 'any', min: 0, unit: 'm³/d' },
    { name: 'observaciones', label: 'Observaciones', type: 'textarea', full: true, placeholder: 'Incidencias, condiciones de muestreo…' },
  ];

  const valores = { planta: pl.id, fecha: existente?.fecha || isoDate(), caudal: existente?.caudal, observaciones: existente?.observaciones };
  params.forEach((p) => {
    valores[`e_${p.id}`] = existente?.entrada?.[p.id];
    valores[`s_${p.id}`] = existente?.salida?.[p.id];
  });
  PARAMETROS_EXTRA.forEach((p) => (valores[`x_${p.id}`] = existente?.extra?.[p.id]));

  const d = await modal.form({
    titulo: existente ? 'Editar analítica' : 'Registrar analítica',
    subtitulo: existente ? `${pl.nombre} · ${existente.fecha}` : 'Resultados del laboratorio del día',
    campos, valores, ancho: 680, textoEnviar: existente ? 'Guardar cambios' : 'Registrar',
    validar: (x) => {
      if (existente && (x.planta !== existente.planta || x.fecha !== existente.fecha)) return 'No se puede cambiar la fecha ni la línea de una analítica ya registrada.';
      if (!params.some((p) => x[`s_${p.id}`] !== null)) return 'Introduce al menos un resultado de salida.';
      const mal = params.find((p) => x[`e_${p.id}`] !== null && x[`s_${p.id}`] !== null && x[`s_${p.id}`] > x[`e_${p.id}`]);
      if (mal) return `${mal.nombre}: la salida es mayor que la entrada. Revisa los valores.`;
      return null;
    },
  });
  if (!d) return false;

  // Si cambia planta/fecha de una existente o ya hay otra ese día, avisar
  const model = new AnaliticaModel(db);
  const id = AnaliticaModel.id(d.planta, d.fecha);
  let base = existente && existente.id === id ? existente : null;
  if (!base) {
    const otra = await db.get(`analiticas/${id}`);
    if (otra) {
      const ok = await modal.confirm(`Ya existe una analítica de ${d.fecha} para esta línea. ¿Quieres sobrescribirla?`, { ok: 'Sobrescribir', peligro: true });
      if (!ok) return false;
      base = otra;
    }
  }

  const entrada = {}, salida = {}, extra = {};
  params.forEach((p) => {
    if (d[`e_${p.id}`] !== null) entrada[p.id] = d[`e_${p.id}`];
    if (d[`s_${p.id}`] !== null) salida[p.id] = d[`s_${p.id}`];
  });
  PARAMETROS_EXTRA.forEach((p) => { if (d[`x_${p.id}`] !== null) extra[p.id] = d[`x_${p.id}`]; });

  const ok = await ctrl.run(async () => {
    await model.guardar({ planta: d.planta, fecha: d.fecha, entrada, salida, extra, caudal: d.caudal, observaciones: d.observaciones }, session.firma(), base);
    return true;
  }, base ? 'Analítica actualizada.' : 'Analítica registrada.');
  return !!ok;
}
