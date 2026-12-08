import { Model } from '../core/Model.js';

/**
 * Copia de seguridad y restablecimiento de los datos de la instalación.
 * Los usuarios y la configuración nunca se borran desde aquí.
 */
export const GRUPOS = [
  { k: 'explotacion', t: 'Datos de explotación', d: 'Caudales, energía y reactor diarios, más el historial de cargas de Excel', cols: ['explotacion', 'cargas'] },
  { k: 'calidad', t: 'Control de calidad', d: 'Analíticas y no conformidades', cols: ['analiticas', 'no_conformidades'] },
  { k: 'biologia', t: 'Biología del fango', d: 'Análisis microscópicos con sus fotos', cols: ['biologia'] },
  { k: 'sms', t: 'SMS diario', d: 'Partes guardados', cols: ['sms'] },
  { k: 'tareas', t: 'Tareas', d: 'Tareas asignadas y completadas', cols: ['tareas'] },
  { k: 'calibraciones', t: 'Calibraciones', d: 'Instrumentos y registros (los criterios de aceptación se conservan)', cols: ['instrumentos', 'calibraciones'] },
  { k: 'colectores', t: 'Colectores', d: 'Rutas, pozos, historial de trabajos y fotos', cols: ['colectores', 'pozos', 'pozo_registros', 'pozo_fotos'] },
  { k: 'inventario', t: 'Inventario', d: 'Almacenes, artículos, movimientos y pedidos', cols: ['almacenes', 'articulos', 'inv_movimientos', 'pedidos'] },
];
/** Configuración: va en la copia y se puede restaurar aparte. */
const CONFIG_DOCS = ['config/publico', 'config/instalacion'];
const CONFIG_COLS = ['cal_config', 'reactor_param'];
export const FORMATO = 'sgi-edar-copia';

export class CopiaModel extends Model {
  /** Lee todo y devuelve el objeto de la copia. */
  async crear(nombre, avisar = () => {}) {
    const colecciones = {};
    const leer = async (col) => { avisar(`Leyendo ${col}…`); colecciones[col] = await this.db.volcar(col); };
    for (const g of GRUPOS) for (const col of g.cols) await leer(col);
    for (const b of colecciones.biologia || []) {
      const sub = `biologia/${b.id}/fotos`;
      const fotos = await this.db.volcar(sub);
      if (fotos.length) colecciones[sub] = fotos;
    }
    for (const col of CONFIG_COLS) await leer(col);
    avisar('Leyendo configuración y usuarios…');
    const config = {};
    for (const p of CONFIG_DOCS) { const d = await this.db.get(p); if (d) { const { id, ...data } = d; config[p] = data; } }
    const usuarios = await this.db.volcar('usuarios').catch(() => []);
    return { formato: FORMATO, version: 1, creada: new Date().toISOString(), instalacion: nombre || '', config, usuarios, colecciones };
  }

  /** Cuenta documentos por grupo (de una copia o de la base de datos actual). */
  static resumen(copia) {
    const c = copia.colecciones || {};
    const out = GRUPOS.map((g) => ({ ...g, n: g.cols.reduce((s, col) => s + (c[col]?.length || 0), 0) }));
    const nConfig = Object.keys(copia.config || {}).length + CONFIG_COLS.reduce((s, col) => s + (c[col]?.length || 0), 0);
    return { grupos: out, nConfig, nUsuarios: (copia.usuarios || []).length };
  }

  static valida(json) { return json && json.formato === FORMATO && json.colecciones && typeof json.colecciones === 'object'; }

  /** Borra los grupos indicados. Devuelve el nº de documentos borrados. */
  async vaciar(claves, avisar = () => {}) {
    let n = 0;
    for (const g of GRUPOS.filter((x) => claves.includes(x.k))) {
      for (const col of g.cols) {
        if (col === 'biologia') {
          const docs = await this.db.volcar('biologia');
          for (const b of docs) n += await this.db.vaciar(`biologia/${b.id}/fotos`);
        }
        avisar(`Borrando ${col}…`);
        n += await this.db.vaciar(col);
      }
    }
    return n;
  }

  /** Restaura de una copia los grupos indicados (y la configuración si se pide). */
  async restaurar(copia, claves, conConfig, avisar = () => {}) {
    const c = copia.colecciones || {};
    let n = 0;
    for (const g of GRUPOS.filter((x) => claves.includes(x.k))) {
      for (const col of g.cols) {
        const docs = c[col] || [];
        if (!docs.length) continue;
        avisar(`Restaurando ${col} (${docs.length})…`);
        await this.db.restaurar(col, docs);
        n += docs.length;
        if (col === 'biologia') {
          for (const sub of Object.keys(c).filter((k) => k.startsWith('biologia/'))) { await this.db.restaurar(sub, c[sub]); n += c[sub].length; }
        }
      }
    }
    if (conConfig) {
      avisar('Restaurando configuración…');
      for (const [p, data] of Object.entries(copia.config || {})) { await this.db.set(p, data, { merge: true }); n++; }
      for (const col of CONFIG_COLS) if (c[col]?.length) { await this.db.restaurar(col, c[col]); n += c[col].length; }
    }
    return n;
  }
}
