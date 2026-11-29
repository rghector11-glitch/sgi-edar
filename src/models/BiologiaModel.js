import { Model } from '../core/Model.js';

/**
 * Análisis biológicos del fango (colección «biologia»).
 * Las fotos van en una subcolección (biologia/{id}/fotos/{fotoId}), una por
 * documento, para no superar el límite de 1 MB por documento de Firestore
 * y para que el historial cargue rápido sin descargar imágenes.
 */
export class BiologiaModel extends Model {
  watchRecientes(n = 150) {
    return this.watch('biologia', { orderBy: ['fecha', 'desc'], limit: n });
  }

  get(id) { return this.db.get(`biologia/${id}`); }

  async fotos(id) {
    const fs = await this.db.query(`biologia/${id}/fotos`, { orderBy: ['orden', 'asc'] });
    return fs;
  }

  /**
   * Guarda el registro y sincroniza sus fotos.
   * @param {string|null} id   null = nuevo
   * @param {object} datos     registroDesdeEstado(...)
   * @param {{micro:[], lm:[], esp:[]}} fotos  [{ id?, data }]
   */
  async guardar(id, datos, fotos, firma) {
    let docId = id;
    const { analistaNombre, ...resto } = datos;
    const base = { ...resto, analista: { uid: firma.uid, nombre: analistaNombre || firma.nombre } };
    if (!docId) {
      docId = await this.db.add('biologia', { ...base, creadoPor: firma, creadoEn: this.db.now() });
    } else {
      const prev = await this.db.get(`biologia/${docId}`);
      // El analista original se conserva al editar
      if (prev?.analista) base.analista = { ...prev.analista, nombre: analistaNombre || prev.analista.nombre };
      await this.db.set(`biologia/${docId}`, { ...base, creadoPor: prev?.creadoPor || firma, creadoEn: prev?.creadoEn || this.db.now(), modificadoPor: firma, modificadoEn: this.db.now() });
    }

    // Fotos: borrar las quitadas y subir las nuevas
    const existentes = id ? await this.fotos(docId) : [];
    const conservar = new Set(Object.values(fotos).flat().filter((f) => f.id).map((f) => f.id));
    for (const f of existentes) if (!conservar.has(f.id)) await this.db.remove(`biologia/${docId}/fotos/${f.id}`);
    let orden = 0;
    for (const [seccion, lista] of Object.entries(fotos)) {
      for (const f of lista) {
        orden++;
        if (f.id) {
          if (existentes.find((e) => e.id === f.id)?.orden !== orden) await this.db.update(`biologia/${docId}/fotos/${f.id}`, { orden });
        } else {
          f.id = await this.db.add(`biologia/${docId}/fotos`, { seccion, data: f.data, orden, subidoPor: firma.uid });
        }
      }
    }
    return docId;
  }

  async borrar(id) {
    const fs = await this.fotos(id);
    for (const f of fs) await this.db.remove(`biologia/${id}/fotos/${f.id}`);
    await this.db.remove(`biologia/${id}`);
  }
}

/** Reduce una foto a 1280 px y JPEG 72 % (≈150–250 KB). */
export function comprimirFoto(file, max = 1280, q = 0.72) {
  return new Promise((res) => {
    const rd = new FileReader();
    rd.onload = (ev) => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q));
      };
      im.onerror = () => res(null);
      im.src = ev.target.result;
    };
    rd.onerror = () => res(null);
    rd.readAsDataURL(file);
  });
}
