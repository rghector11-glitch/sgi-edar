/**
 * Definición de la plantilla de carga de datos diarios.
 * Una hoja por línea de la planta; una fila por día.
 * Cada columna indica a dónde va su dato:
 *   a: analítica (analiticas/{linea}_{fecha}) · e: explotación (explotacion/{linea}_{fecha})
 * `ruta` es la ruta del campo dentro del documento.
 */
export const VERSION_PLANTILLA = 'SGI-PLANTILLA-2';
export const FILA_CABECERA = 4;  // igual que la plantilla unificada antigua
export const FILA_DATOS = 5;

export const GRUPOS = [
  { id: 'fecha', titulo: '', color: 'FF152132' },
  { id: 'caudal', titulo: 'CAUDAL', color: 'FF2F6FD0' },
  { id: 'entrada', titulo: 'ENTRADA (agua bruta)', color: 'FF0B8576' },
  { id: 'salida', titulo: 'SALIDA (efluente)', color: 'FF23955A' },
  { id: 'energia', titulo: 'ENERGÍA', color: 'FF6D4FD1' },
  { id: 'reactor', titulo: 'REACTOR BIOLÓGICO', color: 'FFC77700' },
  { id: 'fangos', titulo: 'FANGOS', color: 'FF8A6A3D' },
  { id: 'obs', titulo: '', color: 'FF46566B' },
];

// min/max: rango plausible (fuera de él se avisa, no se bloquea)
export const COLUMNAS = [
  { k: 'fecha', grupo: 'fecha', cab: 'Fecha', ancho: 12, tipo: 'fecha' },
  { k: 'q_ent', grupo: 'caudal', cab: 'Q entrada', u: 'm³/d', a: 'caudal', e: 'caudalEntrada', max: 500000 },
  { k: 'q_sal', grupo: 'caudal', cab: 'Q salida', u: 'm³/d', a: 'caudalSalida', e: 'caudalSalida', max: 500000 },
  { k: 'e_dqo', grupo: 'entrada', cab: 'DQO entrada', u: 'mg/L', a: 'entrada.dqo', max: 20000 },
  { k: 'e_dbo5', grupo: 'entrada', cab: 'DBO₅ entrada', u: 'mg/L', a: 'entrada.dbo5', max: 10000 },
  { k: 'e_sst', grupo: 'entrada', cab: 'SST entrada', u: 'mg/L', a: 'entrada.sst', max: 10000 },
  { k: 'e_nt', grupo: 'entrada', cab: 'N total entrada', u: 'mg/L', a: 'entrada.nt', max: 1000 },
  { k: 'e_pt', grupo: 'entrada', cab: 'P total entrada', u: 'mg/L', a: 'entrada.pt', max: 200 },
  { k: 's_dqo', grupo: 'salida', cab: 'DQO salida', u: 'mg/L', a: 'salida.dqo', max: 5000 },
  { k: 's_dbo5', grupo: 'salida', cab: 'DBO₅ salida', u: 'mg/L', a: 'salida.dbo5', max: 2000 },
  { k: 's_sst', grupo: 'salida', cab: 'SST salida', u: 'mg/L', a: 'salida.sst', max: 2000 },
  { k: 's_nt', grupo: 'salida', cab: 'N total salida', u: 'mg/L', a: 'salida.nt', max: 500 },
  { k: 's_pt', grupo: 'salida', cab: 'P total salida', u: 'mg/L', a: 'salida.pt', max: 100 },
  { k: 's_turb', grupo: 'salida', cab: 'Turbidez', u: 'NTU', a: 'extra.turb', max: 1000 },
  { k: 's_cond', grupo: 'salida', cab: 'Conductividad', u: 'µS/cm', a: 'extra.cond', max: 50000 },
  { k: 's_ph', grupo: 'salida', cab: 'pH salida', u: '', a: 'extra.ph', min: 0, max: 14 },
  { k: 'kwh', grupo: 'energia', cab: 'Consumo eléctrico', u: 'kWh/d', e: 'consumoKwh', max: 1000000 },
  { k: 'r_qbio', grupo: 'reactor', cab: 'Q entrada biológico', u: 'm³/d', e: 'reactor.caudalBiologico', max: 500000 },
  { k: 'r_ssr', grupo: 'reactor', cab: 'SS reactor', u: 'mg/L', e: 'reactor.ssReactor', max: 20000, gL: true },
  { k: 'r_ssrec', grupo: 'reactor', cab: 'SS recirculación', u: 'mg/L', e: 'reactor.ssRecirculacion', max: 40000, gL: true },
  { k: 'r_qrec', grupo: 'reactor', cab: 'Q recirculación', u: 'm³/d', e: 'reactor.caudalRecirculacion', max: 1000000 },
  { k: 'r_qpur', grupo: 'reactor', cab: 'Q purga', u: 'm³/d', e: 'reactor.caudalPurga', max: 50000 },
  { k: 'r_vol', grupo: 'reactor', cab: 'Volumen reactor', u: 'm³', e: 'reactor.volumen', max: 500000 },
  { k: 'r_od', grupo: 'reactor', cab: 'OD reactor', u: 'mg/L', e: 'reactor.od', max: 20 },
  { k: 'r_v30', grupo: 'reactor', cab: 'V30', u: 'mL/L', e: 'reactor.v30', max: 1000 },
  { k: 'r_temp', grupo: 'reactor', cab: 'Temperatura', u: '°C', e: 'reactor.temperatura', min: -5, max: 50 },
  { k: 'r_hlf', grupo: 'reactor', cab: 'Lecho de fangos', u: 'm', e: 'reactor.lechoFangos', max: 10 },
  { k: 'f_seq', grupo: 'fangos', cab: 'Sequedad fango deshidratado', u: '%', e: 'fangos.sequedad', min: 5, max: 60, pct: true,
    alias: ['sequedad', 'sequedad fango', 'sequedad fangos', 'sequedad centrifuga', 'sequedad centrifugado', 'sequedad fango deshidratado', '% sequedad', 'materia seca', '% materia seca'] },
  { k: 'f_ton', grupo: 'fangos', cab: 'Fango retirado', u: 't', e: 'fangos.toneladas', max: 500,
    alias: ['fango retirado', 'fangos retirados', 'toneladas fango', 'toneladas de fango', 't fango', 'fango a gestor', 'retirada fango'] },
  { k: 'obs', grupo: 'obs', cab: 'Observaciones', ancho: 40, tipo: 'texto', e: 'observaciones' },
];
export const COLBY = Object.fromEntries(COLUMNAS.map((c) => [c.k, c]));

/** Texto de cabecera tal como aparece en la plantilla ("DQO entrada (mg/L)"). */
export const cabecera = (c) => (c.u ? `${c.cab} (${c.u})` : c.cab);

/**
 * Plantilla unificada antigua (una hoja, cabeceras en la fila 4,
 * columnas con sufijo EDARi / EDARu). Se admite para cargar datos históricos.
 * [clave nueva, alias en el Excel antiguo (sin sufijo de planta)]
 */
export const ALIAS_ANTIGUOS = [
  ['q_ent', ['q entrada']], ['q_sal', ['q salida']],
  ['e_dqo', ['dqo entrada']], ['e_sst', ['sst entrada']],
  ['s_dqo', ['dqo salida']], ['s_sst', ['sst salida']],
  ['s_turb', ['ntu']], ['s_cond', ['c.e', 'ce']],
  ['kwh', ['consumo']],
  ['f_seq', ['sequedad', '% sequedad', 'materia seca']],
  ['f_ton', ['fango retirado', 'toneladas fango', 'fango a gestor']],
];
/** Columnas del bloque «reactor» antiguo (sin sufijo, de la línea con reactor). */
export const ALIAS_REACTOR_ANTIGUO = [
  ['r_qbio', ['caudal entrada biologico']], ['e_dbo5', ['dbo5 entrada']], ['e_dqo', ['dqo entrada']],
  ['e_nt', ['nt entrada']], ['e_pt', ['pt entrada']], ['r_ssr', ['ss reactor']], ['r_ssrec', ['ss recirculacion']],
  ['r_qrec', ['caudal recirculacion']], ['r_qpur', ['caudal purga']], ['s_sst', ['ss efluente']],
  ['s_dbo5', ['dbo efluente']], ['s_dqo', ['dqo efluente']], ['s_nt', ['nt efluente']], ['s_pt', ['pt efluente']], ['r_vol', ['vol reactor']], ['r_hlf', ['lecho fangos', 'altura lecho']],
  ['f_seq', ['sequedad', '% sequedad', 'materia seca']],
  ['f_ton', ['fango retirado', 'toneladas fango', 'fango a gestor']],
];
