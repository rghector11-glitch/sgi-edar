import { Model } from '../core/Model.js';
import { diasHasta } from '../utils/format.js';

export const PRIORIDADES = {
  alta:  { texto: 'Alta',  clase: 'bad',  orden: 0 },
  media: { texto: 'Media', clase: 'warn', orden: 1 },
  baja:  { texto: 'Baja',  clase: 'mute', orden: 2 },
};

/** Tareas asignadas por supervisión a los operadores. */
export class TareaModel extends Model {
  watchTodas() {
    return this.watch('tareas', { orderBy: ['creadoEn', 'desc'], limit: 300 });
  }

  /** Pendientes ordenadas: vencidas primero, luego por prioridad y fecha. */
  pendientes(uid = null) {
    return this.items
      .filter((t) => t.estado !== 'completada' && (!uid || t.asignadoA?.uid === uid))
      .sort((a, b) => (diasHasta(a.vence) ?? 999) - (diasHasta(b.vence) ?? 999)
        || PRIORIDADES[a.prioridad].orden - PRIORIDADES[b.prioridad].orden);
  }

  completadas(uid = null) {
    return this.items.filter((t) => t.estado === 'completada' && (!uid || t.asignadoA?.uid === uid))
      .sort((a, b) => (b.completadoEn || 0) - (a.completadoEn || 0));
  }

  vencidas(uid = null) {
    return this.pendientes(uid).filter((t) => (diasHasta(t.vence) ?? 1) < 0);
  }

  crear({ titulo, descripcion, prioridad, vence, asignadoA }, firma) {
    return this.db.add('tareas', {
      titulo, descripcion, prioridad, vence, asignadoA,
      estado: 'pendiente', creadoPor: firma, creadoEn: this.db.now(),
    });
  }

  completar(id, firma, nota = '') {
    return this.db.update(`tareas/${id}`, {
      estado: 'completada', completadoPor: { uid: firma.uid, nombre: firma.nombre }, completadoEn: this.db.now(), nota,
    });
  }

  reabrir(id) {
    return this.db.update(`tareas/${id}`, { estado: 'pendiente', completadoPor: null, completadoEn: null });
  }

  borrar(id) { return this.db.remove(`tareas/${id}`); }
}
