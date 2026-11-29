import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { tag, vacio } from '../ui/partials.js';
import { ESTADOS_NC, GRAVEDAD_NC, ORIGEN_NC } from '../models/NoConformidadModel.js';
import { fechaCorta, fechaHora, diasHasta, escapeHtml as e } from '../utils/format.js';

export class NoConformidadesView extends View {
  render() {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>No conformidades</h2><p>Registro y tratamiento · ISO 9001 / 14001 apartado 10.2</p></div>
        <div class="actions">
          <div class="search">${raw(icon('search', 16))}<input data-buscar placeholder="Buscar código o texto" aria-label="Buscar"></div>
          <div class="seg">${raw(['abiertas', 'cerradas', 'todas'].map((f, i) => `<button data-filtro="${f}" class="${i ? '' : 'on'}">${f[0].toUpperCase() + f.slice(1)}</button>`).join(''))}</div>
          <button class="btn btn-primary" data-act="nueva">${raw(icon('plus', 16))} Abrir NC</button>
        </div>
      </div>
      <div class="grid g-kpi" data-kpis></div>
      <section class="card"><div class="card-b flush"><div class="table-wrap" data-tabla></div></div></section>`;

    this.on('click', '[data-filtro]', (ev, b) => { this.$$('[data-filtro]').forEach((x) => x.classList.toggle('on', x === b)); this.fire('filtro', b.dataset.filtro); });
    this.on('input', '[data-buscar]', (ev, i) => this.fire('buscar', i.value));
    this.on('click', '[data-act="nueva"]', () => this.fire('nueva'));
    this.on('click', 'tr[data-id]', (ev, tr) => this.fire('ver', tr.dataset.id));
  }

  renderKpis(c) {
    const k = (ico, cls, lbl, v, sub) => `<div class="card kpi"><div class="top"><div class="ico ${cls}">${icon(ico, 18)}</div><div class="lbl">${lbl}</div></div><div class="val">${v}</div><div class="sub">${sub}</div></div>`;
    this.$('[data-kpis]').innerHTML = [
      k('alert', c.abiertas ? 'bad' : '', 'Abiertas', c.abiertas, 'Pendientes de analizar'),
      k('clock', c.tratamiento ? 'warn' : '', 'En tratamiento', c.tratamiento, `${c.vencidas} con plazo vencido`),
      k('shield', 'info', 'Verificar eficacia', c.verificacion, 'Acciones ya implantadas'),
      k('check', '', `Cerradas ${new Date().getFullYear()}`, c.cerradasAno, `Tiempo medio de cierre ${c.diasMedio ?? '—'} d`),
    ].join('');
  }

  renderTabla(items) {
    if (!items.length) { this.$('[data-tabla]').innerHTML = vacio('shield', 'Sin no conformidades', 'No hay registros para este filtro.'); return; }
    this.$('[data-tabla]').innerHTML = `<table class="t"><thead><tr><th>Código</th><th>Descripción</th><th>Origen</th><th>Gravedad</th><th>Estado</th><th>Responsable</th><th>Plazo</th></tr></thead><tbody>
      ${items.map((n) => {
        const st = ESTADOS_NC[n.estado], g = GRAVEDAD_NC[n.gravedad] || GRAVEDAD_NC.menor;
        const d = n.estado !== 'cerrada' ? diasHasta(n.fechaLimite) : null;
        return `<tr class="click" data-id="${e(n.id)}"><td class="mono nowrap"><b>${e(n.codigo)}</b></td>
          <td><b>${e(n.titulo)}</b><div class="muted" style="font-size:12px">Abierta ${n.abiertaEn ? fechaHora(n.abiertaEn).slice(0, 8) : 'ahora'} por ${e(n.abiertaPor?.nombre || '')}</div></td>
          <td>${e(ORIGEN_NC[n.origen] || n.origen || '—')}</td><td>${tag(g.texto, g.clase, true)}</td><td>${tag(st.texto, st.clase)}</td>
          <td>${e(n.responsable?.nombre || '—')}</td>
          <td class="nowrap">${n.fechaLimite ? `<span class="${d !== null && d < 0 ? 'c-bad' : ''}">${fechaCorta(n.fechaLimite)}</span>` : '—'}</td></tr>`;
      }).join('')}</tbody></table>`;
  }
}

/** Contenido del detalle (modal) de una NC. */
export function detalleNC(n, acciones) {
  const st = ESTADOS_NC[n.estado], g = GRAVEDAD_NC[n.gravedad] || GRAVEDAD_NC.menor;
  return `<div style="display:flex;gap:8px;margin-bottom:14px">${tag(st.texto, st.clase)}${tag('Gravedad ' + g.texto.toLowerCase(), g.clase, true)}</div>
    <dl class="kv">
      <dt>Origen</dt><dd>${e(ORIGEN_NC[n.origen] || '—')}</dd>
      <dt>Descripción</dt><dd>${e(n.descripcion || '—')}</dd>
      <dt>Causa raíz</dt><dd>${e(n.causa || '—')}</dd>
      <dt>Acción correctiva</dt><dd>${e(n.accion || '—')}</dd>
      <dt>Responsable</dt><dd>${e(n.responsable?.nombre || '—')}${n.fechaLimite ? ' · plazo ' + fechaCorta(n.fechaLimite) : ''}</dd>
      ${n.eficacia ? `<dt>Eficacia</dt><dd>${e(n.eficacia)}</dd>` : ''}
    </dl>
    <h4 style="margin:18px 0 10px;font-size:13px">Historial</h4>
    <div class="tl">${(n.historial || []).map((h) => `<div><b>${e(h.texto)}</b> · ${e(h.por)} <small>${fechaHora(h.en)}</small></div>`).join('')}</div>
    ${acciones ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:1px solid var(--line)">${acciones}</div>` : ''}`;
}
