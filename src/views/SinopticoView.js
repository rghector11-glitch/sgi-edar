import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num, fechaCorta, fechaLarga } from '../utils/format.js';

const ESTADO_TXT = { ok: 'en rango', warn: 'aviso', bad: 'alarma' };
const lv = (n) => (n === 'bad' ? 'bad' : n === 'warn' ? 'warn' : n === 'ok' ? 'ok' : 'nd');
const nivelCal = (estado) => (estado === 'incumple' || estado === 'alarma' ? 'bad' : estado === 'vigilar' ? 'warn' : estado === 'ok' ? 'ok' : null);
const GLIFO = { ok: '●', warn: '▲', bad: '⛔', nd: '○' };
const uCorta = (u) => String(u || '').split(' ')[0];
// Módulo que abre cada etapa de la maqueta 3D al pulsarla
const RUTA_3D = { entrada: '/analiticas', reactor: '/reactor', decantador: '/reactor', recirc: '/reactor', purga: '/reactor', arqueta: '/analiticas', centrifuga: '/procedimientos/sequedad', silo: '/procedimientos/sequedad' };
/** Valores de cada etapa para las etiquetas de la maqueta 3D: [nombre, valor, nivel]. */
function etiquetas3d({ R, RE, C, P, estCal, incumplen, F, M }) {
  const n = (v, d, u) => (v == null || Number.isNaN(Number(v)) ? null : `${num(Number(v), d)}${u ? ' ' + u : ''}`);
  const peor = (vals) => (vals.some((x) => x[2] === 'bad') ? 'bad' : vals.some((x) => x[2] === 'warn') ? 'warn' : vals.some((x) => x[2] === 'ok') ? 'ok' : null);
  const fila = (id, vals) => { const v = vals.filter((x) => x[1] != null); return { id, valores: v, nivel: peor(v) }; };
  const p = (id, t) => { const x = P[id]; return x ? [t, n(x.salida, x.decimales ?? 0, uCorta(x.unidad)), nivelCal(x.estado)] : [t, null]; };
  return [
    fila('entrada', [['Caudal', n(R?.q, 0, 'm³/d')], ['DQO', n(Number(C?.entrada?.dqo) || null, 0, 'mg/L')]]),
    fila('reactor', [['O₂', n(R?.od, 1, 'mg/L'), RE.od], ['SS', n(R?.mlss, 0, 'mg/L'), RE.mlss], ['Edad', n(R?.edad, 1, 'd'), RE.edad], ['IVF', n(R?.ivf, 0, 'mL/g'), RE.ivf]]),
    fila('decantador', [['Lecho', n(R?.lecho, 0, '%')]]),
    fila('arqueta', [['Estado', C ? (incumplen.length ? 'No conforme' : estCal === 'warn' ? 'Aviso' : 'Conforme') : null, estCal], p('dqo', 'DQO'), p('sst', 'SS'), ...(incumplen.length ? [[incumplen.join(', '), 'supera', 'bad']] : [])]),
    fila('recirc', [['Recirc.', n(R?.ir, 0, '%'), RE.ir]]),
    fila('purga', [['Purga', n(R?.qPur, 0, 'm³/d')]]),
    fila('centrifuga', [['Sequedad', n(F?.sequedad, 1, '%'), F?.nivel]]),
    fila('silo', [['Este mes', M?.toneladas != null ? `${num(M.toneladas, 1)} t` : null]]),
  ];
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/**
 * Ficha de valor dentro del SVG: etiqueta pequeña arriba, valor grande, color según nivel.
 * x, y = esquina superior izquierda; w = ancho.
 */
function ficha(x, y, w, etiqueta, valor, unidad, n, dec = 1) {
  const v = valor == null || Number.isNaN(valor) ? '—' : num(valor, dec);
  return `<g class="sn-f ${lv(n)}" transform="translate(${x} ${y})"><title>${e(etiqueta)}: ${e(v)} ${e(unidad || '')}${n ? ' · ' + ESTADO_TXT[n] : ''}</title>
    <rect width="${w}" height="46" rx="10"/><circle class="dot" cx="${w - 12}" cy="12" r="4"/>
    <text class="l" x="10" y="16">${e(etiqueta)}</text>
    <text class="v" x="10" y="37">${e(v)}<tspan class="u" dx="4">${e(v === '—' ? '' : unidad || '')}</tspan></text></g>`;
}

/**
 * Sala de control: el sinóptico en el centro, la arqueta de salida a la izquierda,
 * alertas, energía y lo que toca hoy a la derecha, y el resumen del mes abajo.
 */
export class SinopticoView extends View {
  render({ lineas, linea, fecha, hoy, rotar, sonido, multi, vista3d }) {
    this.root.innerHTML = this.html`
      <div class="sc" data-sc>
        <div class="sc-top">
          <div class="sc-tit">${raw(icon('drop', 22))}<h2>Sala de control</h2></div>
          ${raw(multi ? `<div class="sc-lineas">${lineas.map((l) => `<button class="sc-chip ${l.id === linea ? 'on' : ''}" data-linea="${e(l.id)}"><span>${e(l.nombre)}</span><i class="sc-dot" data-dot="${e(l.id)}"></i><b class="sc-prog"><b></b></b></button>`).join('')}</div>
            <button class="sc-rot" data-rotar title="Alternar las líneas automáticamente"><span data-rot-txt></span>${icon(rotar ? 'pausa' : 'play', 13)}</button>` : '')}
          <div class="sc-acc">
            <div class="sn-fecha">
              <button class="icon-btn sn-prev" data-dia="-1" title="Día anterior" aria-label="Día anterior">${raw(icon('chevron', 16))}</button>
              <input type="date" class="input" data-fecha value="${fecha}" max="${hoy}" aria-label="Fecha">
              <button class="icon-btn" data-dia="1" title="Día siguiente" aria-label="Día siguiente" ${fecha >= hoy ? 'disabled' : ''}>${raw(icon('chevron', 16))}</button>
              <button class="btn btn-ghost btn-sm" data-hoy ${fecha >= hoy ? 'hidden' : ''}>Hoy</button>
            </div>
            <button class="icon-btn" data-sonido title="${sonido ? 'Aviso sonoro activado' : 'Aviso sonoro desactivado'}" aria-label="Aviso sonoro">${raw(icon(sonido ? 'sonido' : 'mudo', 18))}</button>
            <div class="sc-seg" role="group" aria-label="Tipo de vista"><button data-vista="2d" class="${vista3d ? '' : 'on'}">Esquema</button><button data-vista="3d" class="${vista3d ? 'on' : ''}">3D</button></div>
            <button class="icon-btn" data-completa title="Pantalla completa (Esc para salir)" aria-label="Pantalla completa">${raw(icon('expandir', 18))}</button>
            <button class="btn btn-sm sc-mon" data-monitor title="Vista fija de toda la planta para dejarla en una pantalla y verla de lejos">${raw(icon('flujo', 16))}<span>Modo monitor</span></button>
          </div>
          <div class="sc-reloj"><b data-hora>--:--</b><small data-hoytxt></small></div>
        </div>
        <div data-alarma></div>
        <div data-cuerpo><div class="skeleton" style="height:640px"></div></div>
      </div>`;
    this.on('click', '[data-linea]', (ev, b) => this.fire('linea', b.dataset.linea));
    this.on('click', '[data-ir]', (ev, el) => this.fire('ir', el.dataset.ir));
    this.on('change', '[data-fecha]', (ev, el) => this.fire('fecha', el.value));
    this.on('click', '[data-dia]', (ev, b) => this.fire('dia', Number(b.dataset.dia)));
    this.on('click', '[data-hoy]', () => this.fire('fecha', hoy));
    this.on('click', '[data-rotar]', () => this.fire('rotar'));
    this.on('click', '[data-sonido]', () => this.fire('sonido'));
    this.on('click', '[data-completa]', () => this.fire('completa'));
    this.on('click', '[data-vista]', (ev, b) => this.fire('vista', b.dataset.vista));
    this.on('click', '[data-monitor]', () => this.fire('monitor'));
    // Mensajes de la maqueta 3D (misma web): lista para recibir datos, o pulsaron una etapa
    this._onMsg = (ev) => {
      const fr = this.$('iframe.sc-3d');
      if (ev.origin !== location.origin || !fr || ev.source !== fr.contentWindow || !ev.data) return;
      if (ev.data.tipo === 'sgi-listo') this.enviar3d();
      if (ev.data.tipo === 'sgi-etapa' && RUTA_3D[ev.data.id]) this.fire('ir', RUTA_3D[ev.data.id]);
    };
    window.addEventListener('message', this._onMsg);
    this._onFs = () => { if (!document.fullscreenElement && this.$('[data-sc]')?.classList.contains('monitor')) this.fire('monitor', false); };
    document.addEventListener('fullscreenchange', this._onFs);
    this._onKey = (ev) => { if (ev.key === 'Escape' && this.$('[data-sc]')?.classList.contains('monitor')) this.fire('monitor', false); };
    document.addEventListener('keydown', this._onKey);
    this.on('keydown', '[data-ir]', (ev, el) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.fire('ir', el.dataset.ir); } });
  }

  setLinea(id) { this.$$('[data-linea]').forEach((x) => x.classList.toggle('on', x.dataset.linea === id)); }

  setFecha(fecha, hoy) {
    const i = this.$('[data-fecha]'); if (i) i.value = fecha;
    const sig = this.$('[data-dia="1"]'); if (sig) sig.disabled = fecha >= hoy;
    const h = this.$('[data-hoy]'); if (h) h.hidden = fecha >= hoy;
    this.$('[data-cuerpo]')?.classList.add('cargando');
  }

  setSonido(on) {
    const b = this.$('[data-sonido]');
    if (b) { b.innerHTML = icon(on ? 'sonido' : 'mudo', 18); b.title = on ? 'Aviso sonoro activado' : 'Aviso sonoro desactivado'; }
    const t = this.$('[data-sonidotxt]'); if (t) t.textContent = on ? 'Aviso sonoro activado' : 'Aviso sonoro desactivado';
  }

  setReloj({ ahora, rotar, restante, total, linea }) {
    const h = this.$('[data-hora]'); if (h) h.textContent = ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const d = this.$('[data-hoytxt]');
    if (d) d.textContent = `${DIAS[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${String(ahora.getMonth() + 1).padStart(2, '0')}${this._diaDatos ? ' · datos del ' + this._diaDatos : ''}`;
    const r = this.$('[data-rot-txt]');
    if (r) r.textContent = rotar ? `Cambia de línea en ${restante} s` : 'Línea fija';
    const btn = this.$('[data-rotar]');
    if (btn && btn._rot !== rotar) { btn._rot = rotar; btn.querySelector('svg')?.remove(); btn.insertAdjacentHTML('beforeend', icon(rotar ? 'pausa' : 'play', 13)); btn.title = rotar ? 'Dejar fija esta línea' : 'Alternar las líneas automáticamente'; }
    this.$$('[data-linea]').forEach((x) => {
      const p = x.querySelector('.sc-prog b');
      if (p) p.style.width = rotar && x.dataset.linea === linea ? `${Math.round(((total - restante) / total) * 100)}%` : '0%';
    });
  }

  pantallaCompleta() {
    const el = this.$('[data-sc]');
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el?.requestFullscreen?.().catch(() => {});
  }

  error(msg) {
    this.$('[data-cuerpo]')?.classList.remove('cargando');
    const a = this.$('[data-alarma]');
    if (a) a.innerHTML = `<div class="sc-alarma warn">${icon('alert', 18)}<b>${e(msg)}</b></div>`;
  }

  renderSala(d) {
    const { fecha, avisarAtraso, linea, dia, reactor: R, calidad: C, energia: E, fangos: F, umb, alertas, hoy, estadoLineas, sonido, mes: M } = d;
    this.$('[data-cuerpo]')?.classList.remove('cargando');
    const atrasado = (f) => avisarAtraso && f && f < fecha;
    this._diaDatos = dia ? fechaCorta(dia).slice(0, 5) : null;
    Object.entries(estadoLineas).forEach(([id, n]) => { const x = this.$(`[data-dot="${CSS.escape(id)}"]`); if (x) { x.className = 'sc-dot ' + n; x.textContent = ''; } });

    // ── Franja de alarma ──
    const malas = alertas.filter((a) => a.nivel === 'bad');
    const princ = malas[0];
    this.$('[data-alarma]').innerHTML = princ
      ? `<div class="sc-alarma bad" ${princ.ruta ? `data-ir="${e(princ.ruta)}" role="link" tabindex="0"` : ''}><span class="sc-ico">⛔</span><b>${e(princ.titulo)}</b><span class="sc-det">${e(princ.detalle || '')}</span>${malas.length > 1 ? `<span class="sc-mas">+${malas.length - 1} alarma${malas.length > 2 ? 's' : ''}</span>` : ''}<span class="sc-son" data-sonidotxt>${sonido ? 'Aviso sonoro activado' : 'Aviso sonoro desactivado'}</span></div>`
      : `<div class="sc-alarma ok"><span class="sc-ico">●</span><b>Todo en regla</b><span class="sc-det">Sin alarmas en ${e(linea?.nombre || 'la planta')}${alertas.length ? ` · ${alertas.length} aviso${alertas.length > 1 ? 's' : ''} por vigilar` : ''}</span></div>`;

    // ── Arqueta de salida (izquierda) ──
    const P = Object.fromEntries((C?.params || []).map((p) => [p.id, p]));
    const filas = [['dbo5', 'DBO₅'], ['dqo', 'DQO'], ['sst', 'SS'], ['nt', 'N total'], ['pt', 'P total']].map(([id, t]) => {
      const p = P[id];
      const pct = p?.ratio != null ? Math.round(p.ratio * 100) : null;
      return { t, v: p?.salida, dec: p?.decimales ?? 0, u: uCorta(p?.unidad), n: p ? nivelCal(p.estado) : null, w: pct, txt: pct != null ? `${pct} % lím.` : '' };
    });
    const ex = (k) => (C?.extra?.[k] == null || C.extra[k] === '' ? null : Number(C.extra[k]));
    const ph = ex('ph'), tb = ex('turb');
    const uPh = umb.ph, uTb = umb.turb;
    filas.push({ t: 'pH', v: ph, dec: 1, u: '', n: C?.nivelExtra?.ph, w: ph != null && uPh?.tipo === 'rango' ? Math.max(0, Math.min(100, ((ph - uPh.r[0]) / (uPh.r[1] - uPh.r[0])) * 100)) : null, txt: uPh?.tipo === 'rango' ? `rango ${num(uPh.a[0], 1)}–${num(uPh.a[1], 1)}` : '', marca: true });
    filas.push({ t: 'Turbidez', v: tb, dec: 1, u: 'NTU', n: C?.nivelExtra?.turb, w: tb != null && uTb?.r ? Math.round((tb / uTb.r) * 100) : null, txt: uTb?.r ? `aviso > ${num(uTb.a, 0)}` : '' });
    const rend = [['dbo5', 'DBO₅'], ['dqo', 'DQO'], ['sst', 'SS']].map(([id, t]) => ({ t, p: P[id] })).filter((x) => x.p?.rendimiento != null);
    const izq = `<section class="card sc-col sc-arq">
      <div class="sc-h"><h3>Arqueta de salida</h3><small>${C ? `Analítica del ${fechaCorta(C.fecha)}${atrasado(C.fecha) ? ' · la última hasta esa fecha' : ''}` : 'Sin analítica'}</small></div>
      <div class="sc-filas" data-ir="/analiticas" role="link" tabindex="0" title="Ver Control de calidad">
        ${filas.map((f) => `<div class="sc-fila ${lv(f.n)}"><span class="sc-fn">${e(f.t)}</span>
          <div class="sc-fv"><b>${e(num(f.v, f.dec))}</b>${f.v != null && f.u ? `<small>${e(f.u)}</small>` : ''}
            <div class="sc-barra">${f.w != null ? (f.marca ? `<i class="pt" style="left:${f.w}%"></i>` : `<i style="width:${Math.min(100, f.w)}%"></i>`) : ''}</div></div>
          <span class="sc-fe">${f.n ? GLIFO[lv(f.n)] + ' ' : ''}${e(f.txt)}</span></div>`).join('')}
      </div>
      ${rend.length ? `<div class="sc-rend"><span class="sc-lbl">Rendimientos</span>${rend.map(({ t, p }) => {
        const n = p.alertaRend || (p.cumpleRend === false ? 'warn' : 'ok');
        return `<div class="sc-rf ${lv(n)}"><div><span>${e(t)}</span><b>${num(p.rendimiento, 1)} %</b></div><div class="sc-rb"><i style="width:${Math.min(100, p.rendimiento)}%"></i>${p.reduccionMin ? `<em style="left:${p.reduccionMin}%" title="Mínimo ${p.reduccionMin} %"></em>` : ''}</div></div>`;
      }).join('')}</div>` : ''}
    </section>`;

    // ── Sinóptico (centro) ──
    const RE = R?.est || {};
    const estCal = C ? nivelCal(C.estado) : null;
    const incumplen = (C?.params || []).filter((p) => p.estado === 'incumple').map((p) => p.nombre);
    const enAlarma = (C?.params || []).filter((p) => p.estado === 'alarma' || p.estado === 'vigilar').map((p) => p.nombre);
    const arqTxt = !C ? 'Sin analítica' : incumplen.length ? `No conforme · ${incumplen.join(', ')}` : enAlarma.length ? `${C.estado === 'alarma' ? 'Alarma' : 'Aviso'} · ${enAlarma.join(', ')}` : 'Conforme';
    const W = 1200, H = 610;
    const svg = `<svg class="sn-svg" viewBox="0 118 ${W} ${H - 118}" role="img" aria-label="Esquema del proceso de ${e(linea?.nombre || 'la planta')}">
      <defs>
        <marker id="snFlecha" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" class="sn-mk"/></marker>
        <marker id="snFlechaF" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" class="sn-mkf"/></marker>
        <linearGradient id="snAgua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sn-ag1"/><stop offset="1" class="sn-ag2"/></linearGradient>
        <linearGradient id="snFango" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sn-fa1"/><stop offset="1" class="sn-fa2"/></linearGradient>
      </defs>

      <path class="sn-tubo" d="M150 250 H205"/><path class="sn-flujo" d="M150 250 H205" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M305 250 H345"/><path class="sn-flujo" d="M305 250 H345" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M655 250 H705"/><path class="sn-flujo" d="M655 250 H705" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M885 230 H945"/><path class="sn-flujo" d="M885 230 H945" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo f" d="M795 362 V420 H500 V378"/><path class="sn-flujo f" d="M795 362 V420 H500 V380" marker-end="url(#snFlechaF)"/>
      <path class="sn-tubo f" d="M795 362 V500 H845"/><path class="sn-flujo f" d="M795 420 V500 H845" marker-end="url(#snFlechaF)"/>
      <path class="sn-tubo f" d="M985 500 H1030"/><path class="sn-flujo f" d="M985 500 H1030" marker-end="url(#snFlechaF)"/>

      <g class="sn-et" data-ir="/analiticas" tabindex="0"><title>Agua bruta · ver Control de calidad</title>
        <rect class="sn-caja" x="20" y="150" width="130" height="250" rx="14"/>
        <text class="sn-t" x="85" y="176">Entrada</text>
        ${ficha(30, 192, 110, 'Caudal', R?.q, 'm³/d', null, 0)}
        ${ficha(30, 244, 110, 'DBO₅ ent.', Number(C?.entrada?.dbo5) || null, 'mg/L', null, 0)}
        ${ficha(30, 296, 110, 'DQO ent.', Number(C?.entrada?.dqo) || null, 'mg/L', null, 0)}
        ${ficha(30, 348, 110, 'SS ent.', Number(C?.entrada?.sst) || null, 'mg/L', null, 0)}
      </g>

      <g class="sn-et"><rect class="sn-caja" x="205" y="200" width="100" height="100" rx="12"/>
        <text class="sn-t" x="255" y="226">Pretrat.</text>
        <g class="sn-rejas">${[0, 1, 2, 3, 4, 5].map((k) => `<line x1="${225 + k * 12}" y1="240" x2="${225 + k * 12}" y2="286"/>`).join('')}</g>
      </g>

      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Reactor biológico · ver detalle</title>
        <rect class="sn-tanque" x="345" y="140" width="310" height="238" rx="16"/>
        <rect class="sn-licor" x="351" y="176" width="298" height="196" rx="12"/>
        <text class="sn-t" x="500" y="164">Reactor biológico</text>
        <g class="sn-burbujas">${Array.from({ length: 14 }, (_, k) => `<circle cx="${365 + (k * 21) % 280}" cy="${360 - (k * 37) % 150}" r="${2 + (k % 3)}" style="animation-delay:${(k * 0.37) % 3}s"/>`).join('')}</g>
        ${ficha(362, 186, 136, 'Oxígeno disuelto', R?.od, 'mg/L', RE.od, 1)}
        ${ficha(502, 186, 136, 'SS reactor', R?.mlss, 'mg/L', RE.mlss, 0)}
        ${ficha(362, 240, 136, 'Edad del fango', R?.edad, 'd', RE.edad, 1)}
        ${ficha(502, 240, 136, 'Carga másica F/M', R?.fm, '', RE.fm, 3)}
        ${ficha(362, 294, 136, 'IVF', R?.ivf, 'mL/g', RE.ivf, 0)}
        ${ficha(502, 294, 136, 'Tiempo retención', R?.trh, 'h', RE.trh, 1)}
      </g>

      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Decantador secundario · ver detalle en Reactor</title>
        <path class="sn-tanque" d="M705 150 H885 V290 L815 362 H775 L705 290 Z"/>
        <path class="sn-agua-dec" d="M711 168 H879 V286 L812 354 H778 L711 286 Z"/>
        <path class="sn-lecho" d="M711 ${286 - Math.min(100, Math.max(0, R?.lecho ?? 20)) * 0.9} H879 V286 L812 354 H778 L711 286 Z"/>
        <text class="sn-t" x="795" y="140">Decantador</text>
        ${ficha(722, 180, 146, 'Lecho de fangos', R?.lecho, '% altura', null, 0)}
        ${ficha(722, 232, 146, 'Carga de sólidos', R?.css, 'kg/m²·h', null, 2)}
      </g>

      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Recirculación externa</title>${ficha(560, 430, 150, 'Recirculación', R?.ir, '% de Q', RE.ir, 0)}</g>
      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Purga de fangos</title>${ficha(620, 482, 150, 'Purga', R?.qPur, 'm³/d', null, 0)}</g>

      <g class="sn-et sn-arq ${lv(estCal)}" data-ir="/analiticas" tabindex="0"><title>Arqueta de salida · ver Control de calidad</title>
        <rect class="sn-caja ${lv(estCal)}" x="945" y="140" width="235" height="180" rx="14"/>
        <text class="sn-t" x="1062" y="168">Arqueta de salida</text>
        <circle class="sn-arq-c" cx="1062" cy="212" r="22"/>
        <text class="sn-arq-g" x="1062" y="220">${estCal === 'bad' ? '!' : estCal === 'warn' ? '!' : estCal === 'ok' ? '✓' : '—'}</text>
        <text class="sn-arq-t" x="1062" y="262">${e(arqTxt.length > 30 ? arqTxt.slice(0, 29) + '…' : arqTxt)}</text>
        <text class="sn-mini" x="1062" y="296">${C ? `Analítica del ${fechaCorta(C.fecha)}` : ''}</text>
      </g>

      <g class="sn-et"><rect class="sn-caja fango" x="845" y="455" width="140" height="90" rx="12"/><text class="sn-t" x="915" y="481">Espesador</text>
        <path class="sn-fango-n" d="M860 535 Q915 500 970 535 Z"/></g>
      <g class="sn-et" data-ir="/procedimientos/sequedad" tabindex="0"><title>Deshidratación por centrífuga · procedimiento de sequedad</title>
        <rect class="sn-caja fango ${lv(F?.nivel)}" x="1030" y="420" width="150" height="132" rx="12"/><text class="sn-t" x="1105" y="444">Centrífuga</text>
        ${ficha(1040, 454, 130, F ? `Sequedad · ${fechaCorta(F.fecha).slice(0, 5)}` : 'Sequedad', F?.sequedad, '%', F?.nivel, 1)}
        <text class="sn-mini" x="1105" y="516">${F ? (F.media30 != null && F.n30 > 1 ? `media 30 días: ${num(F.media30, 1)} %` : 'sin más datos este mes') : 'Sin dato de sequedad'}</text>
        <text class="sn-mini" x="1105" y="536">Purgado ${R?.salPurga != null ? num(R.salPurga, 0) + ' kg SS/d' : '—'}</text></g>
      <path class="sn-tubo f" d="M1105 552 V575"/><path class="sn-flujo f" d="M1105 552 V572" marker-end="url(#snFlechaF)"/>
      <text class="sn-mini dest" x="1105" y="${H - 6}">Silo → gestor de residuos</text>
    </svg>`;
    const cabProc = `
      <div class="sc-h"><h3>Proceso · ${e(linea?.nombre || 'Planta')}</h3>
        <small>${dia ? `Datos del ${fechaLarga(dia)}${atrasado(dia) ? ` <span class="sn-atras">(no hay del ${fechaCorta(fecha)}; se muestra el último anterior)</span>` : ''}` : `Sin datos del proceso en los 30 días anteriores al ${fechaCorta(fecha)}`} · toca una etapa para abrir su módulo</small>
        <div class="sn-leyenda"><span class="ok"></span>en banda<span class="warn"></span>aviso<span class="bad"></span>alarma<span class="nd"></span>sin dato</div></div>`;

    // ── Derecha: alertas, energía, hoy toca ──
    const MAX = 4;
    const item = (a) => `<div class="sc-al ${lv(a.nivel)}" ${a.ruta ? `data-ir="${e(a.ruta)}" role="link" tabindex="0"` : ''}><b>${a.nivel ? GLIFO[lv(a.nivel)] + ' ' : ''}${e(a.titulo)}</b>${a.detalle ? `<span>${e(a.detalle)}</span>` : ''}</div>`;
    const der = `<div class="sc-der">
      <section class="card sc-col">
        <div class="sc-h"><h3>Alertas y acciones</h3>${alertas.length ? `<small>${alertas.length}</small>` : ''}</div>
        <div class="sc-als">${alertas.length ? alertas.slice(0, MAX).map(item).join('') + (alertas.length > MAX ? `<p class="sc-vacio">y ${alertas.length - MAX} más en el centro de avisos (campana)</p>` : '') : '<p class="sc-vacio ok">● Nada que atender ahora mismo</p>'}</div>
      </section>
      <section class="card sc-col">
        <div class="sc-h"><h3>Energía</h3>${E ? `<small>${fechaCorta(E.fecha)}</small>` : ''}</div>
        <div class="sc-en">
          <div class="sc-tile ${lv(E?.nivel)}"><small>Consumo específico</small><div><b>${E ? num(E.kwh, 2) : '—'}</b>${E ? ' <em>kWh/m³</em>' : ''}</div><small>${umb.kwh ? `aviso ${num(umb.kwh.a, 1)} · alarma ${num(umb.kwh.r, 1)}` : ''}</small></div>
          <div class="sc-tile"><small>Consumo del día</small><div><b>${E ? num(E.consumo, 0) : '—'}</b>${E ? ' <em>kWh</em>' : ''}</div><small>${E?.media30 != null ? `media 30 d: ${num(E.media30, 0)}` : ''}</small></div>
        </div>
      </section>
      <section class="card sc-col">
        <div class="sc-h"><h3>Hoy toca</h3></div>
        <div class="sc-hoy">${hoy.length ? hoy.map((h) => `<div class="sc-ht ${lv(h.nivel)}" ${h.ruta ? `data-ir="${e(h.ruta)}" role="link" tabindex="0"` : ''}><i>${h.nivel === 'bad' ? '⛔' : h.nivel === 'warn' ? '▲' : '○'}</i><span>${e(h.titulo)} <small>· ${e(h.detalle)}</small></span></div>`).join('') : '<p class="sc-vacio">Nada pendiente para hoy</p>'}</div>
      </section>
    </div>`;

    // ── Resumen del mes (abajo) ──
    const pctMes = Math.round((M.dia / M.dias) * 100);
    const t = (n, cl, v, u, sub, ruta) => `<div class="sc-mt ${cl}" ${ruta ? `data-ir="${ruta}" role="link" tabindex="0"` : ''}><small>${e(n)}</small><div><b>${v}</b>${u && v !== '—' ? ` <em>${e(u)}</em>` : ''}</div><small class="sc-ms">${e(sub)}</small></div>`;
    const conf = M.muestras ? (M.conformes === M.muestras ? 'ok' : 'bad') : 'nd';
    const ncCl = !M.nc ? 'nd' : M.nc.abiertas ? 'bad' : 'ok';
    const rdCl = M.rendDqo == null ? 'nd' : M.rendMin != null && M.rendDqo < M.rendMin ? 'bad' : 'ok';
    const abajo = `<section class="card sc-mes">
      <div class="sc-mh"><span class="sc-lbl">Resumen de ${e(M.nombre)} · ${e(linea?.nombre || '')}</span><div class="sc-mp"><i style="width:${pctMes}%"></i></div><small>día ${M.dia} de ${M.dias}</small></div>
      <div class="sc-mg">
        ${t('Muestras conformes', conf, M.muestras ? `${M.conformes} de ${M.muestras}` : '—', '', M.muestras ? (M.fallo ? `RD 509 · falla ${M.fallo.params} el ${fechaCorta(M.fallo.fecha).slice(0, 5)}` : 'RD 509 · 100 %') : 'sin analíticas este mes', '/analiticas')}
        ${t('Agua tratada', 'agua', M.agua != null ? num(M.agua, 0) : '—', 'm³', M.aguaMedia != null ? `media ${num(M.aguaMedia, 0)} m³/d` : 'sin datos de caudal')}
        ${t('Energía media', lv(M.kwh != null && umb.kwh ? (M.kwh > umb.kwh.r ? 'bad' : M.kwh > umb.kwh.a ? 'warn' : 'ok') : null), M.kwh != null ? num(M.kwh, 2) : '—', 'kWh/m³', M.kwhTotal != null ? `${num(M.kwhTotal, 0)} kWh en el mes` : 'sin datos de energía')}
        ${t('Fango retirado', 'fango', M.toneladas != null ? num(M.toneladas, 1) : '—', M.toneladas != null ? 't' : '', M.toneladas != null ? `${M.retiradas} retirada${M.retiradas > 1 ? 's' : ''}${M.seqMedia != null ? ` · sequedad media ${num(M.seqMedia, 1)} %` : ''}` : 'añade «Fango retirado (t)» en el Excel', '/procedimientos/sequedad')}
        ${t('No conformidades', ncCl, M.nc ? String(M.nc.abiertas) : '—', M.nc ? (M.nc.abiertas === 1 ? 'abierta' : 'abiertas') : '', M.nc ? `${M.nc.mes} en el mes${M.nc.mes ? ` · ${M.nc.cerradasMes} cerrada${M.nc.cerradasMes === 1 ? '' : 's'}` : ''}` : 'sin acceso', M.nc ? '/no-conformidades' : '')}
        ${t('Rendimiento DQO', rdCl, M.rendDqo != null ? num(M.rendDqo, 1) : '—', M.rendDqo != null ? '%' : '', M.rendDqo != null ? `medio del mes${M.rendMin != null ? ` · mínimo ${M.rendMin} %` : ''}` : 'sin analíticas este mes', '/analiticas')}
      </div>
    </section>`;

    const cuerpo = this.$('[data-cuerpo]');
    if (!cuerpo.querySelector('.sc-grid')) cuerpo.innerHTML = `<div class="sc-grid"><div class="sc-dc" data-izq></div><section class="card sc-col sc-proc"><div data-proch></div><div class="sc-procc" data-procc></div></section><div class="sc-dc" data-der></div></div><div data-mes></div>`;
    this.$('[data-izq]').innerHTML = izq;
    this.$('[data-der]').innerHTML = der;
    this.$('[data-mes]').innerHTML = abajo;
    this.$('[data-proch]').innerHTML = cabProc;
    const procc = this.$('[data-procc]');
    if (d.vista3d) {
      // La maqueta se crea una sola vez; después solo se le mandan los datos nuevos
      if (!procc.querySelector('iframe.sc-3d')) procc.innerHTML = `<iframe class="sc-3d" src="${import.meta.env.BASE_URL}sala3d/index.html?embed=1" title="Maqueta 3D de la planta" loading="eager"></iframe>`;
      this._datos3d = etiquetas3d({ R, RE, C, P, estCal, incumplen, F, M, E });
      this.enviar3d();
    } else {
      procc.innerHTML = `<p class="sn-desliza">Desliza el esquema hacia los lados →</p><div class="sn-wrap">${svg}</div>`;
    }
  }

  /** Manda a la maqueta 3D los valores y el tamaño de letra (monitor = para leer de lejos). */
  enviar3d() {
    const fr = this.$('iframe.sc-3d');
    if (!fr?.contentWindow || !this._datos3d) return;
    fr.contentWindow.postMessage({ tipo: 'sgi-datos', etiquetas: this._datos3d }, location.origin);
    fr.contentWindow.postMessage({ tipo: 'sgi-modo', grande: !!this.$('[data-sc]')?.classList.contains('monitor') }, location.origin);
  }

  setVista(vista3d) { this.$$('[data-vista]').forEach((b) => b.classList.toggle('on', (b.dataset.vista === '3d') === vista3d)); }

  setMonitor(on) {
    const sc = this.$('[data-sc]');
    sc?.classList.toggle('monitor', on);
    const b = this.$('[data-monitor] span'); if (b) b.textContent = on ? 'Salir del monitor' : 'Modo monitor';
    if (on && !document.fullscreenElement) sc?.requestFullscreen?.().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
    this.enviar3d();
  }

  destroy() {
    window.removeEventListener('message', this._onMsg);
    document.removeEventListener('fullscreenchange', this._onFs);
    document.removeEventListener('keydown', this._onKey);
    if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
    super.destroy?.();
  }
}
