import { icon } from './icons.js';
import { escapeHtml as e, num, pct, fechaCorta, diasHasta } from '../utils/format.js';
import { ESTADOS } from '../models/calidad.js';
import { PRIORIDADES } from '../models/TareaModel.js';

/** Fragmentos de HTML reutilizados por varias vistas. */

export const tag = (texto, clase = 'mute', plain = false) => `<span class="tag ${clase}${plain ? ' plain' : ''}">${e(texto)}</span>`;

export const estadoTag = (estado) => { const s = ESTADOS[estado] || ESTADOS.sin_dato; return tag(s.texto, s.clase); };

/** Barras «% del límite» por parámetro. */
export function barrasParametros(parametros) {
  if (!parametros.length) return `<div class="empty">${icon('flask', 32)}<b>Sin datos</b></div>`;
  return parametros.map((p) => {
    const w = p.ratio === null ? 0 : Math.min(p.ratio, 1.5) / 1.5 * 100;
    const cls = p.estado === 'incumple' || p.estado === 'alarma' ? 'bad' : p.estado === 'vigilar' ? 'warn' : '';
    const sub = p.salida === null ? '' : p.rendimiento !== null ? ` · rend. ${num(p.rendimiento, 0)} %` : ' · sin entrada';
    // Prueba no realizada ese día → se muestra 0
    const valor = p.salida === null ? 0 : p.salida;
    return `<div class="param">
      <div class="n"><b>${e(p.nombre)}</b><span>lím. ${num(p.limite, p.decimales)} ${e(p.unidad)}</span></div>
      <div><div class="bar"><i class="${cls}" style="width:${w}%"></i><span class="lim" style="left:${100 / 1.5}%"></span></div></div>
      <div class="v"><b class="${cls ? 'c-' + cls : p.salida === null ? 'muted' : ''}">${num(valor, p.decimales)}</b><span>${p.salida === null ? 'No realizada ese día' : pct(p.ratio * 100) + sub}</span></div>
    </div>`;
  }).join('') + '<div class="param" style="padding-top:0"><span></span><div class="bar-legend"><span>0</span><span style="margin-left:auto;margin-right:calc(33.3% - 18px)">límite</span><span>150 %</span></div><span></span></div>';
}

export function bannerEstado(ev, fecha, planta) {
  const map = {
    ok: ['ok', 'check', 'Efluente conforme', 'Todos los parámetros cumplen el RD 509/1996.'],
    vigilar: ['warn', 'alert', 'Conforme · aviso amarillo', `${ev.nVigilar} parámetro(s) fuera del umbral de aviso de la línea.`],
    alarma: ['bad', 'alert', 'Conforme · alarma roja', `${ev.nAlarma} parámetro(s) en alarma (umbral interno). El vertido cumple: el color no acredita incumplimiento.`],
    incumple: ['bad', 'alert', 'Incumplimiento de vertido', `${ev.nIncumple} parámetro(s) superan el límite y no alcanzan el rendimiento mínimo.`],
    sin_dato: fecha
      ? ['mute', 'flask', 'Sin analítica ese día', 'El último día cargado no tiene resultados de laboratorio del efluente.']
      : ['mute', 'flask', 'Sin datos recientes', 'Registra una analítica o carga el Excel diario para ver el estado del efluente.'],
  };
  const [c, ic, t, s] = map[ev.estado];
  return `<div class="status ${c}"><div class="dot">${icon(ic, 20)}</div>
    <div><b>${t}</b><span>${s}</span></div>
    <div class="r muted" style="text-align:right;font-size:12px">${fecha ? 'Datos del ' + fechaCorta(fecha) : ''}<br>${e(planta || '')}</div></div>`;
}

export function kpi({ ico, cls = '', lbl, val, unit = '', sub = '' }) {
  return `<div class="card kpi"><div class="top"><div class="ico ${cls}">${icon(ico, 18)}</div><div class="lbl">${e(lbl)}</div></div>
    <div class="val">${val}${unit ? `<small>${e(unit)}</small>` : ''}</div><div class="sub">${sub}</div></div>`;
}

export function venceTxt(iso) {
  const d = diasHasta(iso);
  if (d === null) return '<span class="muted">Sin fecha</span>';
  if (d < 0) return `<span style="color:var(--bad);font-weight:700">Vencida hace ${-d} d</span>`;
  if (d === 0) return '<span style="color:var(--warn);font-weight:700">Vence hoy</span>';
  if (d === 1) return '<span style="color:var(--warn)">Vence mañana</span>';
  return `<span class="muted">Vence ${fechaCorta(iso)}</span>`;
}

/** Fila de tarea con casilla para completar. */
export function tareaItem(t, { puedeCompletar, mostrarAsignado = true, acciones = '' }) {
  const done = t.estado === 'completada';
  const pr = PRIORIDADES[t.prioridad] || PRIORIDADES.media;
  return `<div class="li" data-id="${e(t.id)}">
    <button class="chk ${done ? 'on' : ''}" data-act="toggle" ${puedeCompletar ? '' : 'disabled'} aria-label="${done ? 'Reabrir' : 'Completar'} tarea">${icon('check', 14)}</button>
    <div class="main-t"><b style="${done ? 'text-decoration:line-through;color:var(--mute)' : ''}">${e(t.titulo)}</b>
      <span>${mostrarAsignado ? e(t.asignadoA?.nombre || 'Sin asignar') + ' · ' : ''}${done ? 'Completada por ' + e(t.completadoPor?.nombre || '') : venceTxt(t.vence)}</span></div>
    ${tag(pr.texto, pr.clase)}${acciones}
  </div>`;
}

export const vacio = (ico, titulo, texto = '') => `<div class="empty">${icon(ico, 34)}<b>${e(titulo)}</b><span>${e(texto)}</span></div>`;
