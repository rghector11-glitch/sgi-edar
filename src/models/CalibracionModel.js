import { cfgBalanza, evaluarBalanza, puntosDeBalanza } from './calibraciones/balanza.js';
import { Model } from '../core/Model.js';
import { ConfigModel } from './ConfigModel.js';
import { UMBRALES_DEFECTO, umbralesDe, evaluar, sumarDias, estadoVenc, diasA } from './calibraciones/criterios.js';

export const AMBITO_LAB = { id: 'laboratorio', nombre: 'Laboratorio' };

/**
 * Calibraciones y verificaciones de instrumentos (ISO 9001 7.1.5 · equipos de seguimiento y medición).
 *  - instrumentos/{id}: ficha del equipo (TAG, magnitud, ámbito, frecuencia, umbral propio…)
 *  - calibraciones/{id}: cada calibración/verificación con sus puntos patrón/lectura
 *  - cal_config/umbrales: criterio global de aceptación
 */
export class CalibracionModel extends Model {
  constructor(db) {
    super(db);
    this.instrumentos = [];
    this.registros = [];
    this.umbrales = { ...UMBRALES_DEFECTO };
    this.listo = { i: false, r: false };
  }

  static ambitos(config) { return [AMBITO_LAB, ...ConfigModel.plantas(config)]; }

  watchTodo() {
    const emit = () => { if (this.listo.i && this.listo.r) this.emit('change'); };
    this._unsubs.push(this.db.subscribe('instrumentos', { orderBy: ['tag', 'asc'] }, (d) => { this.instrumentos = d; this.listo.i = true; this._idx = null; emit(); }, (e) => this.emit('error', e)));
    this._unsubs.push(this.db.subscribe('calibraciones', { orderBy: ['fecha', 'desc'], limit: 3000 }, (d) => { this.registros = d; this.listo.r = true; this._idx = null; emit(); }, (e) => this.emit('error', e)));
    this._unsubs.push(this.db.subscribeDoc('cal_config/umbrales', (d) => { this.umbrales = { ...UMBRALES_DEFECTO, ...(d || {}) }; emit(); }, () => {}));
  }

  /** Registros por instrumento, ya ordenados (más reciente primero). */
  porInstrumento(id) {
    if (!this._idx) {
      this._idx = {};
      [...this.registros].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.creadoEn || 0) - (a.creadoEn || 0))
        .forEach((r) => (this._idx[r.instrumentoId] ||= []).push(r));
    }
    return this._idx[id] || [];
  }

  instrumento(id) { return this.instrumentos.find((i) => i.id === id); }
  umbralesDe(inst) { return umbralesDe(inst, this.umbrales); }

  /** Estado calculado de un instrumento: último registro, próxima fecha, días y estado. */
  estado(inst) {
    const regs = this.porInstrumento(inst.id);
    const ultimo = regs[0] || null;
    const ultimaCal = regs.find((r) => r.tipo === 'calibracion') || null;
    const proxima = ultimo ? sumarDias(ultimo.fecha, inst.frecuencia || 30) : null;
    const dias = proxima ? diasA(proxima) : null;
    return { ultimo, ultimaCal, proxima, dias, venc: estadoVenc(dias), n: regs.length };
  }

  /** Instrumentos activos del ámbito con su estado, ordenados por urgencia. */
  lista(ambito = '', { incluirBaja = false } = {}) {
    return this.instrumentos
      .filter((i) => (!ambito || i.ambito === ambito) && (incluirBaja || i.activo !== false))
      .map((i) => ({ ...i, est: this.estado(i) }))
      .sort((a, b) => String(a.tag).localeCompare(String(b.tag), 'es', { sensitivity: 'base', numeric: true }));
  }

  resumen(ambito = '') {
    const l = this.lista(ambito);
    const c = (k) => l.filter((i) => i.est.venc.k === k).length;
    const desde = sumarDias(new Date().toISOString().slice(0, 10), -365);
    const regs = this.registros.filter((r) => (!ambito || r.ambito === ambito) && r.fecha >= desde);
    return {
      total: l.length, vencidos: c('vencido'), criticos: c('critico'), proximos: c('proximo'), aldia: c('aldia'), sindatos: c('sindatos'),
      registrosAnio: regs.length, noAptos: regs.filter((r) => r.resultado === 'bad').length,
    };
  }

  /** Nº de instrumentos que necesitan revisión ya (vencidos o sin registro). */
  pendientesYa() { return this.lista().filter((i) => ['vencido', 'critico'].includes(i.est.venc.k)).length; }

  // ── Escritura ──────────────────────────────────────────────────
  guardarInstrumento(datos, id, firma) {
    const doc = { ...datos, actualizadoPor: firma, actualizadoEn: this.db.now() };
    if (id) return this.db.update(`instrumentos/${id}`, doc);
    return this.db.add('instrumentos', { ...doc, activo: true, creadoPor: firma, creadoEn: this.db.now() });
  }

  darDeBaja(id, activo, firma) { return this.db.update(`instrumentos/${id}`, { activo, actualizadoPor: firma, actualizadoEn: this.db.now() }); }

  async borrarInstrumento(id) {
    const ops = this.porInstrumento(id).map((r) => ({ type: 'delete', path: `calibraciones/${r.id}` }));
    ops.push({ type: 'delete', path: `instrumentos/${id}` });
    for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
  }

  /** Guarda una calibración/verificación evaluando los puntos con el criterio vigente. */
  registrar(inst, { tipo, fecha, tecnico, puntos, ajuste, referencia, lote, notas }, firma) {
    const umb = this.umbralesDe(inst);
    const ev = evaluar(puntos, umb);
    return this.db.add('calibraciones', {
      instrumentoId: inst.id, tag: inst.tag, ambito: inst.ambito, unidad: inst.unidad || '',
      tipo, fecha, tecnico: tecnico || firma.nombre, puntos: ev.puntos, desvMaxPct: ev.desvMaxPct, resultado: ev.resultado,
      criterio: { ok: umb.ok, warn: umb.warn, propio: umb.propio },
      ajuste: tipo === 'calibracion' ? (ajuste || '') : '', referencia: referencia || '', lote: lote || '', notas: notas || '',
      creadoPor: firma, creadoEn: this.db.now(),
    });
  }

  /** Guarda una hoja de balanza (indicación, excentricidad y repetibilidad). */
  registrarBalanza(inst, { tipo, fecha, tecnico, condiciones, indicacion, excentricidad, repetibilidad, ajuste, referencia, lote, notas }, firma) {
    const cfg = cfgBalanza(inst);
    const ev = evaluarBalanza({ indicacion, excentricidad, repetibilidad }, cfg);
    const puntos = puntosDeBalanza(ev);
    const conPct = puntos.filter((p) => p.desvPct != null);
    const peor = conPct.length ? conPct.reduce((a, b) => (Math.abs(b.desvPct) > Math.abs(a.desvPct) ? b : a)) : null;
    return this.db.add('calibraciones', {
      instrumentoId: inst.id, tag: inst.tag, ambito: inst.ambito, unidad: inst.unidad || 'g',
      tipo, fecha, tecnico: tecnico || firma.nombre, puntos, desvMaxPct: peor ? peor.desvPct : null, resultado: ev.resultado,
      criterio: { tipo: 'balanza', tolEmt: cfg.tolEmt, tolExc: cfg.tolExc, tolRep: cfg.tolRep, usp: cfg.usp },
      balanza: { cfg, condiciones: condiciones || {}, ...ev },
      ajuste: tipo === 'calibracion' ? (ajuste || '') : '', referencia: referencia || '', lote: lote || '', notas: notas || '',
      creadoPor: firma, creadoEn: this.db.now(),
    });
  }

  borrarRegistro(id) { return this.db.remove(`calibraciones/${id}`); }

  guardarUmbrales({ ok, warn }, firma) {
    return this.db.set('cal_config/umbrales', { ok, warn, actualizadoPor: firma, actualizadoEn: this.db.now() });
  }

  /**
   * Importa el JSON exportado del programa antiguo (Realtime Database).
   * Acepta la raíz completa o solo el nodo «calibraciones»: { lab|edari|edaru: { instruments, records, thresholds } }.
   * mapa: { lab: 'laboratorio', edari: '<idLinea>', … }
   */
  analizarAntiguo(json) {
    // Busca en cualquier nivel del JSON los bloques con «instruments» (lab, edari, edaru…)
    const out = [];
    const visto = new Set();
    const buscar = (nodo, clave, prof) => {
      if (!nodo || typeof nodo !== 'object' || prof > 5 || visto.has(nodo)) return;
      visto.add(nodo);
      const ins = lista(nodo.instruments);
      if (ins.length && ins.some((i) => i && (i.tag || i.id))) {
        out.push({ clave: out.some((b) => b.clave === clave) ? `${clave}_${out.length}` : clave, instrumentos: ins, registros: lista(nodo.records), umbrales: nodo.thresholds || null });
        return;
      }
      Object.entries(nodo).forEach(([k, v]) => buscar(v, k, prof + 1));
    };
    buscar(json, 'calibraciones', 0);
    return out;
  }

  async importarAntiguo(bloques, mapa, firma) {
    const ops = [];
    const tagsExist = new Set(this.instrumentos.map((i) => `${i.ambito}|${i.tag}`.toLowerCase()));
    let nI = 0, nR = 0, saltados = 0;
    for (const b of bloques) {
      const ambito = mapa[b.clave];
      if (!ambito) continue;
      for (const i of b.instrumentos) {
        if (i.id === 'i1' && /demo/i.test(i.notes || '')) continue;
        if (tagsExist.has(`${ambito}|${i.tag}`.toLowerCase())) { saltados++; continue; }
        const nuevoId = `imp_${ambito}_${String(i.id).replace(/\W/g, '')}`;
        const inst = {
          tag: String(i.tag || '').trim(), descripcion: i.desc || '', magnitud: magnitudDe(i.type), unidad: unidadDe(i.type),
          ambito, ubicacion: i.loc || '', modelo: i.model || '', nSerie: '', frecuencia: Number(i.freq) || 30, rango: i.range || '',
          desvMax: i.devMax === '' || i.devMax == null ? null : Number(i.devMax), notas: i.notes || '', activo: true,
          origen: 'importado', creadoPor: firma, creadoEn: Date.now(),
        };
        ops.push({ type: 'set', path: `instrumentos/${nuevoId}`, data: inst });
        nI++;
        const umb = umbralesDe(inst, b.umbrales || this.umbrales);
        b.registros.filter((r) => r.instrId === i.id).forEach((r) => {
          const ev = evaluar([{ patron: num(r.pattern), lectura: num(r.reading) }], umb);
          ops.push({
            type: 'set', path: `calibraciones/imp_${nuevoId}_${String(r.id).replace(/\W/g, '')}`, data: {
              instrumentoId: nuevoId, tag: inst.tag, ambito, unidad: inst.unidad, tipo: r.type === 'Verificación' ? 'verificacion' : 'calibracion',
              fecha: r.date, tecnico: r.tech || '', puntos: ev.puntos, desvMaxPct: ev.desvMaxPct, resultado: ev.resultado,
              criterio: { ok: umb.ok, warn: umb.warn, propio: umb.propio }, ajuste: r.adjust || '', referencia: r.ref || '', lote: '', notas: r.notes || '',
              origen: 'importado', creadoPor: firma, creadoEn: Date.now(),
            },
          });
          nR++;
        });
      }
    }
    for (let k = 0; k < ops.length; k += 400) await this.db.batch(ops.slice(k, k + 400));
    return { instrumentos: nI, registros: nR, saltados };
  }
}

const lista = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : []).filter(Boolean);
const num = (v) => (v === '' || v == null || Number.isNaN(+v) ? null : +v);
function magnitudDe(t = '') {
  const s = t.toLowerCase();
  const m = [['ph', /^ph/], ['redox', /redox/], ['od', /ox[ií]geno/], ['sst', /sst|s[oó]lidos/], ['turbidez', /turbid/], ['caudal', /caudal/],
    ['nivel', /nivel/], ['temperatura', /temperat/], ['conductividad', /conduct/], ['amonio', /amonio|ntk/]].find(([, r]) => r.test(s));
  return m ? m[0] : 'otro';
}
function unidadDe(t = '') { const m = /\(([^)]+)\)/.exec(t); return m ? m[1] : /^ph/i.test(t) ? 'ud. pH' : ''; }
