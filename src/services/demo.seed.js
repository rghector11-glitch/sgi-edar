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
          planta, fecha, caudalEntrada: q, caudalSalida: Math.round(q * 0.97),
          reactor: {
            caudalBiologico: q, ssReactor: ssr, ssRecirculacion: Math.round(ssr * (1.9 + rnd() * 0.3)),
            caudalRecirculacion: Math.round(q * (0.95 + rnd() * 0.2)), caudalPurga: Math.round(28 + rnd() * 18 + (i < 20 ? 10 : 0)),
            od: round(1.4 + rnd() * 1.2, 'ph'), v30: Math.round(ssr * (0.08 + rnd() * 0.04)),
            temperatura: round(22 + rnd() * 3, 'ph'), lechoFangos: round(0.6 + rnd() * 0.8 * pico, 'ph'),
          },
          actualizadoPor: { uid: 'u_op1', nombre: 'Olga Operadora', rol: 'operador' },
        });
      }
    }
  }

  await db.set('reactor_param/principal', { volumen: 2200, edadObjetivo: 15, supDec: 200, altDec: 3.5 });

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
