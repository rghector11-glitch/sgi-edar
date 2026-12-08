import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num } from '../utils/format.js';
import { FIELDS, LBL, ORG, OBYID, IDX_DESC, FLOCS, PUNTOS } from '../models/bio/filamentos.js';
import { puntuar, nFilled, confianza, MIN_PARAMS } from '../models/bio/identificacion.js';
import { MF_GROUPS, MF, AB_LBL, AB_TXT, ciliadosMl, mensajes } from '../models/bio/microfauna.js';
import { MA_SECS, ivfDesdeV30, factorDilucion, nMacro } from '../models/bio/macroscopia.js';
import { NCOL } from '../models/bio/registro.js';
import { iconoMicrofauna } from '../ui/bioEsquemas.js';

const ALERTA_IC = { ok: 'check', warn: 'alert', bad: 'alert', info: 'bell' };
export const alertaHtml = ([lvl, html]) => `<div class="alerta ${lvl}">${icon(ALERTA_IC[lvl] || 'bell', 16)}<div>${html}</div></div>`;
const LVL = { g: 'ok', a: 'warn', r: 'bad', i: 'info' };

/** Editor de un análisis biológico (cabecera, filamentos, microfauna, macroscopía y fotos). */
export class BioAnalisisView extends View {
  render(s, { editando, puntos }) {
    const c = s.cab;
    const ptos = [...new Set([...(puntos || []), ...PUNTOS, c.punto].filter(Boolean))];
    this.root.innerHTML = this.html`
      <div class="page-head">
        <a class="btn btn-ghost btn-sm" href="#/biologia">${raw(icon('back', 14))} Historial</a>
        <div class="t"><h2>${editando ? 'Editar análisis biológico' : 'Nuevo análisis biológico'}</h2><p>Microscopía 1.000x · filamentosos, microfauna y macroscopía</p></div>
        <div class="actions">
          <button class="btn btn-ghost" data-act="informe">${raw(icon('doc', 16))} Informe</button>
          <button class="btn btn-primary" data-act="guardar">${raw(icon('check', 16))} Guardar</button>
        </div>
      </div>

      <section class="card">
        <div class="card-h"><div><h3>Datos de la muestra</h3><p>Parámetros operacionales del día del análisis</p></div></div>
        <div class="card-b">
          <div class="cab-grid">
            <label class="field"><span>Fecha</span><input type="date" data-cab="fecha" value="${c.fecha}"></label>
            <label class="field"><span>Hora</span><input type="time" data-cab="hora" value="${c.hora}"></label>
            <label class="field"><span>Punto de muestreo</span><select data-cab="punto">${raw(ptos.map((p) => `<option ${p === c.punto ? 'selected' : ''}>${e(p)}</option>`).join(''))}</select></label>
            <label class="field"><span>Analista</span><input data-cab="analista" value="${c.analista}"></label>
            ${raw([['ivf', 'IVF', 'ml/g', '1'], ['sst', 'SS reactor', 'mg/l', '10'], ['edad', 'Edad de fango', 'd', '0.5'], ['fm', 'F/M', 'kg/kg·d', '0.01'], ['od', 'OD', 'mg/l', '0.1'], ['temp', 'Tª afluente', '°C', '0.5']]
              .map(([k, l, u, st]) => `<label class="field"><span>${l}</span><div class="input-wrap"><input type="number" inputmode="decimal" step="${st}" data-cab="${k}" value="${c[k] ?? ''}"><em class="unit">${u}</em></div></label>`).join(''))}
          </div>
          <div class="grid g-2" style="margin-top:16px;gap:16px">
            <div><div class="field"><span>Índice de filamentosas (Jenkins 0–5) · global de la muestra</span></div><div class="escala" data-indice style="margin-top:6px"></div></div>
            <div><div class="field"><span>Morfología del flóculo</span></div><div class="escala c4" data-floculo style="margin-top:6px"></div></div>
          </div>
          <div data-alertas style="margin-top:12px"></div>
        </div>
      </section>

      <section class="card">
        <div class="tabs-bar" data-tabs style="padding:0 12px">
          <button data-tab="fil" class="on">${raw(icon('microscope', 16))} Filamentosos <em data-n="fil" hidden></em></button>
          <button data-tab="mf">${raw(icon('drop', 16))} Protozoos y metazoos <em data-n="mf" hidden></em></button>
          <button data-tab="macro">${raw(icon('flask', 16))} Macroscopía <em data-n="macro" hidden></em></button>
          <button data-tab="obs">${raw(icon('doc', 16))} Observaciones y fotos <em data-n="obs" hidden></em></button>
        </div>
        <div class="card-b" data-panel></div>
      </section>`;

    this.on('input', '[data-cab]', (ev, el) => this.fire('cab', el.dataset.cab, el.value));
    this.on('change', '[data-cab]', (ev, el) => this.fire('cab', el.dataset.cab, el.value));
    this.on('click', '[data-indice] button', (ev, b) => this.fire('indice', +b.dataset.v));
    this.on('click', '[data-floculo] button', (ev, b) => this.fire('floculo', b.dataset.v));
    this.on('click', '[data-tab]', (ev, b) => this.fire('tab', b.dataset.tab));
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    // Panel de filamentos
    this.on('change', '[data-col]', (ev, el) => this.fire('col', +el.dataset.col, el.dataset.k, el.value));
    this.on('input', 'input[data-col]', (ev, el) => this.fire('col', +el.dataset.col, el.dataset.k, el.value));
    this.on('click', '[data-ot]', (ev, b) => this.fire('ot', +b.dataset.c, b.dataset.ot));
    this.on('click', '.cand', (ev, b) => this.fire('ficha', b.dataset.id, +b.dataset.c));
    // Microfauna
    this.on('click', '[data-mf]', (ev, b) => this.fire('mf', b.dataset.mf, +b.dataset.v));
    this.on('input', '[data-mfc]', (ev, el) => this.fire('mfCont', el.dataset.mfc, el.value));
    // Macroscopía y fotos
    this.on('input', '[data-ma]', (ev, el) => this.fire('macro', el.dataset.ma, el.value));
    this.on('change', 'input[type=file][data-foto]', (ev, el) => { this.fire('fotos', el.dataset.foto, [...el.files]); el.value = ''; });
    this.on('click', '[data-quitar]', (ev, b) => { const [sec, i] = b.dataset.quitar.split(':'); this.fire('quitarFoto', sec, +i); });
    this.on('input', '[data-obs]', (ev, el) => this.fire('cab', 'obs', el.value));
  }

  /* ── Cabecera ─────────────────────────────────────────── */
  renderEscalas(s) {
    const cls = (i) => (i >= 4 ? 'bad' : i >= 2 ? 'warn' : '');
    this.$('[data-indice]').innerHTML = IDX_DESC.map((t, i) => `<button type="button" data-v="${i}" class="lv${i} ${s.indice === i ? 'sel ' + cls(i) : ''}"><b>${i}</b>${t}<i></i></button>`).join('');
    this.$('[data-floculo]').innerHTML = FLOCS.map((f) => `<button type="button" data-v="${f}" class="${s.floculo === f ? 'sel' : ''}"><b style="font-size:13px">${f}</b></button>`).join('');
  }

  renderAlertas(alertas) {
    this.$('[data-alertas]').innerHTML = alertas.map(alertaHtml).join('');
  }

  setValorCab(k, v) { const el = this.$(`[data-cab="${k}"]`); if (el) el.value = v ?? ''; }

  marcarTab(t) { this.$$('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t)); }

  contadores({ fil, mf, macro, obs }) {
    const set = (k, n) => { const el = this.$(`[data-n="${k}"]`); el.hidden = !n; el.textContent = n; };
    set('fil', fil); set('mf', mf); set('macro', macro); set('obs', obs);
  }

  /* ── Pestaña Filamentosos ─────────────────────────────── */
  renderFilamentos(s) {
    const cols = Array.from({ length: NCOL }, (_, i) => i);
    const celda = (f, c) => {
      const o = s.cols[c].obs;
      if (f.num) return `<input data-col="${c}" data-k="${f.k}" inputmode="decimal" placeholder="µm" value="${o[f.k] != null ? String(o[f.k]).replace('.', ',') : ''}" class="${o[f.k] != null ? 'set' : ''}">`;
      if (f.pair) { const v = o.cs || [null, null]; return `<div class="pair"><input data-col="${c}" data-k="cs0" inputmode="decimal" placeholder="anch" value="${v[0] ?? ''}" class="${v[0] != null ? 'set' : ''}"><span>×</span><input data-col="${c}" data-k="cs1" inputmode="decimal" placeholder="long" value="${v[1] ?? ''}" class="${v[1] != null ? 'set' : ''}"></div>`; }
      if (f.multi) return `<div class="ots">${Object.entries(LBL.ot).map(([k, v]) => `<button type="button" data-c="${c}" data-ot="${k}" class="${o.ot.includes(k) ? 'on' : ''}">${v}</button>`).join('')}</div>`;
      return `<select data-col="${c}" data-k="${f.k}" class="${o[f.k] ? 'set' : ''}"><option value="">—</option>${f.opts.map((x) => `<option value="${x}" ${o[f.k] === x ? 'selected' : ''}>${LBL[f.k][x]}</option>`).join('')}</select>`;
    };
    this.$('[data-panel]').innerHTML = `
      <p class="nota-mini" style="margin:0 0 10px">Rellena hasta 4 filamentos con lo observado a 1.000x (contraste de fases y campo claro para las tinciones). Con ${MIN_PARAMS} datos ya se calculan los candidatos; cuantos más datos diagnósticos (ramificación, motilidad, azufre, Neisser, diámetro), más fiable. Pulsa un candidato para ver su ficha.</p>
      <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px;max-height:none">
      <table class="idf"><thead><tr><th style="text-align:left">Parámetro</th>${cols.map((c) => `<th>Filamento ${c + 1}</th>`).join('')}</tr></thead><tbody>
        ${FIELDS.map((f) => `<tr><th>${f.lab}</th>${cols.map((c) => `<td>${celda(f, c)}</td>`).join('')}</tr>`).join('')}
        <tr class="res-row"><th>Candidatos más probables</th>${cols.map((c) => `<td data-res="${c}"></td>`).join('')}</tr>
        <tr><th>Identificación final</th>${cols.map((c) => `<td><select data-col="${c}" data-k="final"><option value="">— usar el 1.er candidato</option>${ORG.map((o) => `<option value="${o.id}" ${s.cols[c].final === o.id ? 'selected' : ''}>${e(o.n)}</option>`).join('')}</select></td>`).join('')}</tr>
        <tr><th>Abundancia (índice 0–5)</th>${cols.map((c) => `<td><select data-col="${c}" data-k="ab"><option value="">—</option>${IDX_DESC.map((t, i) => `<option value="${i}" ${String(s.cols[c].ab) === String(i) ? 'selected' : ''}>${i} · ${t}</option>`).join('')}</select></td>`).join('')}</tr>
      </tbody></table></div>`;
    cols.forEach((c) => this.renderCandidatos(s, c));
  }

  renderCandidatos(s, c) {
    const box = this.$(`[data-res="${c}"]`);
    if (!box) return;
    const obs = s.cols[c].obs;
    const n = nFilled(obs);
    if (n < MIN_PARAMS) { box.innerHTML = `<span class="nota-mini">Introduce al menos ${MIN_PARAMS} parámetros (${n}/${MIN_PARAMS})</span>`; return; }
    const r = puntuar(obs).slice(0, 3);
    const conf = confianza(r[0].pct);
    box.innerHTML = `<div class="cands">${r.map((x, i) => {
      const cl = x.pct >= 85 ? 'c-ok' : x.pct >= 70 ? 'c-warn' : 'c-bad';
      return `<button type="button" class="cand ${cl} ${i === 0 ? 'top' : ''}" data-c="${c}" data-id="${x.id}"><span>${i === 0 ? '★ ' : ''}${e(OBYID[x.id].n)}</span><span class="pct">${x.pct.toFixed(0)}%</span><span class="bar2"><i style="width:${x.pct}%"></i></span></button>`;
    }).join('')}</div>
      <div class="nota-mini" style="margin-top:4px">Confianza <span class="tag ${conf.clase} plain" style="height:18px;font-size:10.5px">${conf.texto}</span> · ${n} parámetros${r[1] && r[0].pct - r[1].pct < 5 ? ' · <b class="c-warn">empate cercano: revisa la ficha</b>' : ''}</div>`;
  }

  marcarCelda(c, k, set) {
    const el = this.$(`[data-col="${c}"][data-k="${k}"]`);
    if (el) el.classList.toggle('set', set);
  }

  marcarOt(c, k, on) { const b = this.$(`[data-c="${c}"][data-ot="${k}"]`); if (b) b.classList.toggle('on', on); }

  /* ── Pestaña Microfauna ───────────────────────────────── */
  renderMicrofauna(s) {
    this.$('[data-panel]').innerHTML = `
      <div class="mf-wrap">
        <div>
          <div class="mf-cols" data-mfgrid></div>
          <p class="nota-mini">Abundancia: + escaso · ++ frecuente · +++ abundante · D dominante. Pulsa otra vez para quitarlo. Pasa el ratón por un nombre para ver las especies que incluye.</p>
        </div>
        <div class="card" style="box-shadow:none">
          <div class="card-h"><h3>Recuento de ciliados</h3></div>
          <div class="card-b">
            <div class="form-grid">
              <label class="field"><span>Ciliados contados</span><input type="number" min="0" step="1" data-mfc="n" value="${s.mf.cont.n ?? ''}"></label>
              <label class="field"><span>Gotas de 25 µl</span><input type="number" min="1" step="1" data-mfc="gotas" value="${s.mf.cont.gotas ?? ''}"></label>
            </div>
            <p style="margin-top:10px">Densidad: <b class="big-num" style="font-size:20px" data-indml>—</b> ind/ml</p>
            <h3 style="font-size:14px;margin:16px 0 8px">Diagnóstico de bioindicación</h3>
            <div data-mfdiag></div>
          </div>
        </div>
      </div>`;
    this.renderMfGrid(s);
  }

  renderMfGrid(s) {
    const it = s.mf.items;
    this.$('[data-mfgrid]').innerHTML = MF_GROUPS.map((G) => `<div class="mf-g"><h4>${iconoMicrofauna(G.ic, 18)}${e(G.n)}</h4>${MF.filter((t) => t.g === G.id).map((t) => {
      const v = it[t.id] || 0;
      return `<div class="mf-t ${v ? 'on' : ''}"><span title="${e(t.s || '')}">${e(t.n)}</span><span class="abb">${[1, 2, 3, 4].map((i) => `<button type="button" data-mf="${t.id}" data-v="${i}" class="${v === i ? 'sel' : ''}" title="${AB_TXT[i]}">${AB_LBL[i]}</button>`).join('')}</span></div>`;
    }).join('')}</div>`).join('');
  }

  renderMfDiag(s, d) {
    const indml = ciliadosMl(s.mf.cont);
    const el = this.$('[data-indml]');
    if (el) el.textContent = indml != null ? indml.toLocaleString('es-ES') : '—';
    const box = this.$('[data-mfdiag]');
    if (!box) return;
    if (!d) { box.innerHTML = '<span class="nota-mini">Marca la abundancia de los organismos observados para obtener el diagnóstico.</span>'; return; }
    box.innerHTML = `<div class="chips" style="margin-bottom:8px">${d.cal ? `<span class="tag ${LVL[d.calLvl]} plain">Calidad: ${e(d.cal)}</span>` : ''}<span class="chip">${d.riq} ${d.riq === 1 ? 'taxón' : 'taxones'} de ciliados</span>${d.fmInd ? `<span class="chip">F/M ${({ a: 'alta', m: 'media', b: 'baja' })[d.fmInd]}</span>` : ''}</div>`
      + mensajes(d).map(([l, t]) => alertaHtml([LVL[l], e(t)])).join('');
  }

  /* ── Pestaña Macroscopía ──────────────────────────────── */
  renderMacro(s) {
    const m = s.macro;
    this.$('[data-panel]').innerHTML = `<div class="grid g-2e">${MA_SECS.map((S) => `
      <div class="card" style="box-shadow:none">
        <div class="card-h"><div><h3>${e(S.t)}</h3><p>${e(S.sub)}</p></div></div>
        <div class="card-b"><div class="form-grid">
          ${S.fields.map((F) => {
            const v = m[F.k] ?? '';
            const inp = F.num
              ? `<div class="input-wrap"><input type="number" step="${F.step || 'any'}" inputmode="decimal" data-ma="${F.k}" value="${e(v)}">${F.u ? `<em class="unit">${F.u}</em>` : ''}</div>`
              : `<input data-ma="${F.k}" list="dl_${F.k}" value="${e(v)}" placeholder="Elige o escribe…"><datalist id="dl_${F.k}">${F.o.map((o) => `<option value="${e(o)}">`).join('')}</datalist>`;
            return `<label class="field ${F.num ? '' : 'full'}"><span>${e(F.l)}</span>${inp}</label>`;
          }).join('')}
        </div>
        ${S.id === 'lm' ? '<div data-macalc style="margin-top:12px"></div>' : ''}
        <div style="margin-top:14px"><div class="field"><span>${e(S.fotoLbl)}</span></div><div class="fotos" data-fotos="${S.id}" style="margin-top:6px"></div></div>
        </div>
      </div>`).join('')}</div>
      <p class="nota-mini" style="margin-top:10px">Rellena solo lo observado: lo que quede en blanco no sale en el informe. Cada campo admite texto libre; la lista son sugerencias.</p>`;
    this.renderMacroCalc(s);
    this.renderFotos(s, 'lm');
    this.renderFotos(s, 'esp');
  }

  renderMacroCalc(s) {
    const box = this.$('[data-macalc]');
    if (!box) return;
    const ivf = ivfDesdeV30(s.macro, s.cab.sst);
    if (ivf != null) box.innerHTML = `<div class="alerta info">${icon('gauge', 16)}<div>IVF calculado con la V30 y los SS reactor de la cabecera${factorDilucion(s.macro.dil) > 1 ? ` (dilución ${e(s.macro.dil)})` : ''}: <b>${ivf} ml/g</b> <button type="button" class="btn btn-ghost btn-sm" data-act="usarIvf" style="margin-left:6px">Usar como IVF</button></div></div>`;
    else if (s.macro.v30 != null && s.macro.v30 !== '') box.innerHTML = '<span class="nota-mini">Introduce los SS reactor en la cabecera para calcular el IVF a partir de la V30.</span>';
    else box.innerHTML = '';
  }

  /* ── Pestaña Observaciones y fotos ────────────────────── */
  renderObs(s) {
    this.$('[data-panel]').innerHTML = `
      <label class="field"><span>Observaciones</span><textarea rows="4" data-obs placeholder="Aspecto del licor mezcla, olor, espumas, protozoos, incidencias…">${e(s.cab.obs || '')}</textarea></label>
      <div style="margin-top:16px"><div class="field"><span>Fotos microscópicas</span></div><div class="fotos" data-fotos="micro" style="margin-top:6px"></div></div>`;
    this.renderFotos(s, 'micro');
  }

  renderFotos(s, sec) {
    const box = this.$(`[data-fotos="${sec}"]`);
    if (!box) return;
    box.innerHTML = s.fotos[sec].map((f, i) => `<div class="ph"><img src="${f.data}" alt="Foto ${i + 1}"><button type="button" data-quitar="${sec}:${i}" aria-label="Quitar foto">${icon('x', 12)}</button></div>`).join('')
      + `<label class="drop-z">${icon('plus', 16)} Añadir fotos<input type="file" accept="image/*" multiple hidden data-foto="${sec}"></label>`;
  }
}

export { nMacro, num };
