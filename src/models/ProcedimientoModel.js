import { Model } from '../core/Model.js';
import { PROCEDIMIENTOS, PROC_BY_ID, CATEGORIAS } from './procedimientos/datos.js';
import { CALCULADORAS } from './procedimientos/calculos.js';

/**
 * Procedimientos de laboratorio. El contenido es estático (viene con la
 * aplicación), así que no necesita Firestore ni reglas de seguridad.
 */
export class ProcedimientoModel extends Model {
  categorias() { return CATEGORIAS; }

  lista({ q = '', cat = '' } = {}) {
    const t = normalizar(q);
    return PROCEDIMIENTOS.filter((p) => {
      if (cat && p.categoria !== cat) return false;
      if (!t) return true;
      const texto = normalizar([p.titulo, p.corto, p.subtitulo, p.metodo, p.muestra, p.unidad, ...p.tags, ...p.materiales].join(' '));
      return texto.includes(t);
    });
  }

  get(id) { return PROC_BY_ID[id] || null; }

  calculadora(p) { return p?.calc ? CALCULADORAS[p.calc] : null; }

  calcular(p, valores, umbrales) {
    const c = this.calculadora(p);
    return c ? c.calcular(valores, umbrales) : [];
  }

  /** Procedimiento anterior y siguiente (para navegar entre fichas). */
  vecinos(id) {
    const i = PROCEDIMIENTOS.findIndex((p) => p.id === id);
    return { prev: PROCEDIMIENTOS[i - 1] || null, next: PROCEDIMIENTOS[i + 1] || null };
  }
}

const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
