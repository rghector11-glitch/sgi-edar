import { fechaCorta, num } from '../utils/format.js';
import { ESTADOS } from './calidad.js';

/**
 * Centro de avisos: reúne en una lista todo lo que requiere atención.
 * nivel: 'bad' (rojo, actuar ya) · 'warn' (ámbar, vigilar)
 * Cada aviso: { nivel, grupo, icono, titulo, detalle, ruta }
 */
export const GRUPOS_AVISO = {
  calidad: { t: 'Calidad del efluente', icono: 'flask' },
  calibraciones: { t: 'Calibraciones', icono: 'gauge' },
  tareas: { t: 'Tareas', icono: 'check' },
  colectores: { t: 'Colectores', icono: 'map' },
  inventario: { t: 'Inventario', icono: 'box' },
  nc: { t: 'No conformidades', icono: 'alert' },
};

export function construirAvisos({ calidad = [], calibraciones = null, tareas = null, uid = null, colectores = null, inventario = null, nc = null }) {
  const out = [];

  // Calidad: la última analítica de cada línea (incumple · alarma · aviso)
  calidad.forEach(({ planta, analitica, ev }) => {
    if (!analitica || !ev || !['incumple', 'alarma', 'vigilar'].includes(ev.estado)) return;
    const malos = ev.parametros.filter((p) => ['incumple', 'alarma', 'vigilar'].includes(p.estado));
    const lista = malos.map((p) => `${p.nombre} ${num(p.salida, p.decimales)}${p.alertaRend && p.alertaRend !== 'ok' && p.alertaConc === 'ok' ? ` (rend. ${num(p.rendimiento, 1)} %)` : ''}`).join(' · ');
    out.push({
      nivel: ev.estado === 'vigilar' ? 'warn' : 'bad', grupo: 'calidad', planta: planta.id, estado: ev.estado,
      titulo: `${ESTADOS[ev.estado].texto} · ${planta.nombre}`,
      detalle: `${lista} · analítica del ${fechaCorta(analitica.fecha)}`,
      ruta: '/analiticas',
    });
  });

  // Calibraciones vencidas o que vencen en ≤ 3 días
  calibraciones?.lista().filter((i) => ['vencido', 'critico'].includes(i.est.venc.k)).forEach((i) => out.push({
    nivel: 'bad', grupo: 'calibraciones', titulo: `${i.tag}${i.descripcion ? ' · ' + i.descripcion : ''}`, detalle: i.est.venc.texto, ruta: '/calibraciones',
  }));

  // Tareas vencidas (rojo) y que vencen hoy (ámbar)
  if (tareas) {
    const vencidas = new Set(tareas.vencidas(uid).map((t) => t.id));
    tareas.pendientes(uid).forEach((t) => {
      const hoy = t.vence && t.vence === new Date().toISOString().slice(0, 10);
      if (!vencidas.has(t.id) && !hoy) return;
      out.push({
        nivel: vencidas.has(t.id) ? 'bad' : 'warn', grupo: 'tareas', titulo: t.titulo,
        detalle: `${vencidas.has(t.id) ? 'Vencida el ' + fechaCorta(t.vence) : 'Vence hoy'}${t.asignadoA?.nombre ? ' · ' + t.asignadoA.nombre : ''}`, ruta: '/tareas',
      });
    });
  }

  // Pozos en avería
  colectores?.pozos.filter((p) => p.estado === 'averia').forEach((p) => {
    const ruta = colectores.colectores.find((c) => c.id === p.colector);
    out.push({ nivel: 'bad', grupo: 'colectores', titulo: `${p.nombre || 'Pozo ' + (p.num ?? '')} en avería`, detalle: ruta?.nombre || '', ruta: ruta ? `/colectores/${ruta.id}` : '/colectores' });
  });

  // Inventario: sin stock (rojo), stock bajo y caducidad (ámbar)
  inventario?.lista().forEach((a) => {
    if (a.est.k === 'sin' || a.est.k === 'bajo') {
      out.push({ nivel: a.est.k === 'sin' ? 'bad' : 'warn', grupo: 'inventario', titulo: a.nombre,
        detalle: `${a.est.texto} · quedan ${num(Number(a.cantidad) || 0, 0)}${a.minimo ? ` (mín. ${num(Number(a.minimo), 0)})` : ''}${a.ped ? ' · pedido en curso' : ''}`, ruta: '/inventario' });
    }
    if (a.cad && a.cad.k !== 'ok') out.push({ nivel: a.cad.k === 'caducado' ? 'bad' : 'warn', grupo: 'inventario', titulo: a.nombre, detalle: a.cad.texto, ruta: '/inventario' });
  });

  // No conformidades abiertas
  nc?.abiertas().forEach((n) => out.push({
    nivel: n.gravedad === 'critica' ? 'bad' : 'warn', grupo: 'nc',
    titulo: `${n.codigo ? n.codigo + ' · ' : ''}${n.titulo}`, detalle: `Abierta${n.abiertaEn ? ' el ' + fechaCorta(new Date(typeof n.abiertaEn === 'number' ? n.abiertaEn : n.abiertaEn?.toMillis?.() ?? Date.now()).toISOString().slice(0, 10)) : ''}${n.abiertaPor?.nombre ? ' por ' + n.abiertaPor.nombre : ''}`, ruta: '/no-conformidades',
  }));

  const orden = Object.keys(GRUPOS_AVISO);
  return out.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'bad' ? -1 : 1) || orden.indexOf(a.grupo) - orden.indexOf(b.grupo));
}
