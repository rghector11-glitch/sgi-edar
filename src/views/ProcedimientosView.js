import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { vacio } from '../ui/partials.js';
import { escapeHtml as e } from '../utils/format.js';

/** Bloques compartidos por la vista y el informe impreso. */
export const nombreCategoria = (cats, k) => cats.find((c) => c.k === k)?.t || '';

function detalleHtml(d) {
  if (!d) return '';
  const cuerpo = d.items ? `<ol>${d.items.map((i) => `<li>${e(i)}</li>`).join('')}</ol>` : `<p>${e(d.texto)}</p>`;
  return `<div class="pr-det"><b>${e(d.titulo)}</b>${cuerpo}</div>`;
}

export function tablaHtml(t) {
  if (!t) return '';
  return `<table class="pr-tabla"><thead><tr>${t.cab.map((c) => `<th>${e(c)}</th>`).join('')}</tr></thead>
    <tbody>${t.filas.map((f) => `<tr>${f.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/** Índice de procedimientos. */
export class ProcedimientosView extends View {
  render({ categorias, filtros }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Procedimientos de laboratorio</h2><p>Métodos de análisis paso a paso, con calculadoras y versión imprimible</p></div>
      </div>
      <div class="pr-filtros">
        <div class="search">${raw(icon('search', 16))}<input data-q value="${filtros.q || ''}" placeholder="Buscar procedimiento, equipo, unidad…" aria-label="Buscar"></div>
        <div class="pr-chips">${raw([{ k: '', t: 'Todos' }, ...categorias].map((c) => `<button class="pr-chip ${c.k === filtros.cat ? 'on' : ''}" data-cat="${e(c.k)}">${e(c.t)}</button>`).join(''))}</div>
      </div>
      <div data-lista></div>`;

    this.on('input', '[data-q]', (ev, el) => this.fire('filtro', 'q', el.value.trim()));
    this.on('click', '[data-cat]', (ev, b) => { this.$$('[data-cat]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('filtro', 'cat', b.dataset.cat); });
  }

  renderLista(items, categorias) {
    this.$('[data-lista]').innerHTML = items.length ? `<div class="pr-grid">${items.map((p) => `
      <a class="pr-card" href="#/procedimientos/${e(p.id)}" style="--pc:${e(p.color)}">
        <div class="pr-card-top">
          <div class="pr-ico">${icon(p.icono, 20)}</div>
          <span class="pr-cat">${e(nombreCategoria(categorias, p.categoria))}</span>
        </div>
        <div><b>${e(p.corto)}</b><p>${e(p.subtitulo)}</p></div>
        <div class="pr-meta">
          <span>${icon('clock', 13)} ${e(p.duracion)}</span>
          <span>${icon('target', 13)} ${e(p.metodo)}</span>
          <span>${icon('trend', 13)} ${e(p.unidad)}</span>
        </div>
        <div class="pr-card-foot">${p.calc ? `<span class="tag teal plain">${icon('gauge', 12)} Calculadora</span>` : '<span></span>'}<span class="pr-go">Abrir ${icon('chevron', 14)}</span></div>
      </a>`).join('')}</div>`
      : `<div class="card">${vacio('flask', 'Ningún procedimiento coincide', 'Prueba con otra búsqueda o categoría.')}</div>`;
  }
}

/** Ficha de un procedimiento. */
export class ProcedimientoView extends View {
  render({ p, categoria, calc, vecinos }) {
    let n = 0;
    const secciones = p.secciones.map((s) => `
      <section class="card">
        <div class="card-h"><div><h3>${e(s.titulo)}</h3><p>Pulsa el número de cada paso para marcarlo como hecho</p></div></div>
        <div class="card-b"><ol class="pr-steps">${s.pasos.map((st) => { n += 1; return `
          <li class="pr-step" data-paso="${n}">
            <button class="pr-num" data-check="${n}" title="Marcar como hecho" aria-label="Paso ${n}"><span>${n}</span>${icon('check', 16)}</button>
            <div class="pr-step-b">
              <div class="pr-fase">${e(st.fase)}</div>
              <h4>${e(st.titulo)}</h4>
              <p>${e(st.desc)}</p>
              ${tablaHtml(st.tabla)}
              ${detalleHtml(st.detalle)}
              ${st.aviso ? `<div class="pr-aviso ${e(st.aviso.tipo)}">${icon(st.aviso.tipo === 'bad' ? 'x' : 'alert', 15)}<span>${e(st.aviso.texto)}</span></div>` : ''}
            </div>
          </li>`; }).join('')}</ol></div>
      </section>`).join('');
    this.total = n;

    const lista = (arr, cls, ico) => `<ul class="pr-list ${cls}">${arr.map((t) => `<li>${icon(ico, 15)}<span>${e(t)}</span></li>`).join('')}</ul>`;

    this.root.innerHTML = this.html`
      <div class="page-head">
        <a class="btn btn-ghost btn-sm" href="#/procedimientos">${raw(icon('back', 14))} Procedimientos</a>
        <div class="actions">
          ${raw(vecinos.prev ? `<a class="btn btn-ghost btn-sm" href="#/procedimientos/${e(vecinos.prev.id)}" title="${e(vecinos.prev.corto)}">${icon('back', 14)} ${e(vecinos.prev.corto)}</a>` : '')}
          ${raw(vecinos.next ? `<a class="btn btn-ghost btn-sm" href="#/procedimientos/${e(vecinos.next.id)}" title="${e(vecinos.next.corto)}">${e(vecinos.next.corto)} ${icon('chevron', 14)}</a>` : '')}
          <button class="btn btn-primary" data-act="imprimir">${raw(icon('download', 16))} Imprimir / PDF</button>
        </div>
      </div>

      <section class="pr-hero" style="--pc:${p.color}">
        <div class="pr-hero-ico">${raw(icon(p.icono, 30))}</div>
        <div class="pr-hero-t">
          <span class="pr-cat">${categoria} · ${p.metodo}</span>
          <h2>${p.titulo}</h2>
          <p>${p.subtitulo}</p>
          <div class="pr-tags">${raw(p.tags.map((t) => `<span>${e(t)}</span>`).join(''))}</div>
        </div>
      </section>

      <div class="pr-info" style="--pc:${p.color}">${raw(p.info.map((i) => `<div class="card"><div class="ico">${icon(i.ico, 17)}</div><div><span>${e(i.lbl)}</span><b>${e(i.val)}</b></div></div>`).join(''))}</div>

      ${raw(p.conceptos ? `<div class="pr-conceptos">${p.conceptos.map((c) => `<div class="card pr-concepto ${e(c.color)}"><b>${e(c.sigla)}</b><span>${e(c.nombre)}</span><small>${e(c.desc)}</small></div>`).join('')}</div>` : '')}

      <div class="pr-layout" style="--pc:${p.color}">
        <div class="pr-main">
          <div class="pr-progreso card"><div class="pr-bar"><i data-bar style="width:0"></i></div><span data-prog>0 de ${n} pasos</span><button class="btn btn-ghost btn-sm" data-act="reiniciar">${raw(icon('x', 14))} Reiniciar</button></div>
          ${raw(secciones)}

          ${raw(p.avisos ? `<div class="pr-avisos">${p.avisos.map((a) => `<section class="card pr-avisobox ${e(a.tipo)}"><div class="card-h"><h3>${icon(a.tipo === 'ok' ? 'check' : 'alert', 16)} ${e(a.titulo)}</h3></div><div class="card-b">${lista(a.items, '', 'chevron')}</div></section>`).join('')}</div>` : '')}

          ${raw(p.formulas ? `<section class="card"><div class="card-h"><h3>Fórmulas de cálculo</h3></div><div class="card-b"><div class="pr-formulas">${p.formulas.map((f) => `<div><code><b>${e(f.nombre)}</b> = ${e(f.expr.replace(/^.*?= /, ''))}</code>${f.leyenda ? `<small>${e(f.leyenda)}</small>` : ''}</div>`).join('')}</div></div></section>` : '')}

          <section class="card pr-resultado">
            <div class="ico">${raw(icon('check', 22))}</div>
            <div><span>Resultado</span><b>${p.resultado.titulo}</b><p>${p.resultado.desc}</p></div>
            <div class="pr-unidad">${p.resultado.unidad}</div>
          </section>

          ${raw(p.calidad?.length ? `<section class="card"><div class="card-h"><h3>Control de calidad</h3></div><div class="card-b">${lista(p.calidad, 'qc', 'shield')}</div></section>` : '')}
          ${raw(p.seguridad?.length ? `<section class="card"><div class="card-h"><h3>Seguridad</h3></div><div class="card-b">${lista(p.seguridad, 'seg', 'alert')}</div></section>` : '')}
        </div>

        <aside class="pr-side">
          <section class="card">
            <div class="card-h"><div><h3>Materiales y equipos</h3><p>Márcalos al prepararlos</p></div></div>
            <div class="card-b"><div class="pr-mat">${raw(p.materiales.map((m, i) => `<label class="chk-l"><input type="checkbox" data-mat="${i}"> <span>${e(m)}</span></label>`).join(''))}</div></div>
          </section>
          ${raw(calc ? `<section class="card pr-calc">
            <div class="card-h"><div><h3>${icon('gauge', 16)} Calculadora</h3><p>${e(calc.titulo)}</p></div></div>
            <div class="card-b">
              <div class="pr-campos">${calc.campos.map((c) => `<label class="field"><span>${e(c.lbl)}${c.unit ? ` <em>${e(c.unit)}</em>` : ''}</span>${c.tipo === 'select'
                ? `<select class="select" data-calc="${e(c.k)}">${c.opciones.map(([v, t]) => `<option value="${e(v)}" ${String(c.def) === v ? 'selected' : ''}>${e(t)}</option>`).join('')}</select>`
                : `<input class="input" type="text" inputmode="decimal" data-calc="${e(c.k)}" value="${c.def ?? ''}" placeholder="—">`}</label>`).join('')}</div>
              <div class="pr-res" data-res></div>
            </div>
          </section>` : '')}
        </aside>
      </div>`;

    this.on('click', '[data-check]', (ev, b) => { b.closest('.pr-step').classList.toggle('done'); this.progreso(); });
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    this.on('input', '[data-calc]', () => this.fire('calcular', this.valores()));
    this.on('change', '[data-calc]', () => this.fire('calcular', this.valores()));
  }

  valores() { return Object.fromEntries(this.$$('[data-calc]').map((el) => [el.dataset.calc, el.value])); }

  progreso() {
    const hechos = this.$$('.pr-step.done').length;
    this.$('[data-bar]').style.width = `${this.total ? (hechos / this.total) * 100 : 0}%`;
    this.$('[data-prog]').textContent = hechos === this.total ? `Completado · ${this.total} pasos` : `${hechos} de ${this.total} pasos`;
    this.$('.pr-progreso').classList.toggle('fin', hechos === this.total);
  }

  reiniciar() {
    this.$$('.pr-step.done').forEach((s) => s.classList.remove('done'));
    this.$$('[data-mat]').forEach((c) => { c.checked = false; });
    this.progreso();
  }

  pasosHechos() { return this.$$('.pr-step.done').map((s) => Number(s.dataset.paso)); }

  renderResultados(res) {
    const el = this.$('[data-res]');
    if (!el) return;
    el.innerHTML = res.length ? res.map((r) => `<div class="pr-r ${e(r.cls || '')}"><span>${e(r.lbl)}</span><b>${e(String(r.val))}${r.unit ? ` <small>${e(r.unit)}</small>` : ''}</b>${r.nota ? `<em>${e(r.nota)}</em>` : ''}</div>`).join('')
      : '<p class="muted sm">Introduce los datos para ver el resultado.</p>';
  }

  renderNoEncontrado() {
    this.root.innerHTML = this.html`
      <div class="page-head"><a class="btn btn-ghost btn-sm" href="#/procedimientos">${raw(icon('back', 14))} Procedimientos</a></div>
      <div class="card">${raw(vacio('flask', 'Procedimiento no encontrado', 'Vuelve al índice y elige otro.'))}</div>`;
  }
}
