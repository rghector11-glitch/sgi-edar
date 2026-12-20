import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e, fechaLarga, fechaCorta, fechaHora, num } from '../utils/format.js';
import { CAMPOS, numSms } from '../models/sms/formato.js';
import { vacio } from '../ui/partials.js';

/** SMS diario: valores por línea, vista previa del mensaje, copiar/WhatsApp e historial. */
export class SmsView extends View {
  render({ fecha, puedeGuardar }) {
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>SMS diario</h2><p>Parte diario de explotación: revisa los valores y copia el mensaje</p></div>
        <div class="actions">
          <button class="icon-btn" data-act="anterior" title="Día anterior" aria-label="Día anterior">${raw(icon('back', 18))}</button>
          <input type="date" class="input" data-fecha value="${fecha}" style="width:auto;height:38px" aria-label="Fecha del parte">
          <button class="icon-btn" data-act="siguiente" title="Día siguiente" aria-label="Día siguiente">${raw(icon('chevron', 18))}</button>
          <button class="btn btn-ghost" data-act="copiarTodo">${raw(icon('doc', 16))} Copiar todo</button>
          ${raw(puedeGuardar ? `<button class="btn btn-primary" data-act="guardar">${icon('check', 16)} Guardar parte</button>` : '')}
        </div>
      </div>
      <div data-estado></div>
      <div class="grid g-2e" data-lineas></div>
      <section class="card">
        <div class="card-h"><div><h3>Historial de partes</h3><p>Partes guardados · pulsa una fecha para abrirla</p></div></div>
        <div class="card-b flush" data-historial><div class="skeleton" style="height:80px;margin:16px"></div></div>
      </section>`;

    this.on('change', '[data-fecha]', (ev, el) => el.value && this.fire('fecha', el.value));
    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act, b.dataset.linea));
    this.on('input', '[data-v]', (ev, el) => this.fire('valor', el.dataset.linea, el.dataset.v, el.value));
    this.on('click', '[data-hist]', (ev, b) => this.fire(b.dataset.hist, b.closest('[data-f]').dataset.f, b.dataset.linea));
  }

  setFecha(f) { this.$('[data-fecha]').value = f; }

  renderEstado({ fecha, datos, lineas, parte }) {
    const conDatos = lineas.filter((l) => Object.keys(datos[l.id]?.valores || {}).length);
    let html;
    if (!conDatos.length && !parte) {
      html = `<div class="status warn"><div class="dot">${icon('alert', 20)}</div><div><b>Sin datos para el ${e(fechaLarga(fecha))}</b>
        <span>Rellena los valores a mano o súbelos con el Excel diario.</span></div><a class="r btn btn-ghost btn-sm" href="#/carga-datos">${icon('upload', 14)} Carga de datos</a></div>`;
    } else {
      const origen = conDatos.map((l) => { const o = datos[l.id].origen; return `${e(l.nombre)}: ${[o.an && 'analítica', o.ex && 'explotación'].filter(Boolean).join(' + ')}`; }).join(' · ');
      html = `<div class="status ok"><div class="dot">${icon('message', 20)}</div><div><b>${e(fechaLarga(fecha))}</b>
        <span>${conDatos.length ? 'Datos tomados de ' + origen + '.' : ''}${parte ? ` Parte guardado por ${e(parte.guardadoPor?.nombre || '')} · ${fechaHora(parte.guardadoEn)}.` : ' Parte sin guardar.'}</span></div></div>`;
    }
    this.$('[data-estado]').innerHTML = html;
  }

  renderLineas(lineas, valores, guardados, textos) {
    this.$('[data-lineas]').innerHTML = lineas.map((l) => `
      <section class="card sms-card">
        <div class="card-h"><div><h3>${e(l.nombre)}</h3><p>${e((l.smsTitulo || l.nombre).toUpperCase())}</p></div></div>
        <div class="card-b">
          <div class="sms-form">${['entrada', 'salida'].map((sec) => `
            <div class="sms-sec ${sec}">${sec === 'entrada' ? 'Entrada' : 'Salida'}</div>
            ${CAMPOS.filter((c) => c.sec === sec).map((c) => {
              const v = valores[l.id]?.[c.k];
              const g = guardados[l.id]?.[c.k];
              const editado = v != null && v !== '' && g != null && Number(v) !== Number(g);
              return `<label class="sms-row"><span>${c.etiqueta}${c.u ? ` <em>${c.u}</em>` : ''}${editado ? ` <i class="tag warn plain" title="Dato guardado: ${num(g, 2)}">editado</i>` : ''}</span>
                <input class="input" inputmode="decimal" data-linea="${e(l.id)}" data-v="${c.k}" value="${v == null || v === '' ? '' : c.dec === 0 && Number.isFinite(Number(v)) ? Math.round(Number(v)) : String(v).replace('.', ',')}" placeholder="0"></label>`;
            }).join('')}`).join('')}
          </div>
          <div class="sms-bubble" data-bubble="${e(l.id)}">${e(textos[l.id])}</div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" data-act="copiar" data-linea="${e(l.id)}">${icon('doc', 14)} Copiar</button>
            <button class="btn btn-ghost btn-sm" data-act="whatsapp" data-linea="${e(l.id)}">${icon('message', 14)} WhatsApp</button>
            <button class="btn btn-ghost btn-sm" data-act="restaurar" data-linea="${e(l.id)}" title="Volver a los datos guardados en la aplicación">${icon('back', 14)} Datos originales</button>
          </div>
        </div>
      </section>`).join('');
  }

  setTexto(linea, texto) { const b = this.$(`[data-bubble="${linea}"]`); if (b) b.textContent = texto; }

  renderHistorial(items, lineas, puedeBorrar) {
    const box = this.$('[data-historial]');
    if (!items.length) { box.innerHTML = vacio('message', 'Sin partes guardados', 'Pulsa «Guardar parte» para guardar el del día.'); return; }
    box.innerHTML = `<div class="table-wrap tall" style="max-height:420px"><table class="t"><thead><tr><th>Fecha</th>${lineas.map((l) => `<th class="num">Q entrada ${e(l.nombre)}</th>`).join('')}<th>Guardado por</th><th></th></tr></thead><tbody>
      ${items.map((p) => `<tr data-f="${e(p.fecha)}"><td class="nowrap"><button class="btn btn-ghost btn-sm" data-hist="abrir">${fechaCorta(p.fecha)}</button></td>
        ${lineas.map((l) => `<td class="num">${numSms(p.lineas?.[l.id]?.valores?.q_ent, 0)}</td>`).join('')}
        <td class="muted">${e(p.guardadoPor?.nombre || '')}</td>
        <td class="acts">${lineas.filter((l) => p.lineas?.[l.id]).map((l) => `<button class="btn btn-ghost btn-sm" data-hist="copiar" data-linea="${e(l.id)}">${icon('doc', 13)} ${e(l.nombre)}</button>`).join(' ')}
          ${puedeBorrar ? `<button class="icon-btn sm" data-hist="borrar" title="Eliminar">${icon('trash', 15)}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
  }
}
