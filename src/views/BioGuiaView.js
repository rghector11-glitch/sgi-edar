import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e } from '../utils/format.js';
import { ORG, OBYID, CAUSES, PROBLEMAS, LBL, spec, specTxt, fmtR } from '../models/bio/filamentos.js';
import { MF_GROUPS, MF, SUCESION } from '../models/bio/microfauna.js';
import { CLAVE, TINCIONES, UMBRALES, NOTA_CAUSAS, RECUENTO_CILIADOS } from '../models/bio/guia.js';
import { dibujarFilamento, fichaEjemplo, roseta, tincionSvg, iconoMicrofauna } from '../ui/bioEsquemas.js';

export const SECCIONES_GUIA = [
  ['fichas', 'Fichas'], ['clave', 'Clave dicotómica'], ['tinciones', 'Tinciones'],
  ['morfologia', 'Morfología'], ['protozoos', 'Protozoos y metazoos'], ['diagnostico', 'Diagnóstico y causas'],
];

/* ── Chips de una ficha ─────────────────────────────────── */
export function chipsFicha(o) {
  const g = spec(o.g), nt = spec(o.nt), ng = spec(o.ng), si = spec(o.si), st = spec(o.st);
  let h = g.t.length > 1 ? '<span class="chip gp">Gram variable</span>' : `<span class="chip ${g.t[0] === '+' ? 'gp' : 'gn'}">Gram ${g.t[0] === '+' ? '+' : '−'}${g.p.length ? ' (±)' : ''}</span>`;
  h += `<span class="chip ${nt.t[0] === '+' ? 'np' : 'nn'}">Neisser ${nt.t[0] === '+' ? '+' : '−'}</span>`;
  if (ng.t[0] === '+' || ng.p.includes('+')) h += `<span class="chip np">gránulos +${ng.t[0] === '+' ? '' : ' (a veces)'}</span>`;
  if (st.t[0] === 'pos' || si.t[0] === 'si' || si.t[0] === 'sq') h += `<span class="chip s">S ${si.t[0] === 'sq' ? 'cuadrado' : '+'}</span>`;
  return h;
}

/** Contenido completo de una ficha (modal). `detalle` marca coincidencias con lo observado. */
export function fichaHtml(o, detalle) {
  const rows = [['Gram', 'g'], ['Neisser (tricoma)', 'nt'], ['Neisser (gránulos)', 'ng'], ['Gránulos de S (in situ)', 'si'], ['Gránulos de S (test S)', 'st'], ['Otras inclusiones', 'inc'], ['Diámetro filamento (µm)', 'd'], ['Longitud filamento (µm)', 'l'], ['Forma del filamento', 'fo'], ['Localización', 'lo'], ['Septos visibles', 'se'], ['Ramificaciones', 'ra'], ['Constricciones', 'co'], ['Vaina', 'va'], ['Crecimiento epifítico', 'ep'], ['Tamaño celular (µm)', 'cs'], ['Forma de las células', 'cf'], ['Motilidad', 'mo'], ['Otras características', 'ot']];
  const dmap = detalle ? Object.fromEntries(detalle.map((x) => [x.k, x])) : {};
  const filas = rows.map(([lab, k]) => {
    let v;
    if (k === 'd' || k === 'l') v = fmtR(o[k]);
    else if (k === 'cs') v = o.cw ? `${fmtR(o.cw)} × ${fmtR(o.cl)}` : '—';
    else if (k === 'ot') v = (o.ot || []).map((x) => LBL.ot[x]).join(', ') || '—';
    else v = specTxt(k, o[k]);
    const dd = dmap[k];
    const m = dd ? (dd.s >= 0.99 ? ' <span class="tag ok plain">coincide</span>' : dd.s > 0.3 ? ' <span class="tag warn plain">parcial</span>' : ` <span class="tag bad plain">no coincide (anotado: ${e(dd.obs)})</span>`) : '';
    return `<dt>${lab}</dt><dd>${e(v)}${m}</dd>`;
  }).join('');
  return `<div class="grid g-2e" style="gap:20px">
    <div>${dibujarFilamento(o)}<div style="height:8px"></div>${dibujarFilamento(o, { seed: 'b' })}
      <div class="chips" style="margin-top:10px;align-items:center">${tincionSvg('g', spec(o.g).t.length > 1 ? 'v' : spec(o.g).t[0])}<span class="nota-mini">Gram</span>${tincionSvg(spec(o.ng).t[0] === '+' ? 'ng' : 'n', spec(o.nt).t[0])}<span class="nota-mini">Neisser</span></div>
      <h4 style="margin:14px 0 4px">Descripción</h4><p>${e(o.nota)}</p>
      <h4 style="margin:14px 0 4px">Diferenciar de</h4><p>${e(o.conf)}</p>
      <h4 style="margin:14px 0 6px">Causas de proliferación</h4><div class="chips">${o.c.length ? o.c.map((c) => `<span class="chip">${CAUSES[c]}</span>`).join('') : '<span class="nota-mini">Sin causa específica descrita</span>'}</div>
      ${o.ivf ? `<h4 style="margin:14px 0 4px">IVF asociado</h4><p>${e(o.ivf)}</p>` : ''}
      <h4 style="margin:14px 0 6px">Problemas</h4><div class="chips">${o.p.map((p) => `<span class="chip">${PROBLEMAS[p]}</span>`).join('') || '<span class="nota-mini">Normalmente poco problemático</span>'}</div>
    </div>
    <div>${o.a ? `<p class="muted" style="margin-bottom:8px">${e(o.a)}</p>` : ''}<dl class="kv ficha">${filas}</dl></div>
  </div>`;
}

export class BioGuiaView extends View {
  render(seccion) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <a class="btn btn-ghost btn-sm" href="#/biologia">${raw(icon('back', 14))} Historial</a>
        <div class="t"><h2>Guía de identificación</h2><p>Temario de bioindicación microscópica · 30 tipos filamentosos y microfauna</p></div>
      </div>
      <section class="card"><div class="tabs-bar" style="padding:0 12px">${raw(SECCIONES_GUIA.map(([k, t]) => `<button data-sec="${k}" class="${k === seccion ? 'on' : ''}">${t}</button>`).join(''))}</div>
      <div class="card-b" data-cont></div></section>`;
    this.on('click', '[data-sec]', (ev, b) => this.fire('seccion', b.dataset.sec));
    this.on('click', '[data-ficha]', (ev, b) => this.fire('ficha', b.dataset.ficha));
    this.on('click', '[data-go]', (ev, b) => this.fire('clave', b.dataset.go));
    this.on('click', '[data-clave]', (ev, b) => this.fire('claveNav', b.dataset.clave));
    this.on('input', '[data-filtro]', () => this.fire('filtrar', this.filtros()));
    this.on('change', '[data-filtro]', () => this.fire('filtrar', this.filtros()));
    this.on('click', '.tm', (ev, b) => this.cronometro(b));
    this.on('input', '[data-calc]', () => this.fire('calc', this.calcValores()));
  }

  marcar(sec) { this.$$('[data-sec]').forEach((b) => b.classList.toggle('on', b.dataset.sec === sec)); }
  set cont(html) { this.$('[data-cont]').innerHTML = html; }

  /* Fichas */
  renderFichas() {
    this.cont = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
        <div class="search">${icon('search', 16)}<input data-filtro="q" placeholder="Buscar…" aria-label="Buscar"></div>
        <select class="select" data-filtro="g"><option value="">Gram: todos</option><option value="+">Gram +</option><option value="-">Gram −</option></select>
        <select class="select" data-filtro="c"><option value="">Causa: todas</option>${Object.entries(CAUSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <select class="select" data-filtro="p"><option value="">Problema: todos</option>${Object.entries(PROBLEMAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      </div><div class="grid g-cards" data-fichas></div>`;
    this.renderListaFichas(ORG);
  }

  filtros() { const o = {}; this.$$('[data-filtro]').forEach((el) => (o[el.dataset.filtro] = el.value)); return o; }

  renderListaFichas(lista) {
    const box = this.$('[data-fichas]');
    box.innerHTML = lista.map((o) => `<button type="button" class="card ficha-card" data-ficha="${o.id}">${dibujarFilamento(o)}
      <h4>${e(o.n)}${o.a ? ` <span class="muted" style="font-weight:500;font-size:12px">(${e(o.a)})</span>` : ''}</h4>
      <div class="chips">${chipsFicha(o)}</div>
      <div class="dim">⌀ ${fmtR(o.d)} µm · L ${fmtR(o.l)} µm · ${e(specTxt('fo', o.fo))}</div>
      <div class="chips" style="margin-top:6px">${o.c.map((c) => `<span class="chip">${CAUSES[c]}</span>`).join('')}</div></button>`).join('')
      || '<div class="empty"><b>Sin resultados</b></div>';
  }

  /* Clave */
  renderClave(camino) {
    const cur = camino[camino.length - 1];
    let cuerpo;
    if (cur.startsWith('=')) {
      const o = OBYID[cur.slice(1)];
      cuerpo = `<p class="muted">Resultado probable</p><h3 style="font-size:20px;color:var(--brand-700);margin:2px 0 10px">${e(o.n)}</h3>${dibujarFilamento(o)}
        <div class="chips" style="margin:10px 0">${chipsFicha(o)}</div><p>${e(o.nota)}</p>
        <button class="btn btn-primary" style="margin-top:12px" data-ficha="${o.id}">Ver ficha completa</button>`;
    } else {
      const n = CLAVE[cur];
      cuerpo = `<h3 style="font-size:18px;margin:0 0 12px">${e(n.q)}</h3><div style="display:flex;flex-direction:column;gap:8px">${n.o.map(([t, s, go]) => `<button class="kopt" data-go="${go}"><div><b>${e(t)}</b>${s ? `<span class="s">${e(s)}</span>` : ''}</div><span class="go">${go.startsWith('=') ? e(OBYID[go.slice(1)].n) + ' →' : '→'}</span></button>`).join('')}</div>`;
    }
    const tree = (k) => { const n = CLAVE[k]; return `<div class="q">${e(n.q)}</div><ul>${n.o.map(([t, , go]) => `<li><span class="o">${e(t)} →</span> ${go.startsWith('=') ? `<button class="leaf" data-ficha="${go.slice(1)}">${e(OBYID[go.slice(1)].n)}</button>` : tree(go)}</li>`).join('')}</ul>`; };
    this.cont = `<p class="muted" style="margin-bottom:14px">Recorre la clave paso a paso: va de los caracteres más diagnósticos (ramificación, motilidad, azufre) a los más finos (Neisser, Gram, vaina, septos y diámetro). Comprueba siempre el resultado con la ficha completa.</p>
      <div class="grid g-2e">
        <div class="card" style="box-shadow:none"><div class="card-b">
          <div class="chips" style="margin-bottom:12px">Paso ${camino.length}${camino.length > 1 ? `<button class="btn btn-ghost btn-sm" data-clave="atras">${icon('back', 14)} Atrás</button><button class="btn btn-ghost btn-sm" data-clave="reiniciar">Reiniciar</button>` : ''}</div>${cuerpo}</div></div>
        <div class="card" style="box-shadow:none"><div class="card-h"><h3>Vista completa de la clave</h3></div><div class="card-b tree">${tree('n1')}</div></div>
      </div>`;
  }

  /* Tinciones */
  renderTinciones() {
    const fmtT = (s) => (s >= 3600 ? s / 3600 + ' h' : s >= 60 ? s / 60 + ' min' : s + ' s');
    this.cont = `<p class="muted" style="margin-bottom:14px">Gram y Neisser se hacen sobre frotis secado al aire y se observan en campo claro a 1.000x. Úsalas solo para leer la reacción (+/−): el secado altera las dimensiones, así que mide en fresco con contraste de fases. Pulsa un tiempo para lanzar el cronómetro.</p>
      <div class="grid g-2e">${TINCIONES.map((s) => `<div class="card" style="box-shadow:none"><div class="card-h"><div><h3>${e(s.t)}</h3><p>${e(s.obj)}</p></div></div><div class="card-b">
        <dl class="kv ficha">${s.reag.map((r) => `<dt><span class="gota" style="background:${r[2]}"></span>${e(r[0])}</dt><dd>${e(r[1])}</dd>`).join('')}</dl>
        <h4 style="margin:14px 0 6px">Procedimiento</h4><ol class="steps">${s.steps.map((st) => `<li><span><span class="gota" style="background:${st[2]}"></span>${e(st[0])}</span>${st[1] ? `<button type="button" class="tm" data-seg="${st[1]}">${icon('clock', 12)} ${fmtT(st[1])}</button>` : '<span></span>'}</li>`).join('')}</ol>
        <h4 style="margin:14px 0 6px">Lectura del resultado</h4><div style="display:flex;gap:14px;flex-wrap:wrap">${s.res.map((r) => `<div style="text-align:center">${tincionSvg(r[0], r[1], true)}<div class="nota-mini">${e(r[2])}</div></div>`).join('')}</div>
        <div class="callout" style="margin-top:12px">${e(s.tip)}</div></div></div>`).join('')}</div>`;
  }

  cronometro(b) {
    const fmtT = (s) => (s >= 3600 ? s / 3600 + ' h' : s >= 60 ? s / 60 + ' min' : s + ' s');
    if (b._iv) { clearInterval(b._iv); b._iv = null; b.classList.remove('run'); b.innerHTML = `${icon('clock', 12)} ${fmtT(+b.dataset.seg)}`; return; }
    let left = +b.dataset.seg;
    b.classList.add('run');
    const tick = () => {
      b.textContent = left >= 3600 ? `${Math.floor(left / 3600)} h ${Math.floor((left % 3600) / 60)} min` : `${left} s`;
      if (left-- <= 0) { clearInterval(b._iv); b._iv = null; b.classList.remove('run'); b.textContent = '✓ Listo'; try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ } }
    };
    tick();
    b._iv = setInterval(tick, 1000);
  }

  /* Morfología */
  renderMorfologia() {
    const S = (o) => dibujarFilamento(fichaEjemplo(o));
    const tile = (t, svg, txt) => `<div class="card" style="box-shadow:none;padding:12px"><b style="font-size:13px">${t}</b><div style="margin-top:8px">${svg}</div>${txt ? `<p class="nota-mini" style="margin-top:6px">${txt}</p>` : ''}</div>`;
    const sec = (t, tiles) => `<h3 style="font-size:14px;margin:18px 0 10px">${t}</h3><div class="grid g-cards">${tiles.join('')}</div>`;
    this.cont = `<p class="muted">Los mismos parámetros de la plantilla, con un esquema de cada opción para unificar criterios entre analistas.</p>`
      + sec('Forma del filamento', [
        tile('Recto', S({ fo: 'rec' }), 'Recto en la mayor parte de su longitud'), tile('Ligeramente curvo', S({ fo: 'cur' }), 'Curvaturas de radio amplio'),
        tile('Torcido', S({ fo: 'tor' }), 'Puntos de inflexión marcados que cambian la dirección'), tile('Irregular', S({ fo: 'irr', cf: 'bac', cl: [2.2, 2.2], d: [0.9, 0.9] }), 'Sucesión de células dispuestas al azar'),
        tile('Enrollado', S({ fo: 'enr', se: 'no', d: [0.7, 0.7] }), 'Muy curvado, a menudo enrollado entre sí'), tile('Micelial', S({ fo: 'mic', se: 'no', ra: 'ver' }), 'Ramificaciones verdaderas en disposición aleatoria')])
      + sec('Forma de las células (ampliado)', [['cua', 'Cuadradas', [3, 3], [3, 3]], ['rec', 'Rectangulares', [2.6, 2.6], [5.5, 5.5]], ['dis', 'Discoidales', [3.2, 3.2], [1.1, 1.1]], ['ova', 'Ovales', [2.6, 2.6], [4, 4]], ['coc', 'Cocos (redondas)', [3, 3], [3, 3]], ['ton', 'En tonel', [3, 3], [4, 4]], ['bac', 'Bacilares', [2.4, 2.4], [5.2, 5.2]]]
        .map(([k, t, d, cl]) => tile(t, S({ cf: k, d, cl, co: k === 'cua' || k === 'rec' ? 'no' : 'si' }))))
      + sec('Ramificaciones', [tile('Verdadera', S({ fo: 'mic', se: 'no', ra: 'ver' }), 'Continuidad citoplasmática entre ramas (hongos, nocardioformes)'), tile('Falsa', S({ fo: 'rec', ra: 'fal', va: 'si', cf: 'bac', d: [2, 2], cl: [3.5, 3.5], co: 'si', lo: 'ext' }), 'La 1.ª célula de la rama se adhiere al lateral del otro filamento (S. natans)')])
      + sec('Localización respecto al flóculo', [tile('Intraflocular', S({ lo: 'int', fo: 'tor' })), tile('Se extiende desde el flóculo', S({ lo: 'ext', fo: 'rec' })), tile('Libre', S({ lo: 'lib', fo: 'cur' }))])
      + sec('Crecimiento epifítico', [tile('Ausente', S({ va: 'si', ep: 'aus', d: [2, 2], cl: [4, 4] })), tile('Incidental', S({ va: 'si', ep: 'inc', d: [2, 2], cl: [4, 4] })), tile('Abundante', S({ va: 'si', ep: 'abu', d: [2, 2], cl: [4, 4] }), 'Un epifitismo abundante suele indicar que hay vaina')])
      + sec('Septos, constricciones y vaina', [tile('Septos sin constricción', S({ d: [2.6, 2.6], cl: [5, 5] })), tile('Septos con constricción', S({ d: [2.6, 2.6], cl: [5, 5], co: 'si', cf: 'bac' }), 'Una constricción implica siempre septos'), tile('Sin septos visibles', S({ se: 'no', d: [2.6, 2.6] })), tile('Vaina', S({ va: 'si', d: [2.4, 2.4], cl: [4.5, 4.5] }), 'Se ve mejor en los tramos sin células')])
      + sec('Inclusiones y formaciones especiales', [tile('Gránulos de S esféricos', S({ si: 'si', d: [3, 3], cl: [5.5, 5.5] }), 'Beggiatoa, Thiothrix I/II, 021N'), tile('Gránulos de S cuadrados', S({ si: 'sq', d: [3, 3], cl: [3, 3], cf: 'cua' }), 'Solo el Tipo 0914 (siempre in situ)'), tile('Gonidios', S({ ot: ['gon'], d: [2.6, 2.6], cl: [4.5, 4.5], lo: 'ext' }), 'Células ovales en el extremo. Indican crecimiento rápido'), tile('Roseta', roseta(), 'Filamentos unidos por la base que radian desde un punto (Thiothrix, 021N)')]);
  }

  /* Protozoos */
  renderProtozoos() {
    const ic = { flag: 'flag', ameb: 'ameba', nad: 'swim', rep: 'crawl', dep: 'suct', ses: 'vort', met: 'rot', otr: 'cyst' };
    this.cont = `<p class="muted" style="margin-bottom:14px">Grupos funcionales de la microfauna del fango activo y lo que indica cada uno (tema 4 del temario). Los esquemas son orientativos.</p>
      <div class="grid g-cards">${MF_GROUPS.map((G) => `<div class="card" style="box-shadow:none;padding:14px">
        <div style="display:flex;gap:12px;align-items:flex-start">${iconoMicrofauna(ic[G.id], 52)}<div><b>${e(G.n)}</b><p class="nota-mini">${e(G.d)}</p></div></div>
        ${G.id === 'ameb' ? `<div style="display:flex;gap:8px;align-items:center;margin-top:8px">${iconoMicrofauna('teca', 34)}<span class="nota-mini">Tecameba: concha con abertura por la que salen los pseudópodos.</span></div>` : ''}
        ${G.id === 'ses' ? `<div style="display:flex;gap:8px;align-items:center;margin-top:8px">${iconoMicrofauna('colon', 34)}<span class="nota-mini">Colonial (Carchesium, Zoothamnium, Epistylis, Opercularia).</span></div>` : ''}
        ${G.id === 'met' ? `<div style="display:flex;gap:8px;align-items:center;margin-top:8px">${iconoMicrofauna('nem', 30)}${iconoMicrofauna('oli', 30)}<span class="nota-mini">Nematodo · oligoqueto</span></div>` : ''}
        <p style="margin:10px 0 8px;font-size:13px">${e(G.bio)}</p><div class="chips">${MF.filter((t) => t.g === G.id).map((t) => `<span class="chip" title="${e(t.s || '')}">${e(t.n)}</span>`).join('')}</div></div>`).join('')}</div>
      <div class="grid g-2e" style="margin-top:16px">
        <div class="card" style="box-shadow:none"><div class="card-h"><div><h3>Sucesión de calidad del efluente</h3><p>Cuantas más especies, y más abundantes, del final de la lista, mejor calidad. Solo bacteriófagos.</p></div></div>
          <div class="card-b"><ol style="margin:0;padding-left:22px;columns:2;font-size:13px">${SUCESION.map((x) => `<li>${e(x)}</li>`).join('')}</ol>
          <h4 style="margin:14px 0 4px">Criterio de buena calidad</h4><p style="font-size:13px">Más de 1.000 ciliados/ml, diversidad mayor de 1 bit/individuo y al menos 5 especies de ciliados.</p></div></div>
        <div class="card" style="box-shadow:none"><div class="card-h"><h3>Carga másica (F/M) y microfauna</h3></div><div class="card-b"><dl class="kv ficha">
          <dt>Alta (&gt; 0,5)</dt><dd>Flagelados pequeños (Trepomonas), gimnamebas pequeñas, Opercularia pequeñas, Colpidium, Tetrahymena, Dexiostoma, Glaucoma</dd>
          <dt>Media (0,1–0,5)</dt><dd>Buena diversidad: Arcella, V. convallaria, Aspidisca cicada, Oxytricha, Litonotus, Acineria uncinata, Podophrya, Paramecium, Euplotes, rotíferos lecánidos y filodínidos</dd>
          <dt>Baja (&lt; 0,1)</dt><dd>Centropyxis, Euglypha, Peranema, Thecamoeba, Mayorella, Carchesium, Zoothamnium, Thuricola, Vaginicola, V. campanula, Coleps hirtus, Acineta, Euplotes aediculatus, oligoquetos, gastrotricos, tardígrados</dd></dl>
          <p class="nota-mini" style="margin-top:8px">La microfauna responde a la carga de los días anteriores (más el tiempo de pretratamiento y primario). No la compares solo con la F/M del día del análisis.</p></div></div>
        <div class="card" style="box-shadow:none"><div class="card-h"><h3>Oxígeno disuelto y toxicidad</h3></div><div class="card-b"><dl class="kv ficha">
          <dt>OD bajo</dt><dd>Predominio de flagelados y gimnamebas pequeñas; baja diversidad y efluente turbio</dd>
          <dt>OD 1–1,5 mg/l</dt><dd>Aspidisca, Euplotes, Opercularia, V. microstoma y Epistylis pueden ser muy abundantes</dd>
          <dt>OD elevado</dt><dd>Abundancia de V. convallaria, Zoothamnium y Acineria uncinata</dd>
          <dt>Tóxicos</dt><dd>Enquistamiento masivo, rotíferos muertos con la lorica intacta, dominancia de O. coarctata u O. asymetrica. Una subida repentina del OD sin cambio de aireación puede delatar un tóxico.</dd></dl></div></div>
        <div class="card" style="box-shadow:none"><div class="card-h"><h3>Recuento de ciliados y metazoos (&gt; 20 µm)</h3></div><div class="card-b">
          <ol style="margin:0;padding-left:20px;font-size:13px">${RECUENTO_CILIADOS.map((x) => `<li>${e(x)}</li>`).join('')}</ol>
          <p class="nota-mini" style="margin-top:8px">Los organismos de menos de 20 µm (nanoflagelados, amebas pequeñas) se cuentan a 400x en 15 campos por muestra, con 2 muestras como mínimo.</p></div></div>
      </div>`;
  }

  /* Diagnóstico */
  renderDiagnostico() {
    const causa = Object.entries(CAUSES).map(([k, v]) => `<dt>${v}</dt><dd><div class="chips">${ORG.filter((o) => o.c.includes(k)).map((o) => `<button type="button" class="chip" data-ficha="${o.id}" style="border:0;cursor:pointer">${e(o.n)}${o.id === 'nl2' && k === 'sep' ? '*' : ''}</button>`).join('')}</div></dd>`).join('');
    this.cont = `<div class="grid g-2e">
      <div class="card" style="box-shadow:none"><div class="card-h"><h3>Causas del crecimiento masivo</h3></div><div class="card-b"><dl class="kv ficha">${causa}</dl><p class="nota-mini" style="margin-top:10px">${e(NOTA_CAUSAS)}</p></div></div>
      <div>
        <div class="card" style="box-shadow:none"><div class="card-h"><h3>Umbrales de diagnóstico</h3></div><div class="card-b"><dl class="kv ficha">${UMBRALES.map(([a, b]) => `<dt>${e(a)}</dt><dd>${e(b)}</dd>`).join('')}</dl></div></div>
        <div class="card" style="box-shadow:none;margin-top:16px"><div class="card-h"><div><h3>Recuento de filamentos (Salvadó, 1990)</h3><p>L = (Ni · A) / (H · Vm)</p></div></div><div class="card-b">
          <div class="form-grid">
            <label class="field"><span>Nº total de intersecciones</span><input type="number" data-calc="intersecciones" value="120"></label>
            <label class="field"><span>Nº de campos observados (≥30)</span><input type="number" data-calc="campos" value="30"></label>
            <label class="field"><span>Cubreobjetos: lado</span><div class="input-wrap"><input type="number" step="0.1" data-calc="ladoMm" value="22"><em class="unit">mm</em></div></label>
            <label class="field"><span>Volumen de muestra</span><div class="input-wrap"><input type="number" data-calc="volUl" value="10"><em class="unit">µl</em></div></label>
            <label class="field"><span>Diámetro del campo de visión</span><div class="input-wrap"><input type="number" data-calc="diamUm" value="450"><em class="unit">µm</em></div></label>
            <div class="field"><span>Resultado</span><div><span class="big-num" data-calc-out>—</span> <span class="muted">m/ml</span></div></div>
          </div>
          <div data-calc-diag style="margin-top:12px"></div>
          <p class="nota-mini" style="margin-top:10px">Ni = intersecciones/campo, A = área del cubre (m²), H = perímetro del campo × 2/π (m) y Vm = volumen (ml). Cuenta a 400–600x, en 30 campos o más, y cambia de preparación cada 15 campos. Si salen más de 600 m/ml, diluye la muestra.</p>
        </div></div>
      </div></div>`;
  }

  calcValores() { const o = {}; this.$$('[data-calc]').forEach((el) => (o[el.dataset.calc] = Number(el.value))); return o; }
  renderCalc(L, diag) {
    this.$('[data-calc-out]').textContent = L == null ? '—' : L.toLocaleString('es-ES', { maximumFractionDigits: 0 });
    this.$('[data-calc-diag]').innerHTML = diag ? `<div class="alerta ${diag[0]}">${icon('microscope', 16)}<div>${e(diag[1])}</div></div>` : '';
  }
}
