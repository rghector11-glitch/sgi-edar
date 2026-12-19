import { PARAMETROS, PLANTAS_DEFECTO } from '../config/app.config.js';
import { isoDate } from '../utils/format.js';
import { OBYID, CAUSES } from '../models/bio/filamentos.js';
import { diagnosticoMicrofauna } from '../models/bio/microfauna.js';

const NOMBRES_BIO = new Proxy({}, { get: (_, id) => OBYID[id].n });
const CAUSAS_BIO = new Proxy({}, { get: (_, id) => OBYID[id].c.map((c) => CAUSES[c]) });

/** Genera datos realistas de prueba para el modo demostración. */
export async function sembrarDemo(db, auth) {
  const cuentas = [
    { uid: 'u_admin', email: 'admin@demo.es',      password: 'demo1234', nombre: 'Ana Admin',       rol: 'admin' },
    { uid: 'u_sup',   email: 'supervisor@demo.es', password: 'demo1234', nombre: 'Sergio Supervisor', rol: 'supervisor' },
    { uid: 'u_op1',   email: 'operador@demo.es',   password: 'demo1234', nombre: 'Olga Operadora',   rol: 'operador' },
    { uid: 'u_op2',   email: 'operador2@demo.es',  password: 'demo1234', nombre: 'Óscar Operador',   rol: 'operador' },
  ];
  auth.seed(cuentas);
  const ahora = Date.now();
  const dia = 864e5;

  for (const c of cuentas) {
    await db.set(`usuarios/${c.uid}`, { nombre: c.nombre, email: c.email, rol: c.rol, activo: true, creadoEn: ahora - 90 * dia });
  }

  await db.set('config/instalacion', {
    nombre: 'EDAR Demo',
    titular: 'Cliente de demostración',
    plantas: [
      ...PLANTAS_DEFECTO,
      { id: 'secundaria', nombre: 'Línea secundaria', parametros: ['dqo', 'sst'] },
    ],
    limites: Object.fromEntries(PARAMETROS.map((p) => [p.id, { limite: p.limite, reduccionMin: p.reduccionMin }])),
    instaladoEn: ahora - 90 * dia,
  });

  await db.set('config/publico', { instalado: true, nombre: 'EDAR Demo' });

  // 60 días de analíticas con algo de ruido y algún pico
  const rnd = mulberry(7);
  const base = { dbo5: [260, 11], dqo: [560, 52], sst: [240, 12], nt: [58, 9.5], pt: [7.2, 1.1] };
  for (let i = 60; i >= 1; i--) {
    const fecha = isoDate(new Date(ahora - i * dia));
    for (const planta of ['principal', 'secundaria']) {
      if (planta === 'secundaria' && i % 2) continue;
      const params = planta === 'principal' ? Object.keys(base) : ['dqo', 'sst'];
      const entrada = {}, salida = {};
      const pico = i === 17 ? 3.4 : i === 4 ? 2.3 : 1;
      params.forEach((k) => {
        // Como en la realidad: DBO₅, NT y PT no se analizan todos los días
        if (planta === 'principal' && ((k === 'dbo5' && i % 3) || ((k === 'nt' || k === 'pt') && i % 2))) return;
        const [e, s] = base[k];
        entrada[k] = round(e * (0.8 + rnd() * 0.4), k);
        salida[k] = round(s * (0.7 + rnd() * 0.6) * (k === 'sst' || k === 'dbo5' ? pico : 1), k);
      });
      if (planta === 'principal' && i === 17) { salida.sst = 41; salida.dbo5 = 31; }
      const extra = { ph: round(7.1 + rnd() * 0.6, 'ph'), cond: Math.round(1450 + rnd() * 300) };
      await db.set(`analiticas/${planta}_${fecha}`, {
        planta, fecha, entrada, salida, extra,
        caudal: Math.round(4200 + rnd() * 1300),
        observaciones: pico > 1 ? 'Episodio de lluvias: arrastre de sólidos en decantador.' : '',
        creadoPor: { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' },
        creadoEn: ahora - i * dia,
        validado: i > 3,
        ...(i > 3 ? { validadoPor: { uid: 'u_sup', nombre: 'Sergio Supervisor', rol: 'supervisor' }, validadoEn: ahora - (i - 1) * dia } : {}),
      });
      if (planta === 'principal') {
        // Datos de explotación del reactor (como si vinieran del Excel diario)
        const q = Math.round(2600 + rnd() * 700);
        const ssr = Math.round(3000 + Math.sin(i / 9) * 350 + rnd() * 200);
        await db.set(`explotacion/${planta}_${fecha}`, {
          planta, fecha, caudalEntrada: i === 9 ? 0 : q, caudalSalida: Math.round(q * 0.97),
          ...(i === 12 || i === 13 ? {} : { consumoKwh: Math.round(q * (0.42 + rnd() * 0.08)) }),
          reactor: {
            caudalBiologico: q, ssReactor: ssr, ssRecirculacion: Math.round(ssr * (1.9 + rnd() * 0.3)),
            caudalRecirculacion: Math.round(q * (0.95 + rnd() * 0.2)), caudalPurga: Math.round(28 + rnd() * 18 + (i < 20 ? 10 : 0)),
            od: round(1.4 + rnd() * 1.2, 'ph'), v30: Math.round(ssr * (0.08 + rnd() * 0.04)),
            temperatura: round(22 + rnd() * 3, 'ph'), lechoFangos: round(0.6 + rnd() * 0.8 * pico, 'ph'),
          },
          ...(i % 3 === 0 ? { fangos: { sequedad: round(20 + rnd() * 4, 'ph'), ...(i % 6 === 0 ? { toneladas: round(5.5 + rnd() * 2.5, 'ph') } : {}) } } : {}),
          actualizadoPor: { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' },
        });
      }
    }
  }

  await db.set('reactor_param/principal', { volumen: 2200, edadObjetivo: 15, supDec: 200, altDec: 3.5 });

  // ── Calibraciones de instrumentos ──
  const iso = (n) => new Date(ahora + n * dia).toISOString().slice(0, 10);
  const opF = { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' };
  const supF = { uid: 'u_sup', nombre: 'Sergio Supervisor', rol: 'supervisor' };
  const INST = [
    ['ph-lab', 'pH-LAB-01', 'pHmetro de banco', 'ph', 'ud. pH', 'laboratorio', 'Laboratorio', 'Crison GLP21', 30, '0–14', 1, [[7, 7.03], [4.01, 4.03]], -26],
    ['cond-lab', 'COND-LAB-01', 'Conductivímetro portátil', 'conductividad', 'µS/cm', 'laboratorio', 'Laboratorio', 'Hach HQ30d', 60, '0–2000 µS/cm', null, [[1413, 1415]], -12],
    ['bal-lab', 'BAL-LAB-01', 'Balanza analítica', 'masa', 'g', 'laboratorio', 'Laboratorio', 'Sartorius Quintix', 90, '0–220 g', 0.5, [[100, 100.0004]], -95],
    ['ph-101', 'pH-101', 'Sonda pH reactor biológico', 'ph', 'ud. pH', 'principal', 'Reactor B1', 'Hach PHC101', 30, '0–14', 2, [[7, 7.06]], -20],
    ['od-201', 'OD-201', 'Sonda OD reactor aerobio', 'od', 'mg/L', 'principal', 'Reactor B2', 'Hach LDO2', 15, '0–20 mg/L', 5, [[8.1, 8.6]], -18],
    ['sst-301', 'SST-301', 'Sonda SST licor mezcla', 'sst', 'mg/L', 'principal', 'Reactor B1', 'Hach Solitax', 30, '0–10 g/L', 10, [[3200, 3350]], -8],
    ['q-501', 'Q-501', 'Caudalímetro entrada', 'caudal', 'm³/h', 'secundaria', 'Cabecera', 'Siemens MAG5100', 90, '0–500 m³/h', null, [[120, 121.5]], -60],
    ['turb-601', 'TURB-601', 'Turbidímetro salida', 'turbidez', 'NTU', 'secundaria', 'Salida tratada', 'Hach TU5300', 30, '0–1000 NTU', null, [], 0],
  ];
  // ── Colectores ──
  const COORDS = [[28.3161489,-16.4043279],[28.3162266,-16.4042395],[28.3165289,-16.4037379],[28.3168614,-16.4034743],[28.3170607,-16.4031992],[28.3171622,-16.4029048],[28.3173303,-16.4027481],[28.3176557,-16.402474],[28.3181408,-16.4019562],[28.3184611,-16.401613],[28.3187666,-16.4014002],[28.319179,-16.4011431],[28.3194704,-16.400893],[28.3197797,-16.4007231],[28.3201055,-16.4004685],[28.3203751,-16.4002752],[28.3205487,-16.4000808],[28.3205809,-16.3995727],[28.3206629,-16.3991717],[28.3209,-16.3989],[28.3213,-16.398708],[28.321609,-16.398532],[28.322244,-16.3984],[28.32256,-16.39786],[28.3228,-16.39743],[28.32298,-16.39728],[28.32324,-16.39708],[28.32348,-16.3969],[28.32367,-16.39673],[28.32399,-16.39621]];
  await db.set('colectores/c1', { nombre: 'Colector general', descripcion: 'Desde la entrada de planta hacia el norte', color: '#0e9f8e', orden: 1, creadoPor: supF, creadoEn: ahora - 90 * dia });
  await db.set('colectores/c2', { nombre: 'Ramal costero', descripcion: 'Tramo paralelo a la costa', color: '#3a7bd5', orden: 2, creadoPor: supF, creadoEn: ahora - 90 * dia });
  const EST = { 6: 'averia', 13: 'mantenimiento', 22: 'reparacion' };
  for (let i = 0; i < COORDS.length; i++) {
    const [lat, lon] = COORDS[i];
    const c = i < 18 ? 'c1' : 'c2', n = i < 18 ? i + 1 : i - 17;
    await db.set(`pozos/pz${i}`, { colector: c, num: n, nombre: `Pozo ${n}`, profundidad: `${120 + ((i * 37) % 140)} cm`, estado: EST[i] || 'operativo', lat, lon,
      notas: i === 6 ? 'Marco dañado, posible acometida de pluviales' : '', creadoPor: supF, creadoEn: ahora - 90 * dia });
    if (i % 4 === 0 || EST[i]) {
      await db.set(`pozo_registros/pr${i}`, { colector: c, pozoId: `pz${i}`, pozoNum: n, pozoNombre: `Pozo ${n}`, tipo: EST[i] === 'averia' ? 'Avería' : EST[i] ? 'Mantenimiento' : 'Inspección',
        fecha: iso(-(i % 9) - 2), tecnico: 'Olga Operadora', resultado: EST[i] || 'operativo', descripcion: EST[i] === 'averia' ? 'Atasco parcial y marco roto. Se avisa a mantenimiento.' : 'Revisión visual sin incidencias.', nFotos: 0, por: opF, en: ahora - ((i % 9) + 2) * dia });
    }
  }
  // ── Inventario ──
  await db.set('almacenes/lab', { nombre: 'Laboratorio', orden: 1 });
  await db.set('almacenes/quim', { nombre: 'Productos químicos', orden: 2 });
  await db.set('almacenes/taller', { nombre: 'Taller', orden: 3 });
  const ART = [
    ['a1', 'Kit DQO 0–1500 mg/L (LCK 514)', 'Reactivos', 'lab', 3, 5, 'kits', 'Hach', 'LCK514', 'Nevera', 75],
    ['a2', 'Kit amonio LCK 303', 'Reactivos', 'lab', 8, 4, 'kits', 'Hach', 'LCK303', 'Nevera', 20],
    ['a3', 'Tampón pH 7,00', 'Reactivos', 'lab', 2, 2, 'botes', 'Panreac', '271658', 'Armario A', -4],
    ['a4', 'Filtros fibra de vidrio 47 mm', 'Consumibles laboratorio', 'lab', 180, 100, 'ud', 'Whatman', 'GF/C', 'Cajón 3', null],
    ['a5', 'Hipoclorito sódico 15 %', 'Productos químicos', 'quim', 0, 2, 'garrafas', 'Brenntag', 'HIPO-15', 'Cubeto 1', null],
    ['a6', 'Polielectrolito catiónico', 'Productos químicos', 'quim', 14, 6, 'sacos', 'SNF', 'FO4490', 'Nave deshidratación', null],
    ['a7', 'Guantes nitrilo talla L', 'EPI', 'taller', 6, 10, 'cajas', 'Würth', '0899-470', 'Estantería 1', null],
    ['a8', 'Rodamiento 6205-2RS', 'Repuestos', 'taller', 4, 2, 'ud', 'SKF', '6205-2RSH', 'Estantería 4', null],
    ['a9', 'Viales DQO 15–150 mg/L (LCK 314)', 'Reactivos', 'lab', 120, 50, 'ud', 'Hach', 'LCK314', 'Nevera', 120],
    ['a10', 'Viales nitrógeno total (LCK 338)', 'Reactivos', 'lab', 60, 25, 'ud', 'Hach', 'LCK338', 'Nevera', 150],
  ];
  // Previsión: consumo semanal y unidades por caja
  const PREV = { a1: [2, null], a2: [1, null], a4: [20, 100], a9: [40, 25], a10: [15, 25] };
  for (const [id, nom, cat, alm, q, mn, u, prov, ref, ubic, cad] of ART) {
    await db.set(`articulos/${id}`, { nombre: nom, categoria: cat, almacen: alm, cantidad: q, minimo: mn, unidad: u, proveedor: prov, referencia: ref, ubicacion: ubic,
      caducidad: cad == null ? null : iso(cad), lote: cad == null ? '' : 'L' + (2300 + q), notas: '', activo: true,
      ...(PREV[id] ? { consumoSemanal: PREV[id][0], porCaja: PREV[id][1] } : {}), creadoPor: supF, creadoEn: ahora - 60 * dia, actualizadoPor: opF, actualizadoEn: ahora - dia });
    await db.set(`inv_movimientos/${id}_alta`, { articuloId: id, nombre: nom, almacen: alm, unidad: u, tipo: 'alta', cantidad: q + 4, stockFinal: q + 4, motivo: 'Alta del artículo', por: supF, en: ahora - 60 * dia });
    if (id === 'a9') { // historial de salidas semanales (≈ 38–42 viales/semana)
      for (let w = 1; w <= 8; w++) await db.set(`inv_movimientos/${id}_s${w}`, { articuloId: id, nombre: nom, almacen: alm, unidad: u, tipo: 'salida', cantidad: -(38 + (w % 3) * 2), stockFinal: q, motivo: 'Analíticas DQO', por: opF, en: ahora - (w * 7 - 1) * dia });
      continue;
    }
    await db.set(`inv_movimientos/${id}_sal`, { articuloId: id, nombre: nom, almacen: alm, unidad: u, tipo: 'salida', cantidad: -4, stockFinal: q, motivo: 'Uso en planta', por: opF, en: ahora - (2 + q % 5) * dia });
  }
  await db.set('pedidos/p1', { articuloId: 'a5', nombre: 'Hipoclorito sódico 15 %', almacen: 'quim', unidad: 'garrafas', proveedor: 'Brenntag', referencia: 'HIPO-15', stockAlAvisar: 0, sugerido: 6, nota: 'Urgente: sin hipoclorito para la desinfección', estado: 'pendiente', solicitadoPor: opF, solicitadoEn: ahora - 3600e3 * 5 });
  await db.set('pedidos/p2', { articuloId: 'a1', nombre: 'Kit DQO 0–1500 mg/L (LCK 514)', almacen: 'lab', unidad: 'kits', proveedor: 'Hach', referencia: 'LCK514', stockAlAvisar: 3, sugerido: 10, nota: '', estado: 'pedido', solicitadoPor: opF, solicitadoEn: ahora - 2 * dia, pedidoPor: supF, pedidoEn: ahora - dia });
  for (const [id, tg, desc, mag, u, amb, ubic, mod, fr, rg, dmax, pts, hace] of INST) {
    await db.set(`instrumentos/${id}`, { tag: tg, descripcion: desc, magnitud: mag, unidad: u, ambito: amb, ubicacion: ubic, modelo: mod, nSerie: '', frecuencia: fr, rango: rg, desvMax: dmax, notas: '', activo: true, creadoPor: supF, creadoEn: ahora - 80 * dia });
    if (!pts.length) continue;
    const umb = dmax != null ? { ok: dmax, warn: dmax * 2.5 } : { ok: 2, warn: 5 };
    for (let k = 0; k < 4; k++) {
      const f = hace - k * fr;
      if (f < -300) break;
      const puntos = pts.map(([p, l]) => { const lec = +(l + (p * (k % 2 ? -0.004 : 0.003) * k)).toFixed(4); const desv = +(lec - p).toFixed(4); return { patron: p, lectura: lec, desv, desvPct: +((desv / Math.abs(p)) * 100).toFixed(3) }; });
      const peor = puntos.reduce((a, b) => (Math.abs(b.desvPct) > Math.abs(a.desvPct) ? b : a));
      const res = (x) => { const a = Math.abs(x); return a <= umb.ok ? 'ok' : a <= umb.warn ? 'warn' : 'bad'; };
      puntos.forEach((p) => { p.res = res(p.desvPct); });
      await db.set(`calibraciones/${id}_${k}`, {
        instrumentoId: id, tag: tg, ambito: amb, unidad: u, tipo: k % 2 ? 'verificacion' : 'calibracion', fecha: iso(f), tecnico: k % 2 ? 'Olga Operadora' : 'Sergio Supervisor',
        puntos, desvMaxPct: peor.desvPct, resultado: res(peor.desvPct), criterio: { ...umb, propio: dmax != null },
        ajuste: k % 2 ? '' : 'Ajuste de offset', referencia: mag === 'ph' ? 'Tampones pH 4,01 / 7,00' : 'Patrón certificado', lote: '', notas: '',
        creadoPor: k % 2 ? opF : supF, creadoEn: ahora + f * dia,
      });
    }
  }

  const sup = { uid: 'u_sup', nombre: 'Sergio Supervisor', rol: 'supervisor' };
  const tareas = [
    ['Limpieza de vertederos del decantador secundario', 'u_op1', 'alta', 2, 'pendiente'],
    ['Calibrar sonda de oxígeno disuelto reactor 1', 'u_op2', 'media', 5, 'pendiente'],
    ['Revisar purga de fangos (edad del fango > 25 d)', 'u_op1', 'alta', -1, 'pendiente'],
    ['Reponer reactivos DQO (viales LCK 314)', 'u_op2', 'baja', 7, 'pendiente'],
    ['Toma de muestra compuesta 24 h', 'u_op1', 'media', -3, 'completada'],
  ];
  for (const [titulo, uid, prioridad, vence, estado] of tareas) {
    const asignado = cuentas.find((c) => c.uid === uid);
    await db.add('tareas', {
      titulo, descripcion: '', prioridad, estado,
      asignadoA: { uid, nombre: asignado.nombre },
      vence: isoDate(new Date(ahora + vence * dia)),
      creadoPor: sup, creadoEn: ahora - 4 * dia,
      ...(estado === 'completada' ? { completadoPor: { uid, nombre: asignado.nombre }, completadoEn: ahora - 2 * dia } : {}),
    });
  }

  await db.add('no_conformidades', {
    codigo: 'NC-2026-001', titulo: 'SST en efluente por encima del límite',
    origen: 'analitica', gravedad: 'mayor', estado: 'en_tratamiento', planta: 'principal',
    descripcion: 'SST de salida 41 mg/L tras episodio de lluvias. Arrastre de fango en decantador secundario.',
    causa: 'Sobrecarga hidráulica por lluvias; manto de fangos alto.',
    accion: 'Aumentar purga y recirculación externa; revisar by-pass de pluviales.',
    responsable: { uid: 'u_sup', nombre: 'Sergio Supervisor' },
    fechaLimite: isoDate(new Date(ahora + 6 * dia)),
    abiertaPor: { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' }, abiertaEn: ahora - 17 * dia,
    historial: [{ en: ahora - 17 * dia, por: 'Olga Operadora', texto: 'Abierta' }, { en: ahora - 16 * dia, por: 'Sergio Supervisor', texto: 'En tratamiento' }],
  });
  await db.add('no_conformidades', {
    codigo: 'NC-2026-002', titulo: 'Registro de calibración de pH fuera de plazo',
    origen: 'auditoria', gravedad: 'menor', estado: 'cerrada', planta: 'principal',
    descripcion: 'La verificación mensual del pH-metro de laboratorio no se registró en octubre.',
    causa: 'Tarea no programada en el calendario.', accion: 'Se añade como tarea recurrente mensual.',
    eficacia: 'Verificado en noviembre: registro en plazo.',
    responsable: { uid: 'u_sup', nombre: 'Sergio Supervisor' },
    abiertaPor: sup, abiertaEn: ahora - 40 * dia, cerradaEn: ahora - 10 * dia,
    historial: [{ en: ahora - 40 * dia, por: 'Sergio Supervisor', texto: 'Abierta' }, { en: ahora - 10 * dia, por: 'Sergio Supervisor', texto: 'Cerrada' }],
  });

  // Análisis biológicos de ejemplo
  const op = { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' };
  const bio = [
    { d: 2, indice: 2, ivf: 128, sst: 3400, edad: 18, fm: 0.09, od: 2.1, temp: 22, floculo: 'compacto',
      fil: [['mic', 2, 91.4, { g: '+', ng: '+', nt: '-', fo: 'enr', se: 'no', d: 0.7, lo: 'int' }], ['675', 1, 86.2, { g: '+', va: 'si', ep: 'abu', cf: 'cua', d: 0.8 }]],
      mf: { asc: 3, eup: 2, vcv: 3, epi: 2, rot: 2, arc: 1 }, n: 46, v30: 435 },
    { d: 9, indice: 3, ivf: 162, sst: 3300, edad: 21, fm: 0.07, od: 1.4, temp: 21, floculo: 'irregular',
      fil: [['mic', 3, 93.1, { g: '+', ng: '+', fo: 'enr', se: 'no', d: 0.7 }], ['noc', 1, 88, { g: '+', ra: 'ver', fo: 'mic', d: 1 }]],
      mf: { asc: 2, vmi: 3, ops: 1, rot: 2, nem: 1 }, n: 31, v30: 535 },
    { d: 16, indice: 4, ivf: 214, sst: 3150, edad: 24, fm: 0.06, od: 0.9, temp: 21, floculo: 'abierto',
      fil: [['mic', 4, 94.6, { g: '+', ng: '+', fo: 'enr', se: 'no', d: 0.7 }], ['21N', 2, 81.5, { g: '-', si: 'si', st: 'pos', ot: ['gon'], cf: 'ton', d: 1.4 }]],
      mf: { vmi: 3, ops: 2, cyc: 2, flp: 1 }, n: 18, v30: 675 },
  ];
  for (const b of bio) {
    const filamentos = b.fil.map(([id, ab, conf, obs], i) => ({ n: i + 1, obs: { ot: [], ...obs }, candidatos: [{ id, pct: conf }], identificacion: id, nombre: NOMBRES_BIO[id], confianza: conf, manual: false, abundancia: ab, causas: CAUSAS_BIO[id] }));
    await db.add('biologia', {
      fecha: isoDate(new Date(ahora - b.d * dia)), hora: '09:30', punto: 'Reactor biológico',
      analista: { uid: op.uid, nombre: op.nombre }, ivf: b.ivf, sst: b.sst, edad: b.edad, fm: b.fm, od: b.od, temp: b.temp,
      indice: b.indice, floculo: b.floculo, filamentos, generos: filamentos.map((f) => f.nombre), gram: 'pos', neisser: 'neg',
      microfauna: { items: b.mf, cont: { n: b.n, gotas: 2 }, diag: diagnosticoMicrofauna({ items: b.mf, cont: { n: b.n, gotas: 2 } }, { fm: b.fm }) },
      macro: { f: { olor: 'Olor habitual', color: 'Posee color marrón', vsed: b.ivf > 150 ? 'Lenta' : 'Normal', v30: b.v30, dil: 'Sin diluir', espReac: b.indice >= 3 ? 'Espuma marrón ligera' : 'No se observan espumas en la superficie de los reactores' } },
      obs: b.indice >= 4 ? 'Fango ligero y marrón claro; decantación lenta. Espuma marrón en reactor 2.' : '',
      nFotos: { micro: 0, lm: 0, esp: 0 }, creadoPor: op, creadoEn: ahora - b.d * dia,
    });
  }

  for (let i = 0; i < 14; i++) {
    const c = cuentas[i % cuentas.length];
    await db.add('accesos', { uid: c.uid, nombre: c.nombre, rol: c.rol, evento: 'login', en: ahora - i * 0.6 * dia, agente: 'Demo' });
  }
}

function round(v, k) {
  const d = { pt: 2, nt: 1, ph: 1 }[k] ?? 0;
  const f = 10 ** d;
  return Math.round(v * f) / f;
}
function mulberry(a) {
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
