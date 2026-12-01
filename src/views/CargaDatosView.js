import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, num, fechaCorta, fechaHora, haceTiempo } from '../utils/format.js';
import { COLUMNAS_PREVIA } from '../models/CargaDatosModel.js';
import { vacio } from '../ui/partials.js';

const ESTADO = { nuevo: ['ok', 'Nuevo'], cambia: ['warn', 'Cambia'], igual: ['mute', 'Sin cambios'], bloqueado: ['bad', 'No permitido'] };

/** Carga del Excel diario: subir, revisar y repartir. */
export class CargaDatosView extends View {
  render({ verHistorial, lineas, anio, puedeLimpiar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Carga de datos</h2><p>Sube el Excel diario y la aplicación reparte cada dato a su sitio</p></div>
        <div class="actions">
          <select class="select" data-anio aria-label="Año de la plantilla">${raw([anio - 1, anio, anio + 1].map((a) => `<option ${a === anio ? 'selected' : ''}>${a}</option>`).join(''))}</select>
          <button class="btn btn-ghost" data-act="plantilla">${raw(icon('download', 16))} Descargar plantilla</button>
          ${raw(puedeLimpiar ? `<button class="btn btn-ghost" data-act="limpiar" title="Borra los días guardados con todo a 0 o con fecha posterior a hoy">${icon('trash', 16)} Limpiar días vacíos</button>` : '')}
        </div>
      </div>

      <section class="card">
        <div class="card-h"><div><h3>1 · Selecciona el Excel</h3><p>Plantilla de datos diarios (${lineas.length} ${lineas.length === 1 ? 'línea' : 'líneas'}: ${lineas.map((l) => l.nombre).join(', ')}). También se admite la plantilla unificada del SGI anterior.</p></div></div>
        <div class="card-b">
          <label class="drop-xl" data-drop>
            <input type="file" accept=".xlsx,.xlsm" hidden data-file>
            ${raw(icon('doc', 30))}
            <b data-file-name>Arrastra aquí el archivo o pulsa para elegirlo</b>
            <span>.xlsx · los datos no se guardan hasta que confirmes</span>
          </label>
        </div>
      </section>

      <section class="card" data-revision hidden></section>
      <div data-resultado></div>
      ${raw(verHistorial ? `<section class="card"><div class="card-h"><div><h3>Últimas cargas</h3><p>Quién cargó qué y cuándo</p></div></div><div class="card-b flush" data-historial>${'<div class="skeleton" style="height:80px;margin:16px"></div>'}</div></section>` : '')}`;

    const drop = this.$('[data-drop]');
    ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (ev) => { ev.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (ev) => { ev.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (ev) => { const f = ev.dataTransfer.files[0]; if (f) this.fire('archivo', f); });
    this.on('change', '[data-file]', (ev, el) => { if (el.files[0]) this.fire('archivo', el.files[0]); el.value = ''; });
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act, this.$('[data-anio]')?.value));
    this.on('change', '[data-asig]', (ev, s) => this.fire('asignar', +s.dataset.asig, s.value));
  }

  setArchivo(nombre, leyendo) {
    this.$('[data-file-name]').textContent = leyendo ? `Leyendo ${nombre}…` : nombre;
    this.$('[data-drop]').classList.toggle('loaded', !leyendo);
  }

  limpiar() {
    const r = this.$('[data-revision]');
    r.hidden = true;
    r.innerHTML = '';
    this.$('[data-resultado]').innerHTML = '';
  }

  renderRevision({ lectura, asignacion, lineas, plan, calculando }) {
    const box = this.$('[data-revision]');
    box.hidden = false;
    if (!lectura.hojas.length) {
      box.innerHTML = `<div class="card-b">${vacio('alert', 'No se han encontrado datos', 'El archivo no tiene una hoja con la columna «Fecha» y las cabeceras de la plantilla. Descarga la plantilla y copia los datos en ella.')}</div>`;
      return;
    }
    const t = plan?.totales;
    const opts = (sel) => `<option value="">— No cargar —</option>${lineas.map((l) => `<option value="${e(l.id)}" ${l.id === sel ? 'selected' : ''}>${e(l.nombre)}</option>`).join('')}`;
    box.innerHTML = `
      <div class="card-h"><div><h3>2 · Revisa antes de cargar</h3><p>${lectura.formato === 'antigua' ? 'Plantilla unificada del SGI anterior · ' : ''}${lectura.hojas.length} ${lectura.hojas.length === 1 ? 'hoja' : 'hojas'} con datos</p></div></div>
      <div class="card-b" style="display:flex;flex-direction:column;gap:14px">
        ${lectura.hojas.map((h, i) => {
          const pl = plan?.lineas.find((x) => x.hoja === h.nombre && x.linea === asignacion[i]);
          return `<div class="hoja-box">
            <div class="hoja-h">
              <div><b>${e(h.nombre)}</b><span class="muted"> · ${h.filas.length} días con datos${h.filas.length ? ` · ${fechaCorta(h.filas[0].fecha)} – ${fechaCorta(h.filas.at(-1).fecha)}` : ''} · ${h.columnas.length} columnas reconocidas</span></div>
              <label class="field" style="flex-direction:row;align-items:center;gap:8px;margin-left:auto"><span>Cargar en</span><select class="select" data-asig="${i}">${opts(asignacion[i])}</select></label>
            </div>
            ${pl ? this.#tablaDias(pl) : asignacion[i] ? '<div class="skeleton" style="height:60px"></div>' : '<p class="nota-mini">Esta hoja no se cargará.</p>'}
          </div>`;
        }).join('')}
        ${t ? `<div class="resumen-carga">
          ${this.#cifra('Analíticas nuevas', t.anNuevas, 'ok')}${this.#cifra('Analíticas que cambian', t.anCambian, 'warn')}
          ${this.#cifra('Datos de explotación nuevos', t.exNuevas, 'ok')}${this.#cifra('Datos de explotación que cambian', t.exCambian, 'warn')}
          ${this.#cifra('Días sin cambios', t.sinCambios, 'mute')}${t.bloqueadas ? this.#cifra('No permitidos', t.bloqueadas, 'bad') : ''}
        </div>
        ${t.anValidadas ? `<div class="alerta warn">${icon('alert', 16)}<div><b>${t.anValidadas} analítica(s) ya validada(s) cambiarán</b> y volverán a quedar pendientes de validar.</div></div>` : ''}
        ${t.bloqueadas ? `<div class="alerta bad">${icon('alert', 16)}<div><b>${t.bloqueadas} día(s) no se cargarán:</b> son analíticas validadas o registradas por otra persona. Pide a supervisión que haga la carga si hay que corregirlas.</div></div>` : ''}
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-primary" data-act="cargar" ${t.anNuevas + t.anCambian + t.exNuevas + t.exCambian === 0 ? 'disabled' : ''}>${icon('check', 16)} Cargar y repartir datos</button>
          <button class="btn btn-ghost" data-act="cancelar">Cancelar</button>
          <span class="muted" data-progreso></span>
        </div>` : calculando ? '<div class="nota-mini">Comparando con los datos guardados…</div>' : ''}
      </div>`;
  }

  #cifra(lbl, n, cls) {
    return `<div class="cifra ${cls}"><b>${n}</b><span>${lbl}</span></div>`;
  }

  #tablaDias(pl) {
    const dias = [...pl.dias].reverse();
    const visibles = dias.slice(0, 31);
    const nCambian = pl.dias.filter((d) => d.estado !== 'igual').length;
    const fila = (d) => {
      const [cls, txt] = ESTADO[d.estado];
      const cambiados = new Set([...(d.an?.cambios || []), ...(d.ex?.cambios || [])]);
      return `<tr><td class="nowrap"><b>${fechaCorta(d.fecha)}</b></td><td class="nowrap"><span class="tag ${cls}">${txt}</span>${d.an?.validada && !d.an.bloqueo ? ' <span class="tag warn plain">validada</span>' : ''}${d.an?.bloqueo ? ` <span class="nota-mini">${e(d.an.bloqueo)}</span>` : ''}</td>${COLUMNAS_PREVIA.map((c) => {
        const v = d.valores[c.k];
        const marcado = (c.a && cambiados.has(c.a)) || (c.e && cambiados.has(c.e));
        return `<td class="num ${marcado && d.estado === 'cambia' ? 'cambio' : ''}">${v == null ? '' : num(v, v % 1 ? 1 : 0)}</td>`;
      }).join('')}<td class="num">${Object.keys(d.valores).length}</td></tr>`;
    };
    return `<div class="chips" style="margin-bottom:8px"><span class="chip">${pl.dias.length} días</span><span class="chip">${nCambian} con cambios</span>${pl.avisos.length ? `<span class="chip" style="background:var(--warn-bg);color:#7a4a00">${pl.avisos.length} avisos</span>` : ''}</div>
      <div class="table-wrap tall" style="max-height:340px;border:1px solid var(--line);border-radius:10px"><table class="t"><thead><tr><th>Fecha</th><th>Estado</th>${COLUMNAS_PREVIA.map((c) => `<th class="num">${e(c.cab)}${c.u ? `<br><span style="text-transform:none;font-weight:500">${e(c.u)}</span>` : ''}</th>`).join('')}<th class="num">Datos</th></tr></thead>
      <tbody>${visibles.map(fila).join('')}</tbody></table></div>
      ${dias.length > 31 ? `<p class="nota-mini" style="margin-top:6px">Se muestran los 31 días más recientes de ${dias.length}. Las celdas resaltadas modifican un dato ya guardado.</p>` : '<p class="nota-mini" style="margin-top:6px">Las celdas resaltadas modifican un dato ya guardado.</p>'}
      ${pl.avisos.length ? `<details style="margin-top:8px"><summary class="nota-mini" style="cursor:pointer">Ver avisos (${pl.avisos.length})</summary><ul class="avisos">${pl.avisos.slice(0, 200).map((a) => `<li>${e(a)}</li>`).join('')}</ul></details>` : ''}`;
  }

  setProgreso(txt) { const el = this.$('[data-progreso]'); if (el) el.textContent = txt; }
  bloquear(b) { this.$$('[data-act="cargar"],[data-act="cancelar"],[data-asig]').forEach((x) => (x.disabled = b)); }

  renderResultado({ n, plan }) {
    const t = plan.totales;
    this.$('[data-revision]').hidden = true;
    this.$('[data-resultado]').innerHTML = `<div class="status ok"><div class="dot">${icon('check', 20)}</div><div><b>Datos cargados y repartidos</b>
      <span>${t.anNuevas + t.anCambian} analíticas (${t.anNuevas} nuevas) · ${t.exNuevas + t.exCambian} días de explotación · ${n} escrituras. Ya los tienes en Control de calidad y en el panel.</span></div>
      <div class="r" style="display:flex;gap:8px"><a class="btn btn-ghost btn-sm" href="#/analiticas">Ver calidad</a><button class="btn btn-ghost btn-sm" data-act="otra">Cargar otro archivo</button></div></div>`;
  }

  renderHistorial(items) {
    const box = this.$('[data-historial]');
    if (!box) return;
    if (!items.length) { box.innerHTML = vacio('clock', 'Aún no hay cargas', 'Aquí aparecerá cada archivo que se cargue.'); return; }
    box.innerHTML = `<div class="table-wrap"><table class="t"><thead><tr><th>Cuándo</th><th>Quién</th><th>Archivo</th><th>Líneas y fechas</th><th class="num">Analíticas</th><th class="num">Explotación</th></tr></thead><tbody>
      ${items.map((c) => `<tr><td class="nowrap">${fechaHora(c.en)} <span class="muted">· ${haceTiempo(c.en)}</span></td><td>${e(c.por?.nombre || '')}</td><td>${e(c.archivo || '')}</td>
        <td>${(c.lineas || []).map((l) => `${e(l.nombre)}: ${fechaCorta(l.desde)}–${fechaCorta(l.hasta)}`).join('<br>')}</td>
        <td class="num">${(c.totales?.anNuevas || 0) + (c.totales?.anCambian || 0)}</td><td class="num">${(c.totales?.exNuevas || 0) + (c.totales?.exCambian || 0)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }
}
