import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num, fechaCorta, fechaLarga } from '../utils/format.js';
import { ESTADOS } from '../models/calidad.js';

const ESTADO_TXT = { ok: 'en rango', warn: 'aviso', bad: 'alarma' };
const lv = (n) => (n === 'bad' ? 'bad' : n === 'warn' ? 'warn' : n === 'ok' ? 'ok' : 'nd');
const nivelCal = (estado) => (estado === 'incumple' || estado === 'alarma' ? 'bad' : estado === 'vigilar' ? 'warn' : estado === 'ok' ? 'ok' : null);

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

export class SinopticoView extends View {
  render({ lineas, linea, fecha, hoy }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Sinóptico de planta</h2><p>El proceso de un vistazo, con los últimos datos de cada etapa</p></div>
        <div class="actions">
          <div class="sn-fecha">
            <button class="icon-btn sn-prev" data-dia="-1" title="Día anterior" aria-label="Día anterior">${raw(icon('chevron', 16))}</button>
            <input type="date" class="input" data-fecha value="${fecha}" max="${hoy}" aria-label="Fecha">
            <button class="icon-btn" data-dia="1" title="Día siguiente" aria-label="Día siguiente" ${fecha >= hoy ? 'disabled' : ''}>${raw(icon('chevron', 16))}</button>
            <button class="btn btn-ghost btn-sm" data-hoy ${fecha >= hoy ? 'hidden' : ''}>Hoy</button>
          </div>
          ${raw(lineas.length > 1 ? `<div class="seg">${lineas.map((l) => `<button data-linea="${e(l.id)}" class="${l.id === linea ? 'on' : ''}">${e(l.nombre)}</button>`).join('')}</div>` : '')}
        </div>
      </div>
      <div data-esquema><div class="skeleton" style="height:520px"></div></div>`;
    this.on('click', '[data-linea]', (ev, b) => { this.$$('[data-linea]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('linea', b.dataset.linea); });
    this.on('click', '[data-ir]', (ev, el) => this.fire('ir', el.dataset.ir));
    this.on('change', '[data-fecha]', (ev, el) => this.fire('fecha', el.value));
    this.on('click', '[data-dia]', (ev, b) => this.fire('dia', Number(b.dataset.dia)));
    this.on('click', '[data-hoy]', () => this.fire('fecha', hoy));
    this.on('keydown', '[data-ir]', (ev, el) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.fire('ir', el.dataset.ir); } });
  }

  setFecha(fecha, hoy) {
    const i = this.$('[data-fecha]'); if (i) i.value = fecha;
    const sig = this.$('[data-dia="1"]'); if (sig) sig.disabled = fecha >= hoy;
    const h = this.$('[data-hoy]'); if (h) h.hidden = fecha >= hoy;
    const z = this.$('[data-esquema]'); if (z) z.classList.add('cargando');
  }

  renderEsquema({ fecha, avisarAtraso, linea, dia, reactor: R, calidad: C, energia: E, fangos: F }) {
    this.$('[data-esquema]')?.classList.remove('cargando');
    const atrasado = (f) => avisarAtraso && f && f < fecha;
    const P = Object.fromEntries((C?.params || []).map((p) => [p.id, p]));
    const sal = (id, label, dec) => { const p = P[id]; return { label, v: p?.salida ?? null, u: p?.unidad || 'mg/L', n: p ? nivelCal(p.estado) : null, dec: dec ?? p?.decimales ?? 0, rend: p?.rendimiento, nr: p?.alertaRend }; };
    const salidas = [sal('dbo5', 'DBO₅'), sal('dqo', 'DQO'), sal('sst', 'SS'), sal('nt', 'N total', 1), sal('pt', 'P total', 2)];
    const estCal = C ? nivelCal(C.estado) : null;
    const resumen = [
      { t: 'Vertido', v: C ? ESTADOS[C.estado]?.texto || '—' : 'Sin analítica', n: estCal, sub: C ? `Analítica del ${fechaCorta(C.fecha)}${atrasado(C.fecha) ? ' · la última hasta esa fecha' : ''}` : '' },
      { t: 'Reactor', v: R ? (Object.values(R.est).includes('bad') ? 'Alarma' : Object.values(R.est).includes('warn') ? 'Aviso' : 'En rango') : 'Sin datos', n: R ? (Object.values(R.est).includes('bad') ? 'bad' : Object.values(R.est).includes('warn') ? 'warn' : 'ok') : null, sub: dia ? `Datos del ${fechaCorta(dia)}${atrasado(dia) ? ' · el último hasta esa fecha' : ''}` : '' },
      { t: 'Consumo específico', v: E ? `${num(E.kwh, 2)} kWh/m³` : '—', n: E?.nivel, sub: E ? `${num(E.consumo, 0)} kWh · ${num(E.caudal, 0)} m³ (${fechaCorta(E.fecha)})` : 'Sin datos de energía' },
      { t: 'Caudal tratado', v: R?.q != null ? `${num(R.q, 0)} m³/d` : '—', n: null, sub: R?.q != null ? `${num(R.q / 24, 0)} m³/h de media` : '' },
    ];
    const RE = R?.est || {};
    const W = 1200, H = 610;
    const svg = `<svg class="sn-svg" viewBox="0 58 ${W} ${H - 58}" role="img" aria-label="Esquema del proceso de ${e(linea?.nombre || 'la planta')}">
      <defs>
        <marker id="snFlecha" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" class="sn-mk"/></marker>
        <marker id="snFlechaF" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" class="sn-mkf"/></marker>
        <linearGradient id="snAgua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sn-ag1"/><stop offset="1" class="sn-ag2"/></linearGradient>
        <linearGradient id="snFango" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sn-fa1"/><stop offset="1" class="sn-fa2"/></linearGradient>
      </defs>

      <!-- Conducciones de agua -->
      <path class="sn-tubo" d="M150 250 H205"/><path class="sn-flujo" d="M150 250 H205" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M305 250 H345"/><path class="sn-flujo" d="M305 250 H345" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M655 250 H705"/><path class="sn-flujo" d="M655 250 H705" marker-end="url(#snFlecha)"/>
      <path class="sn-tubo" d="M885 230 H935"/><path class="sn-flujo" d="M885 230 H935" marker-end="url(#snFlecha)"/>
      <!-- Recirculación externa -->
      <path class="sn-tubo f" d="M795 362 V420 H500 V378"/><path class="sn-flujo f" d="M795 362 V420 H500 V380" marker-end="url(#snFlechaF)"/>
      <!-- Purga a línea de fangos -->
      <path class="sn-tubo f" d="M795 362 V500 H845"/><path class="sn-flujo f" d="M795 420 V500 H845" marker-end="url(#snFlechaF)"/>
      <path class="sn-tubo f" d="M985 500 H1030"/><path class="sn-flujo f" d="M985 500 H1030" marker-end="url(#snFlechaF)"/>

      <!-- 1 · Entrada -->
      <g class="sn-et" data-ir="/analiticas" tabindex="0"><title>Agua bruta · ver Control de calidad</title>
        <rect class="sn-caja" x="20" y="150" width="130" height="250" rx="14"/>
        <text class="sn-t" x="85" y="176">Entrada</text>
        ${ficha(30, 192, 110, 'Caudal', R?.q, 'm³/d', null, 0)}
        ${ficha(30, 244, 110, 'DBO₅ ent.', Number(C?.entrada?.dbo5) || null, 'mg/L', null, 0)}
        ${ficha(30, 296, 110, 'DQO ent.', Number(C?.entrada?.dqo) || null, 'mg/L', null, 0)}
        ${ficha(30, 348, 110, 'SS ent.', Number(C?.entrada?.sst) || null, 'mg/L', null, 0)}
      </g>

      <!-- 2 · Pretratamiento -->
      <g class="sn-et"><rect class="sn-caja" x="205" y="200" width="100" height="100" rx="12"/>
        <text class="sn-t" x="255" y="226">Pretrat.</text>
        <g class="sn-rejas">${[0, 1, 2, 3, 4, 5].map((k) => `<line x1="${225 + k * 12}" y1="240" x2="${225 + k * 12}" y2="286"/>`).join('')}</g>
      </g>

      <!-- 3 · Reactor biológico -->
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

      <!-- 4 · Decantador secundario -->
      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Decantador secundario · ver detalle en Reactor</title>
        <path class="sn-tanque" d="M705 150 H885 V290 L815 362 H775 L705 290 Z"/>
        <path class="sn-agua-dec" d="M711 168 H879 V286 L812 354 H778 L711 286 Z"/>
        <path class="sn-lecho" d="M711 ${286 - Math.min(100, Math.max(0, R?.lecho ?? 20)) * 0.9} H879 V286 L812 354 H778 L711 286 Z"/>
        <text class="sn-t" x="795" y="140">Decantador</text>
        ${ficha(722, 180, 146, 'Lecho de fangos', R?.lecho, '% altura', null, 0)}
        ${ficha(722, 232, 146, 'Carga de sólidos', R?.css, 'kg/m²·h', null, 2)}
      </g>

      <!-- Recirculación y purga -->
      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Recirculación externa</title>${ficha(560, 430, 150, 'Recirculación', R?.ir, '% de Q', RE.ir, 0)}</g>
      <g class="sn-et" data-ir="/reactor" tabindex="0"><title>Purga de fangos</title>${ficha(620, 482, 150, 'Purga', R?.qPur, 'm³/d', null, 0)}</g>

      <!-- 5 · Salida / vertido -->
      <g class="sn-et" data-ir="/analiticas" tabindex="0"><title>Vertido · ver Control de calidad</title>
        <rect class="sn-caja ${lv(estCal)}" x="935" y="70" width="245" height="320" rx="14"/>
        <text class="sn-t" x="1057" y="96">Vertido</text>
        ${salidas.map((s, k) => ficha(947, 108 + k * 52, 108, s.label, s.v, s.u, s.n, s.dec)
          + `<text class="sn-rend ${lv(s.nr === 'ok' ? 'ok' : s.nr)}" x="1066" y="${138 + k * 52}">${s.rend == null ? '' : 'rend. ' + num(s.rend, 1) + ' %'}</text>`).join('')}
        ${C?.extra?.ph != null ? `<text class="sn-ext ${lv(C.nivelExtra.ph)}" x="1066" y="${108 + 5 * 52 + 4}">pH ${num(Number(C.extra.ph), 1)}</text>` : ''}
        ${C?.extra?.turb != null ? `<text class="sn-ext ${lv(C.nivelExtra.turb)}" x="1066" y="${108 + 5 * 52 + 22}">Turbidez ${num(Number(C.extra.turb), 1)} NTU</text>` : ''}
      </g>

      <!-- 6 · Línea de fangos -->
      <g class="sn-et"><rect class="sn-caja fango" x="845" y="455" width="140" height="90" rx="12"/><text class="sn-t" x="915" y="481">Espesador</text>
        <path class="sn-fango-n" d="M860 535 Q915 500 970 535 Z"/></g>
      <g class="sn-et" data-ir="/procedimientos/sequedad" tabindex="0"><title>Deshidratación por centrífuga · procedimiento de sequedad</title>
        <rect class="sn-caja fango ${lv(F?.nivel)}" x="1030" y="420" width="150" height="132" rx="12"/><text class="sn-t" x="1105" y="444">Centrífuga</text>
        ${ficha(1040, 454, 130, F ? `Sequedad · ${fechaCorta(F.fecha).slice(0, 5)}` : 'Sequedad', F?.sequedad, '%', F?.nivel, 1)}
        <text class="sn-mini" x="1105" y="516">${F ? (F.media30 != null && F.n30 > 1 ? `media 30 días: ${num(F.media30, 1)} %` : 'sin más datos este mes') : 'Sin dato de sequedad'}</text>
        <text class="sn-mini" x="1105" y="536">Purgado ${R?.salPurga != null ? num(R.salPurga, 0) + ' kg SS/d' : '—'}</text></g>
      <path class="sn-tubo f" d="M1105 552 V575"/><path class="sn-flujo f" d="M1105 552 V572" marker-end="url(#snFlechaF)"/>
      <text class="sn-mini dest" x="1105" y="${H - 6}">Silo → gestor de residuos</text>

      <text class="sn-ley" x="20" y="${H - 6}">Toca una etapa para ver su detalle · colores según los umbrales de alerta de la línea</text>
    </svg>`;

    this.$('[data-esquema]').innerHTML = `
      <div class="sn-res">${resumen.map((x) => `<div class="card sn-r ${lv(x.n)}"><span class="sn-rt">${e(x.t)}</span><b>${e(x.v)}</b><small>${e(x.sub)}</small></div>`).join('')}</div>
      <section class="card sn-card">
        <div class="card-h"><div><h3>${e(linea?.nombre || 'Planta')}</h3><p>${dia ? `Proceso del ${fechaLarga(dia)}${atrasado(dia) ? ` <span class="sn-atras">(no hay datos del ${fechaCorta(fecha)}; se muestra el último anterior)</span>` : ''}` : `Sin datos del proceso en los 30 días anteriores al ${fechaCorta(fecha)}`}${C ? ` · vertido según la analítica del ${fechaCorta(C.fecha)}` : ''}</p></div>
          <div class="sn-leyenda"><span class="ok"></span>en rango<span class="warn"></span>aviso<span class="bad"></span>alarma<span class="nd"></span>sin dato / sin umbral</div></div>
        <p class="sn-desliza">Desliza el esquema hacia los lados →</p><div class="card-b sn-wrap">${svg}</div>
      </section>`;
  }
}
