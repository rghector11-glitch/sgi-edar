import { Model } from '../core/Model.js';

/** Flujo de una no conformidad (ISO 9001/14001, apartado 10.2). */
export const ESTADOS_NC = {
  abierta:         { texto: 'Abierta',          clase: 'bad',  orden: 0 },
  en_tratamiento:  { texto: 'En tratamiento',   clase: 'warn', orden: 1 },
  verificacion:    { texto: 'Verificar eficacia', clase: 'info', orden: 2 },
  cerrada:         { texto: 'Cerrada',          clase: 'ok',   orden: 3 },
};
export const GRAVEDAD_NC = {
  menor: { texto: 'Menor', clase: 'mute' },
  mayor: { texto: 'Mayor', clase: 'warn' },
  critica: { texto: 'Crítica', clase: 'bad' },
};
export const ORIGEN_NC = {
  analitica: 'Resultado analítico', proceso: 'Incidencia de proceso', equipo: 'Avería de equipo',
  auditoria: 'Auditoría', reclamacion: 'Reclamación', otro: 'Otro',
};

export class NoConformidadModel extends Model {
  watchTodas() {
    return this.watch('no_conformidades', { orderBy: ['abiertaEn', 'desc'], limit: 300 });
  }

  abiertas() { return this.items.filter((n) => n.estado !== 'cerrada'); }

  /** Código correlativo por año: NC-2026-001 */
  siguienteCodigo() {
    const y = new Date().getFullYear();
    const n = this.items.map((x) => x.codigo || '').filter((c) => c.startsWith(`NC-${y}-`))
      .map((c) => parseInt(c.split('-')[2], 10) || 0);
    return `NC-${y}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0')}`;
  }

  abrir(datos, firma) {
    return this.db.add('no_conformidades', {
      ...datos, codigo: this.siguienteCodigo(), estado: 'abierta',
      abiertaPor: firma, abiertaEn: this.db.now(),
      historial: [{ en: Date.now(), por: firma.nombre, texto: 'Abierta' }],
    });
  }

  async actualizar(nc, cambios, firma, textoHistorial) {
    const historial = [...(nc.historial || [])];
    if (textoHistorial) historial.push({ en: Date.now(), por: firma.nombre, texto: textoHistorial });
    const extra = cambios.estado === 'cerrada' ? { cerradaEn: this.db.now(), cerradaPor: firma } : {};
    await this.db.update(`no_conformidades/${nc.id}`, { ...cambios, ...extra, historial });
  }
}
