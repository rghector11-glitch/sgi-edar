import { Controller } from '../core/Controller.js';
import { View, raw } from '../core/View.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { CopiaModel, GRUPOS } from '../models/CopiaModel.js';
import { PARAMETROS, APP_VERSION } from '../config/app.config.js';
import { UMBRALES, GRUPOS_UMBRAL, NOTA_UMBRALES, umbralesDe, textoUmbral } from '../config/umbrales.js';
import { icon } from '../ui/icons.js';
import { tag } from '../ui/partials.js';
import { num, escapeHtml as e } from '../utils/format.js';

class AjustesView extends View {
  render({ config, plantas, limites, demo, umbPlanta }) {
    const pu = plantas.find((p) => p.id === umbPlanta) || plantas[0];
    const umb = umbralesDe(config, pu?.id);
    this.root.innerHTML = this.html`
      <div class="page-head"><div class="t"><h2>Ajustes</h2><p>Configuración de la instalación (solo administrador)</p></div></div>
      <div class="grid g-2e">
        <section class="card">
          <div class="card-h"><div><h3>Instalación</h3><p>Nombre que aparece en la app y en los informes</p></div><button class="r btn btn-ghost btn-sm" data-act="general">${raw(icon('edit', 14))} Editar</button></div>
          <div class="card-b"><dl class="kv"><dt>Nombre</dt><dd><b>${config?.nombre || '—'}</b></dd><dt>Titular / cliente</dt><dd>${config?.titular || '—'}</dd><dt>Versión</dt><dd>${APP_VERSION}${demo ? ' · modo demostración' : ''}</dd></dl></div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3>Líneas / plantas</h3><p>Cada línea tiene sus propios parámetros controlados</p></div><button class="r btn btn-ghost btn-sm" data-act="planta-nueva">${raw(icon('plus', 14))} Añadir</button></div>
          <div class="card-b flush"><div class="list">${raw(plantas.map((p) => `<div class="li" data-id="${e(p.id)}"><div class="main-t"><b>${e(p.nombre)}</b><span>${(p.parametros || []).map((id) => PARAMETROS.find((x) => x.id === id)?.nombre).filter(Boolean).join(' · ')}</span></div>
            <button class="icon-btn sm" data-planta="editar" title="Editar">${icon('edit', 15)}</button>${plantas.length > 1 ? `<button class="icon-btn sm" data-planta="borrar" title="Quitar">${icon('trash', 15)}</button>` : ''}</div>`).join(''))}</div></div>
        </section>
      </div>
      <section class="card">
        <div class="card-h"><div><h3>Límites de vertido</h3><p>Por defecto, RD 509/1996. Ajústalos a la autorización de vertido de la planta.</p></div><button class="r btn btn-ghost btn-sm" data-act="limites">${raw(icon('edit', 14))} Editar límites</button></div>
        <div class="card-b flush"><div class="table-wrap"><table class="t"><thead><tr><th>Parámetro</th><th class="num">Concentración máx.</th><th class="num">% reducción mín.</th><th>Origen</th></tr></thead><tbody>
          ${raw(PARAMETROS.map((p) => { const l = limites[p.id]; const mod = l.limite !== p.limite || l.reduccionMin !== p.reduccionMin; return `<tr><td><b>${e(p.nombre)}</b></td><td class="num">${num(l.limite, p.decimales)} ${e(p.unidad)}</td><td class="num">${num(l.reduccionMin)} %</td><td>${mod ? tag('Autorización propia', 'info', true) : tag('RD 509/1996', 'mute', true)}</td></tr>`; }).join(''))}
        </tbody></table></div></div>
      </section>
      <section class="card">
        <div class="card-h"><div><h3>Umbrales de alerta</h3><p>Aviso amarillo y alarma roja por línea. Criterio técnico interno: el cumplimiento legal se evalúa con los límites de vertido.</p></div>
          <button class="r btn btn-ghost btn-sm" data-act="umbrales" data-id="${e(pu?.id || '')}">${raw(icon('edit', 14))} Editar umbrales</button></div>
        ${raw(plantas.length > 1 ? `<div class="card-b" style="padding-bottom:0;display:flex;gap:6px;flex-wrap:wrap">${plantas.map((p) => `<button class="btn btn-sm ${p.id === pu.id ? 'btn-primary' : 'btn-ghost'}" data-act="umb-planta" data-id="${e(p.id)}">${e(p.nombre)}</button>`).join('')}</div>` : '')}
        <div class="card-b flush"><div class="table-wrap"><table class="t umb-t"><thead><tr><th>Parámetro</th><th class="umb-a">Aviso amarillo</th><th class="umb-r">Alarma roja</th><th></th></tr></thead><tbody>
          ${raw(GRUPOS_UMBRAL.map((g) => `<tr class="umb-g"><td colspan="4">${e(g.t)}</td></tr>` + UMBRALES.filter((u) => u.g === g.k).map((d) => { const u = umb[d.id];
            return `<tr class="${u.activo ? '' : 'muted'}"><td>${e(u.t)}${u.u ? ` <span class="muted">(${e(u.u)})</span>` : ''}${u.avm ? ` <span class="tag info plain" style="height:17px;font-size:10px">AVM${u.avm === '*' ? '*' : ''}</span>` : ''}</td>
              <td class="umb-a">${u.activo ? e(textoUmbral(u, 'a')) : 'Desactivado'}</td><td class="umb-r">${u.activo ? e(textoUmbral(u, 'r')) : '—'}</td><td>${u.propio ? tag('Modificado', 'teal', true) : ''}</td></tr>`; }).join('')).join(''))}
        </tbody></table></div><p class="nota-mini" style="padding:10px 16px 14px;margin:0">${e(NOTA_UMBRALES)}</p></div>
      </section>
      <section class="card">
        <div class="card-h"><div><h3>Copia de seguridad y restablecer</h3><p>Descarga todos los datos en un archivo, recupéralos o deja la instalación vacía para empezar de cero. Los usuarios y la configuración no se borran nunca desde aquí.</p></div></div>
        <div class="card-b" style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" data-act="copia">${raw(icon('download', 16))} Descargar copia</button>
          <button class="btn" data-act="restaurar">${raw(icon('upload', 16))} Restaurar desde copia</button>
          <button class="btn btn-danger" data-act="restablecer">${raw(icon('trash', 16))} Restablecer datos…</button>
        </div>
      </section>`;
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    this.on('click', '[data-planta]', (ev, b) => this.fire('planta-' + b.dataset.planta, b.closest('[data-id]').dataset.id));
  }
}

export class AjustesController extends Controller {
  async mount(container) {
    this.model = this.use(new ConfigModel(this.ctx.db));
    this.view = new AjustesView(container).bind({
      general: () => this.general(),
      limites: () => this.limites(),
      umbrales: (id) => this.umbrales(id),
      'umb-planta': (id) => { this.umbPlanta = id; this.pintar(this.config); },
      'planta-nueva': () => this.planta(),
      'planta-editar': (id) => this.planta(id),
      'planta-borrar': (id) => this.borrarPlanta(id),
      copia: () => this.copia(),
      restaurar: () => this.restaurar(),
      restablecer: () => this.restablecer(),
    });
    this.copias = new CopiaModel(this.ctx.db);
    this.model.on('change', (c) => this.pintar(c));
    this.model.watchDoc();
  }

  pintar(config) {
    this.config = config;
    this.view.render({ config, plantas: ConfigModel.plantas(config), limites: ConfigModel.limites(config), demo: this.ctx.demo, umbPlanta: this.umbPlanta });
  }

  async general() {
    const d = await this.ctx.modal.form({
      titulo: 'Datos de la instalación', ancho: 480, valores: this.config || {},
      campos: [
        { name: 'nombre', label: 'Nombre de la instalación', required: true, full: true },
        { name: 'titular', label: 'Titular / cliente', full: true },
      ],
    });
    if (d) await this.run(() => this.model.guardarGeneral(d, this.session.firma()), 'Datos guardados.');
  }

  async limites() {
    const lim = ConfigModel.limites(this.config);
    const valores = {};
    PARAMETROS.forEach((p) => { valores[`${p.id}_lim`] = lim[p.id].limite; valores[`${p.id}_red`] = lim[p.id].reduccionMin; });
    const d = await this.ctx.modal.form({
      titulo: 'Límites de vertido', subtitulo: 'Se cumple si la salida ≤ límite o la reducción ≥ mínimo', ancho: 560, valores,
      campos: PARAMETROS.flatMap((p) => [
        { name: `${p.id}_lim`, label: `${p.nombre} · máx.`, type: 'number', step: 'any', min: 0, unit: p.unidad, required: true },
        { name: `${p.id}_red`, label: `${p.nombre} · reducción mín.`, type: 'number', step: 'any', min: 0, max: 100, unit: '%', required: true },
      ]),
    });
    if (d) await this.run(() => this.model.guardarLimites(d, this.session.firma()), 'Límites actualizados.');
  }

  /* ── Umbrales de alerta ───────────────────────────────────────── */
  umbrales(plantaId) {
    const plantas = ConfigModel.plantas(this.config);
    const pl = plantas.find((p) => p.id === plantaId) || plantas[0];
    const umb = umbralesDe(this.config, pl.id);
    const inp = (name, v) => `<input class="input mono" inputmode="decimal" name="${name}" value="${v ?? ''}" style="width:78px">`;
    const celdas = (u, c) => (u.tipo === 'rango'
      ? `<span class="umb-in">fuera de ${inp(`${u.id}_${c}0`, u[c][0])} – ${inp(`${u.id}_${c}1`, u[c][1])}</span>`
      : `<span class="umb-in">${u.tipo === 'max' ? '&gt;' : '&lt;'} ${inp(`${u.id}_${c}`, u[c])}</span>`);
    const m = this.ctx.modal.open({
      titulo: `Umbrales de alerta · ${pl.nombre}`, subtitulo: 'Valores en las unidades indicadas. Desmarca un parámetro para no avisar por él.', ancho: 860,
      body: `<form novalidate><div class="table-wrap"><table class="t umb-t"><thead><tr><th>Parámetro</th><th class="umb-a">Aviso amarillo</th><th class="umb-r">Alarma roja</th><th>Activo</th></tr></thead><tbody>
        ${GRUPOS_UMBRAL.map((g) => `<tr class="umb-g"><td colspan="4">${e(g.t)}</td></tr>` + UMBRALES.filter((d) => d.g === g.k).map((d) => { const u = umb[d.id];
          return `<tr><td>${e(u.t)} <span class="muted">${e(u.u)}</span></td><td class="umb-a">${celdas(u, 'a')}</td><td class="umb-r">${celdas(u, 'r')}</td><td><input type="checkbox" name="${u.id}_on" ${u.activo ? 'checked' : ''}></td></tr>`; }).join('')).join('')}
      </tbody></table></div><div class="form-err" hidden></div></form>`,
      acciones: `<button class="btn btn-ghost" type="button" data-def>${icon('refresh', 15)} Valores por defecto</button><span style="flex:1"></span>
        <button class="btn btn-ghost" type="button" data-cancel>Cancelar</button><button class="btn btn-primary" type="button" data-ok>${icon('check', 16)} Guardar</button>`,
    });
    const f = m.el.querySelector('form');
    const nv = (name) => { const x = f.elements[name]?.value.trim().replace(',', '.'); return x === '' || x == null ? NaN : Number(x); };
    m.el.querySelector('[data-cancel]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-def]').addEventListener('click', async () => {
      m.close();
      if (await this.ctx.modal.confirm(`¿Volver a los umbrales por defecto en «${pl.nombre}»?`, { ok: 'Restablecer' })) {
        await this.run(() => this.model.guardarUmbrales(pl.id, {}, this.session.firma()), 'Umbrales por defecto restablecidos.');
      }
    });
    m.el.querySelector('[data-ok]').addEventListener('click', async () => {
      const out = {};
      const errores = [];
      UMBRALES.forEach((d) => {
        const activo = f.elements[`${d.id}_on`].checked;
        let a, r;
        if (d.tipo === 'rango') {
          a = [nv(`${d.id}_a0`), nv(`${d.id}_a1`)]; r = [nv(`${d.id}_r0`), nv(`${d.id}_r1`)];
          if ([...a, ...r].some(Number.isNaN)) errores.push(`${d.t}: faltan valores`);
          else if (!(r[0] <= a[0] && a[0] < a[1] && a[1] <= r[1])) errores.push(`${d.t}: el rango rojo debe contener al amarillo`);
        } else {
          a = nv(`${d.id}_a`); r = nv(`${d.id}_r`);
          if (Number.isNaN(a) || Number.isNaN(r)) errores.push(`${d.t}: faltan valores`);
          else if (d.tipo === 'max' ? a > r : a < r) errores.push(`${d.t}: el aviso amarillo debe saltar antes que la alarma roja`);
        }
        const igual = JSON.stringify(a) === JSON.stringify(d.a) && JSON.stringify(r) === JSON.stringify(d.r) && activo;
        if (!igual) out[d.id] = { a, r, activo };
      });
      const err = f.querySelector('.form-err');
      if (errores.length) { err.innerHTML = errores.map(e).join('<br>'); err.hidden = false; return; }
      m.close();
      await this.run(() => this.model.guardarUmbrales(pl.id, out, this.session.firma()), `Umbrales de «${pl.nombre}» guardados.`);
    });
  }

  async planta(id) {
    const plantas = ConfigModel.plantas(this.config);
    const p = plantas.find((x) => x.id === id);
    const valores = { nombre: p?.nombre || '', smsTitulo: p?.smsTitulo || '' };
    PARAMETROS.forEach((x) => (valores[`p_${x.id}`] = p ? (p.parametros || []).includes(x.id) : true));
    const d = await this.ctx.modal.form({
      titulo: p ? 'Editar línea' : 'Nueva línea', ancho: 460, valores,
      campos: [
        { name: 'nombre', label: 'Nombre', required: true, full: true, placeholder: 'Ej.: EDAR industrial' },
        { name: 'smsTitulo', label: 'Encabezado del SMS diario', full: true, placeholder: 'Ej.: SAR VALLE GUIMAR EDARI', help: 'Primera línea del mensaje. Si lo dejas vacío se usa el nombre en mayúsculas.' },
        { type: 'section', label: 'Parámetros que se controlan' },
        ...PARAMETROS.map((x) => ({ name: `p_${x.id}`, label: x.nombre, type: 'checkbox' })),
      ],
      validar: (x) => (!PARAMETROS.some((q) => x[`p_${q.id}`]) ? 'Selecciona al menos un parámetro.' : null),
    });
    if (!d) return;
    const nueva = {
      id: p?.id || d.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'linea-' + Date.now(),
      nombre: d.nombre,
      ...(d.smsTitulo ? { smsTitulo: d.smsTitulo } : {}),
      parametros: PARAMETROS.filter((q) => d[`p_${q.id}`]).map((q) => q.id),
    };
    if (!p && plantas.some((x) => x.id === nueva.id)) nueva.id += '-' + Date.now().toString(36).slice(-3);
    const lista = p ? plantas.map((x) => (x.id === p.id ? nueva : x)) : [...plantas, nueva];
    await this.run(() => this.model.guardarPlantas(lista, this.session.firma()), 'Líneas actualizadas.');
  }

  async borrarPlanta(id) {
    const plantas = ConfigModel.plantas(this.config);
    const p = plantas.find((x) => x.id === id);
    if (await this.ctx.modal.confirm(`Se quitará «${p.nombre}» del menú. Sus analíticas no se borran.`, { peligro: true, ok: 'Quitar' })) {
      await this.run(() => this.model.guardarPlantas(plantas.filter((x) => x.id !== id), this.session.firma()), 'Línea eliminada.');
    }
  }

  /* ── Copia de seguridad y restablecer ─────────────────────────── */
  progreso(titulo) {
    const m = this.ctx.modal.open({ titulo, ancho: 420, body: '<p class="confirm-txt" data-msg>Preparando…</p>' });
    return { avisar: (t) => { const el = m.el.querySelector('[data-msg]'); if (el) el.textContent = t; }, cerrar: () => m.close() };
  }

  async descargarCopia() {
    const p = this.progreso('Creando copia de seguridad');
    try {
      const copia = await this.copias.crear(this.config?.nombre, p.avisar);
      const slug = (this.config?.nombre || 'instalacion').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const fecha = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(copia)], { type: 'application/json' }));
      a.download = `copia-${slug || 'sgi'}-${fecha}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      const total = CopiaModel.resumen(copia).grupos.reduce((s, g) => s + g.n, 0);
      return { ok: true, total };
    } finally { p.cerrar(); }
  }

  async copia() {
    const r = await this.run(() => this.descargarCopia());
    if (r?.ok) this.ctx.toast.ok(`Copia descargada (${r.total} registros). Guárdala fuera de la carpeta del programa.`);
  }

  async restablecer() {
    const p = this.progreso('Contando datos');
    let actual;
    try { actual = CopiaModel.resumen(await this.copias.crear(this.config?.nombre, p.avisar)); } catch (err) { p.cerrar(); return this.ctx.toast.error('No se pudieron leer los datos: ' + (err?.message || err)); }
    p.cerrar();
    const m = this.ctx.modal.open({
      titulo: 'Restablecer datos', subtitulo: 'Deja la instalación vacía para empezar de cero', ancho: 560,
      body: `<p class="confirm-txt">Se borrará <b>definitivamente</b> lo que marques. Se conservan los usuarios, el nombre, las líneas, los límites de vertido, los criterios de calibración y los parámetros del reactor.</p>
        <div class="list" style="margin:10px 0">${actual.grupos.map((g) => `<label class="li" style="cursor:pointer"><input type="checkbox" data-g="${g.k}" ${g.n ? 'checked' : 'disabled'}> <div class="main-t"><b>${e(g.t)}</b><span>${e(g.d)} · ${g.n} registro${g.n === 1 ? '' : 's'}</span></div></label>`).join('')}</div>
        <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" data-antes checked> Descargar antes una copia de seguridad (recomendado)</label>
        <label class="lbl" style="display:block;margin-top:10px">Para confirmar, escribe <b>BORRAR</b></label>
        <input class="input" data-conf autocomplete="off" style="width:100%">`,
      acciones: `<button class="btn btn-ghost" data-close-btn type="button">Cancelar</button><button class="btn btn-danger" data-go type="button" disabled>Borrar datos</button>`,
    });
    const go = m.el.querySelector('[data-go]');
    m.el.querySelector('[data-conf]').addEventListener('input', (ev) => { go.disabled = ev.target.value.trim().toUpperCase() !== 'BORRAR'; });
    m.el.querySelector('[data-close-btn]')?.addEventListener('click', () => m.close());
    go.addEventListener('click', async () => {
      const claves = [...m.el.querySelectorAll('[data-g]:checked')].map((x) => x.dataset.g);
      const antes = m.el.querySelector('[data-antes]').checked;
      if (!claves.length) return this.ctx.toast.warn('Marca al menos un apartado.');
      m.close();
      if (antes) { const c = await this.run(() => this.descargarCopia()); if (!c?.ok) return; }
      const pr = this.progreso('Borrando datos');
      try {
        const n = await this.copias.vaciar(claves, pr.avisar);
        pr.cerrar();
        this.ctx.toast.ok(`Listo: ${n} registros borrados. La instalación está vacía en los apartados elegidos.`);
      } catch (err) {
        pr.cerrar();
        this.ctx.toast.error('Se ha parado el borrado: ' + (err?.code === 'permission-denied' ? 'faltan permisos. ¿Publicaste las reglas nuevas de Firestore?' : (err?.message || err)));
      }
    });
  }

  async restaurar() {
    const m = this.ctx.modal.open({
      titulo: 'Restaurar desde copia', ancho: 560,
      body: `<p class="confirm-txt">Elige un archivo de copia de este programa. Los registros con el mismo identificador se sobrescriben; los demás se mantienen.</p>
        <label class="btn btn-primary" style="cursor:pointer">${icon('upload', 16)} Elegir copia .json<input type="file" accept=".json,application/json" hidden data-file></label>
        <div data-zona style="margin-top:14px"></div>`,
    });
    m.el.querySelector('[data-file]').addEventListener('change', async (ev) => {
      const f = ev.target.files[0];
      if (!f) return;
      let copia = null;
      try { copia = JSON.parse(await f.text()); } catch { /* no es JSON */ }
      const zona = m.el.querySelector('[data-zona]');
      if (!CopiaModel.valida(copia)) { zona.innerHTML = '<div class="form-err">Este archivo no es una copia de seguridad del programa.</div>'; return; }
      const r = CopiaModel.resumen(copia);
      zona.innerHTML = `<p class="muted" style="margin:0 0 8px">Copia de <b>${e(copia.instalacion || '—')}</b> · ${new Date(copia.creada).toLocaleString('es-ES')}</p>
        <div class="list">${r.grupos.map((g) => `<label class="li" style="cursor:pointer"><input type="checkbox" data-g="${g.k}" ${g.n ? 'checked' : 'disabled'}> <div class="main-t"><b>${e(g.t)}</b><span>${g.n} registro${g.n === 1 ? '' : 's'}</span></div></label>`).join('')}
        <label class="li" style="cursor:pointer"><input type="checkbox" data-config> <div class="main-t"><b>Configuración</b><span>Nombre, líneas, límites, criterios de calibración y parámetros del reactor (${r.nConfig})</span></div></label></div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" data-go>${icon('check', 16)} Restaurar</button></div>`;
      zona.querySelector('[data-go]').addEventListener('click', async () => {
        const claves = [...zona.querySelectorAll('[data-g]:checked')].map((x) => x.dataset.g);
        const conConfig = zona.querySelector('[data-config]').checked;
        if (!claves.length && !conConfig) return this.ctx.toast.warn('Marca al menos un apartado.');
        m.close();
        const pr = this.progreso('Restaurando copia');
        try { const n = await this.copias.restaurar(copia, claves, conConfig, pr.avisar); pr.cerrar(); this.ctx.toast.ok(`Copia restaurada: ${n} registros.`); }
        catch (err) { pr.cerrar(); this.ctx.toast.error('No se pudo restaurar: ' + (err?.message || err)); }
      });
    });
  }
}
