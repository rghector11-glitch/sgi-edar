import { Model } from '../core/Model.js';
import { distanciaM, PALETA_RUTAS, coord } from '../ui/mapa.js';
import { isoDate } from '../utils/format.js';

export const TIPOS_TRABAJO = ['Inspección', 'Limpieza', 'Mantenimiento', 'Avería', 'Reparación'];
const ESTADO_ANTIGUO = { Operativo: 'operativo', 'Avería': 'averia', 'Reparación': 'reparacion', Mantenimiento: 'mantenimiento' };

/**
 * Red de colectores: rutas, pozos de registro e historial de trabajos con fotos.
 *  - colectores/{id}      { nombre, descripcion, color, orden }
 *  - pozos/{id}           { colector, num, nombre, profundidad, estado, lat, lon, notas }
 *  - pozo_registros/{id}  { colector, pozoId, pozoNum, tipo, fecha, tecnico, resultado, descripcion, nFotos, por, en }
 *  - pozo_fotos/{id}      { registroId, pozoId, colector, data (JPEG base64), orden, por }
 */
export class ColectoresModel extends Model {
  constructor(db) {
    super(db);
    this.colectores = [];
    this.pozos = [];
    this.registros = [];
    this.listo = { c: false, p: false, r: false };
  }

  watchTodo() {
    const emit = () => { if (this.listo.c && this.listo.p && this.listo.r) this.emit('change'); };
    const err = (e) => this.emit('error', e);
    this._unsubs.push(this.db.subscribe('colectores', { orderBy: ['orden', 'asc'] }, (d) => { this.colectores = d; this.listo.c = true; emit(); }, err));
    this._unsubs.push(this.db.subscribe('pozos', { orderBy: ['num', 'asc'] }, (d) => { this.pozos = d; this.listo.p = true; emit(); }, err));
    this._unsubs.push(this.db.subscribe('pozo_registros', { orderBy: ['fecha', 'desc'], limit: 3000 }, (d) => { this.registros = d; this.listo.r = true; emit(); }, err));
  }

  colector(id) { return this.colectores.find((c) => c.id === id); }
  pozo(id) { return this.pozos.find((p) => p.id === id); }
  pozosDe(cid) { return this.pozos.filter((p) => p.colector === cid).sort((a, b) => (a.num ?? 0) - (b.num ?? 0)); }
  registrosDe(pozoId) {
    return this.registros.filter((r) => r.pozoId === pozoId)
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.en || 0) - (a.en || 0));
  }
  colorDe(c) { return c?.color || PALETA_RUTAS[Math.max(0, this.colectores.indexOf(c)) % PALETA_RUTAS.length]; }

  conteo(pozos) {
    const c = { operativo: 0, averia: 0, reparacion: 0, mantenimiento: 0 };
    pozos.forEach((p) => { c[p.estado || 'operativo'] = (c[p.estado || 'operativo'] || 0) + 1; });
    return c;
  }

  resumen() {
    const desde = isoDate(new Date(Date.now() - 30 * 864e5));
    const c = this.conteo(this.pozos);
    return {
      rutas: this.colectores.length, pozos: this.pozos.length, operativos: c.operativo,
      incidencias: c.averia + c.reparacion + c.mantenimiento, averias: c.averia,
      registrosMes: this.registros.filter((r) => r.fecha >= desde).length,
    };
  }

  /** Para el contador del menú: pozos con avería. */
  averias() { return this.pozos.filter((p) => p.estado === 'averia').length; }

  // ── Rutas ──────────────────────────────────────────────────────
  crearColector(datos, firma) {
    const orden = Math.max(0, ...this.colectores.map((c) => c.orden || 0)) + 1;
    const color = datos.color || PALETA_RUTAS[this.colectores.length % PALETA_RUTAS.length];
    return this.db.add('colectores', { ...datos, color, orden, creadoPor: firma, creadoEn: this.db.now() });
  }
  editarColector(id, datos) { return this.db.update(`colectores/${id}`, datos); }

  async borrarColector(id) {
    const fotos = await this.db.query('pozo_fotos', { where: [['colector', '==', id]] });
    const ops = [
      ...fotos.map((f) => ({ type: 'delete', path: `pozo_fotos/${f.id}` })),
      ...this.registros.filter((r) => r.colector === id).map((r) => ({ type: 'delete', path: `pozo_registros/${r.id}` })),
      ...this.pozosDe(id).map((p) => ({ type: 'delete', path: `pozos/${p.id}` })),
      { type: 'delete', path: `colectores/${id}` },
    ];
    for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
  }

  // ── Pozos ──────────────────────────────────────────────────────
  siguienteNum(cid) { return Math.max(0, ...this.pozosDe(cid).map((p) => p.num || 0)) + 1; }

  guardarPozo(cid, datos, id, firma) {
    const base = { ...datos, actualizadoPor: firma, actualizadoEn: this.db.now() };
    if (id) return this.db.update(`pozos/${id}`, base);
    return this.db.add('pozos', { colector: cid, estado: 'operativo', ...base, creadoPor: firma, creadoEn: this.db.now() });
  }

  async borrarPozo(id) {
    const fotos = await this.db.query('pozo_fotos', { where: [['pozoId', '==', id]] });
    const ops = [
      ...fotos.map((f) => ({ type: 'delete', path: `pozo_fotos/${f.id}` })),
      ...this.registrosDe(id).map((r) => ({ type: 'delete', path: `pozo_registros/${r.id}` })),
      { type: 'delete', path: `pozos/${id}` },
    ];
    for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
  }

  // ── Registros de trabajo / incidencias ─────────────────────────
  async registrar(pozo, datos, fotos, firma) {
    const rid = this.db.newId('pozo_registros');
    await this.db.batch([
      { type: 'set', path: `pozo_registros/${rid}`, data: {
        colector: pozo.colector, pozoId: pozo.id, pozoNum: pozo.num ?? null, pozoNombre: pozo.nombre || '',
        tipo: datos.tipo, fecha: datos.fecha, tecnico: datos.tecnico || firma.nombre, resultado: datos.resultado,
        descripcion: datos.descripcion || '', nFotos: fotos.length, por: firma, en: this.db.now(),
      } },
      { type: 'update', path: `pozos/${pozo.id}`, data: { estado: datos.resultado, actualizadoPor: firma, actualizadoEn: this.db.now() } },
    ]);
    // Cada foto en su propio documento (límite de 1 MB por documento en Firestore)
    for (let i = 0; i < fotos.length; i++) {
      await this.db.add('pozo_fotos', { registroId: rid, pozoId: pozo.id, colector: pozo.colector, data: fotos[i], orden: i, por: firma, en: this.db.now() });
    }
    return rid;
  }

  fotosDe(registroId) { return this.db.query('pozo_fotos', { where: [['registroId', '==', registroId]] }).then((l) => l.sort((a, b) => (a.orden || 0) - (b.orden || 0))); }
  fotosColector(cid) { return this.db.query('pozo_fotos', { where: [['colector', '==', cid]] }); }

  async borrarRegistro(id) {
    const fotos = await this.fotosDe(id);
    await this.db.batch([...fotos.map((f) => ({ type: 'delete', path: `pozo_fotos/${f.id}` })), { type: 'delete', path: `pozo_registros/${id}` }]);
  }

  async borrarFoto(foto) {
    const r = this.registros.find((x) => x.id === foto.registroId);
    await this.db.remove(`pozo_fotos/${foto.id}`);
    if (r) await this.db.update(`pozo_registros/${r.id}`, { nFotos: Math.max(0, (r.nFotos || 1) - 1) });
  }

  // ── Importaciones ──────────────────────────────────────────────
  /** Añade los puntos de un KML como pozos numerados desde `desde`. */
  async importarPuntos(cid, puntos, desde, firma) {
    const ops = puntos.map((p, i) => ({ type: 'set', path: `pozos/${this.db.newId('pozos')}`, data: {
      colector: cid, num: desde + i, nombre: `Pozo ${desde + i}`, profundidad: '', estado: 'operativo', lat: p.lat, lon: p.lon,
      notas: p.nombre ? `Importado de KML (${p.nombre})` : 'Importado de KML', creadoPor: firma, creadoEn: Date.now(), actualizadoPor: firma, actualizadoEn: Date.now(),
    } }));
    for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
    return ops.length;
  }

  /** Busca el pozo de una carpeta de fotos por nombre exacto o por su número. */
  pozoDeCarpeta(cid, carpeta) {
    const n = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const ps = this.pozosDe(cid);
    const num = /(\d+)/.exec(carpeta)?.[1];
    return ps.find((p) => n(p.nombre) === n(carpeta)) || (num ? ps.find((p) => String(p.num) === num) : null);
  }

  /** JSON exportado del programa antiguo: «colector» (EDARu), «rutas_colector» y «colectores». */
  analizarAntiguo(json) {
    const lista = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : []).filter(Boolean);
    const rutas = [];
    const raiz = json || {};
    if (raiz.colector?.wells) rutas.push({ clave: '_edaru', nombre: 'Colector EDARu', descripcion: 'Ruta original', wells: lista(raiz.colector.wells), records: raiz.colector.records || {} });
    if (raiz.wells) rutas.push({ clave: '_edaru', nombre: 'Colector EDARu', descripcion: 'Ruta original', wells: lista(raiz.wells), records: raiz.records || {} });
    Object.entries(raiz.rutas_colector || {}).forEach(([id, info]) => {
      let sid = id;
      try { sid = new URL(info.archivo || '', 'https://x/').searchParams.get('ruta') || id; } catch { /* sin url */ }
      const d = raiz.colectores?.[sid] || raiz.colectores?.[id] || {};
      rutas.push({ clave: id, nombre: info.nombre || 'Ruta', descripcion: info.descripcion || '', wells: lista(d.wells), records: d.records || {} });
    });
    return rutas;
  }

  async importarAntiguo(rutas, firma) {
    let nR = 0, nP = 0, nReg = 0;
    for (const r of rutas) {
      const existe = this.colectores.find((c) => c.nombre.toLowerCase() === r.nombre.toLowerCase());
      const cid = existe?.id || `imp_${r.clave.replace(/\W/g, '')}`;
      const ops = [];
      if (!existe) { ops.push({ type: 'set', path: `colectores/${cid}`, data: { nombre: r.nombre, descripcion: r.descripcion, color: PALETA_RUTAS[(this.colectores.length + nR) % PALETA_RUTAS.length], orden: this.colectores.length + nR + 1, origen: 'importado', creadoPor: firma, creadoEn: Date.now() } }); nR++; }
      const yaNums = new Set(this.pozosDe(cid).map((p) => p.num));
      for (const w of r.wells) {
        if (yaNums.has(w.num)) continue;
        const pid = `imp_${cid}_${String(w.id).replace(/\W/g, '')}`;
        ops.push({ type: 'set', path: `pozos/${pid}`, data: {
          colector: cid, num: Number(w.num) || 0, nombre: w.name || `Pozo ${w.num}`, profundidad: w.depth || '', estado: ESTADO_ANTIGUO[w.state] || 'operativo',
          lat: coord(w.lat ?? w.latitude), lon: coord(w.lon ?? w.lng ?? w.longitude), notas: w.notes || '', origen: 'importado', creadoPor: firma, creadoEn: Date.now(), actualizadoPor: firma, actualizadoEn: Date.now(),
        } });
        nP++;
        const recs = Array.isArray(r.records?.[w.id]) ? r.records[w.id] : Object.values(r.records?.[w.id] || {});
        recs.forEach((x) => {
          ops.push({ type: 'set', path: `pozo_registros/imp_${pid}_${String(x.id).replace(/\W/g, '')}`, data: {
            colector: cid, pozoId: pid, pozoNum: Number(w.num) || null, pozoNombre: w.name || '', tipo: TIPOS_TRABAJO.includes(x.type) ? x.type : 'Inspección',
            fecha: x.date || isoDate(), tecnico: x.tech || '', resultado: ESTADO_ANTIGUO[x.result] || 'operativo', descripcion: x.desc || '', nFotos: 0,
            origen: 'importado', por: firma, en: Date.now(),
          } });
          nReg++;
        });
      }
      for (let i = 0; i < ops.length; i += 400) await this.db.batch(ops.slice(i, i + 400));
    }
    return { rutas: nR, pozos: nP, registros: nReg };
  }
}

/** Lee los puntos (Placemark/Point) de un KML, saltando carpetas de rótulos «*_TEXTOS». */
export function puntosKml(texto) {
  const xml = new DOMParser().parseFromString(texto, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('El archivo KML no es válido.');
  const out = [];
  const hijo = (el, tag) => [...el.children].find((c) => c.localName === tag);
  const rec = (el) => {
    for (const c of el.children) {
      if (c.localName === 'Folder' || c.localName === 'Document') {
        if (/_TEXTOS$/i.test(hijo(c, 'name')?.textContent.trim() || '')) continue;
        rec(c);
      } else if (c.localName === 'Placemark') {
        const pt = hijo(c, 'Point'), co = pt && hijo(pt, 'coordinates');
        if (!co) continue;
        const [lon, lat] = co.textContent.trim().split(',').map(Number);
        if (Number.isFinite(lat) && Number.isFinite(lon)) out.push({ nombre: hijo(c, 'name')?.textContent.trim() || '', lat, lon });
      }
    }
  };
  rec(xml.documentElement);
  return out;
}

/** Separa los puntos en tramos cuando hay saltos de más de `umbral` metros. */
export function agruparPuntos(pts, umbral = 300) {
  if (!pts.length) return [];
  const g = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    if (distanciaM(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon) > umbral) g.push([]);
    g.at(-1).push(pts[i]);
  }
  return g;
}
