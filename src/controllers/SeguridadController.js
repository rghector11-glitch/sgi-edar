import { Controller } from '../core/Controller.js';
import { SeguridadModel, CHECKLIST } from '../models/SeguridadModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { SeguridadView, MEDIDAS, NORMATIVA, nombrePermiso } from '../views/SeguridadView.js';
import { ROLES, PERMISOS } from '../config/app.config.js';
import { imprimirHtml } from '../ui/informeReactor.js';
import { escapeHtml as e } from '../utils/format.js';

/** Seguridad del sistema: comprobación en vivo, medidas, permisos e informe para dirección. */
export class SeguridadController extends Controller {
  async mount(container) {
    this.model = this.use(new SeguridadModel(this.ctx.db));
    this.view = new SeguridadView(container).bind({
      comprobar: () => this.comprobar(),
      informe: () => this.informe(),
      inactividad: (min) => this.guardarInactividad(min),
      checklist: (k, ok) => this.marcar(k, ok),
    });
    const [ultima, ck] = await this.model.cargar();
    this.ultima = ultima;
    this.ck = { estado: ck?.items || {}, actualizadoPor: ck?.actualizadoPor, actualizadoEn: ck?.actualizadoEn };
    this.view.render({
      roles: ROLES, permisos: PERMISOS, demo: this.model.demo,
      inactividadMin: this.inactividad, checklist: { items: CHECKLIST, ...this.ck },
    });
    this.view.renderResultado(this.ultima);
  }

  get inactividad() { return this.session.config?.seguridad?.inactividadMin ?? 30; }

  async comprobar() {
    this.view.progreso('Comprobando…');
    try {
      this.ultima = await this.model.comprobar({ firma: this.session.firma(), inactividadMin: this.inactividad }, (t) => this.view.progreso(t));
      this.view.renderResultado(this.ultima);
      const s = this.ultima.resumen;
      if (s.bad) this.ctx.toast.error(`${s.bad} fallo(s) de seguridad. Revisa los puntos en rojo.`);
      else if (s.warn) this.ctx.toast.warn(`Comprobación terminada: ${s.warn} punto(s) a revisar.`);
      else this.ctx.toast.ok(`Las ${s.total} comprobaciones son correctas.`);
    } catch (err) {
      this.ctx.toast.error(`No se pudo completar la comprobación: ${err?.message || err}`);
    } finally {
      this.view.progreso(null);
    }
  }

  async guardarInactividad(min) {
    const cfg = new ConfigModel(this.ctx.db);
    const ok = await this.run(() => cfg.guardarSeguridad({ ...(this.session.config?.seguridad || {}), inactividadMin: min }, this.session.firma()),
      min ? `La sesión se cerrará tras ${min} minutos sin actividad.` : 'Cierre por inactividad desactivado.');
    if (ok) this.session.setConfig({ ...(this.session.config || {}), seguridad: { ...(this.session.config?.seguridad || {}), inactividadMin: min } });
  }

  async marcar(k, ok) {
    const firma = this.session.firma();
    this.ck.estado = { ...this.ck.estado, [k]: ok ? { ok: true, por: firma.nombre, en: Date.now() } : { ok: false } };
    this.ck.actualizadoPor = firma; this.ck.actualizadoEn = Date.now();
    this.view.renderChecklist({ items: CHECKLIST, ...this.ck });
    await this.run(() => this.model.guardarChecklist(this.ck.estado, firma));
  }

  informe() {
    const r = this.ultima;
    const fecha = (t) => (t ? new Date(t).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' }) : '—');
    const instalacion = this.session.config?.nombre || '';
    const ESTADO = { ok: ['#23955a', 'Correcto'], warn: ['#c77700', 'Revisar'], bad: ['#d6363d', 'Fallo'] };
    const resumen = r ? (r.resumen.bad ? 'Hay fallos de seguridad que corregir' : r.resumen.warn ? 'Seguro, con puntos a revisar' : 'Todas las comprobaciones son correctas') : 'Sin comprobación';
    const nivel = r ? (r.resumen.bad ? 'bad' : r.resumen.warn ? 'warn' : 'ok') : 'warn';
    const ck = CHECKLIST.map((i) => ({ ...i, st: this.ck.estado[i.k] }));
    const permisos = Object.entries(PERMISOS).map(([k, rs]) => ({ ...nombrePermiso(k), rs }));
    const roles = Object.values(ROLES);

    imprimirHtml(`<style>
      #print-area{font:9.4pt/1.45 'Plus Jakarta Sans',Arial,sans-serif;color:#152132}@page{size:A4;margin:14mm 13mm}
      #print-area *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      #print-area header{border-bottom:3px solid #0e9f8e;padding-bottom:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:flex-end}
      #print-area h1{font-size:18pt;margin:0}#print-area .sub{color:#46566b;font-size:9pt}
      #print-area h2{font-size:10pt;text-transform:uppercase;letter-spacing:.06em;color:#0b8f80;margin:16px 0 6px;border-bottom:1px solid #e4e9f0;padding-bottom:3px;break-after:avoid}
      #print-area .res{border-radius:6px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;border:1px solid}
      #print-area .res.ok{background:#e6f6ec;border-color:#bfe6cc}#print-area .res.warn{background:#fdf3e0;border-color:#f2d6a2}#print-area .res.bad{background:#fdecec;border-color:#f4c2c4}
      #print-area .res b{font-size:12pt}#print-area .cnt{white-space:nowrap;flex-shrink:0;margin-left:12px}#print-area .cnt span{margin-left:12px;font-weight:700}
      #print-area table{width:100%;border-collapse:collapse;margin:4px 0}
      #print-area th,#print-area td{border:1px solid #d4dce6;padding:3px 7px;text-align:left;vertical-align:top;font-size:8.6pt}
      #print-area th{background:#f4f6f9}#print-area .c{text-align:center;width:70px}
      #print-area .st{font-weight:700;white-space:nowrap}
      #print-area .grupo p{break-after:avoid}#print-area tr{break-inside:avoid}#print-area thead{display:table-header-group}
      #print-area .medida{margin:3px 0;break-inside:avoid}#print-area .medida b{display:block}
      #print-area .nota{font-size:8pt;color:#46566b;margin-top:6px}
      #print-area .firmas{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}
      #print-area .firmas div{border-top:1px solid #152132;padding-top:4px;font-size:8.5pt}
      #print-area footer{margin-top:14px;display:flex;justify-content:space-between;font-size:8pt;color:#7b889a;border-top:1px solid #e4e9f0;padding-top:6px}
    </style>
    <header><div><h1>Informe de seguridad del sistema</h1><div class="sub">SGI · Sistema de gestión de calidad de la EDAR</div></div>
      <div class="sub" style="text-align:right">${e(instalacion)}<br>Emitido: ${fecha(Date.now())}</div></header>

    <h2>1. Resultado de la comprobación</h2>
    ${r ? `<div class="res ${nivel}"><div><b>${resumen}</b><br>Comprobación del ${fecha(r.en)}${r.por ? ` · ejecutada por ${e(r.por.nombre)}` : ''}${r.demo ? ' · MODO DEMOSTRACIÓN (pruebas de servidor simuladas)' : ''}</div>
      <div class="cnt"><span style="color:#23955a">${r.resumen.ok} correctas</span><span style="color:#c77700">${r.resumen.warn} a revisar</span><span style="color:#d6363d">${r.resumen.bad} fallos</span></div></div>
      ${r.grupos.map((g) => `<div class="grupo"><p style="margin:10px 0 3px"><b>${e(g.t)}.</b> ${e(g.d)}</p>
        <table><thead><tr><th style="width:34%">Prueba</th><th>Resultado</th><th style="width:70px">Estado</th></tr></thead>${g.items.map((i) => `<tr><td>${e(i.t)}</td><td>${e(i.det)}</td><td class="st" style="color:${ESTADO[i.estado][0]}">${ESTADO[i.estado][1]}</td></tr>`).join('')}</table></div>`).join('')}`
      : '<p>No se ha ejecutado ninguna comprobación. Ejecútala en la página «Seguridad» antes de imprimir el informe.</p>'}

    <h2>2. Medidas de seguridad implantadas</h2>
    ${MEDIDAS.map((m) => `<div class="medida"><b>${e(m.t)}</b>${e(m.d)}</div>`).join('')}
    <p class="medida"><b>Cierre de sesión configurado</b>${this.inactividad ? `Tras ${this.inactividad} minutos sin actividad.` : 'Desactivado.'}</p>

    <h2>3. Comprobaciones en la consola de Firebase</h2>
    <table><tr><th>Comprobación</th><th style="width:170px">Revisión</th></tr>${ck.map((i) => `<tr><td><b>${e(i.t)}</b><br><span style="color:#46566b">${e(i.ver)}</span></td><td>${i.st?.ok ? `<b style="color:#23955a">Revisado</b><br>${e(i.st.por || '')}<br>${fecha(i.st.en)}` : '<b style="color:#c77700">Pendiente</b>'}</td></tr>`).join('')}</table>

    <h2>4. Permisos por rol</h2>
    <table><tr><th>Módulo</th><th>Acción</th>${roles.map((x) => `<th class="c">${e(x.nombre)}</th>`).join('')}</tr>
      ${permisos.map((p) => `<tr><td>${e(p.modulo)}</td><td>${e(p.accion)}</td>${roles.map((x) => `<td class="c">${p.rs.includes(x.id) ? '✔' : '—'}</td>`).join('')}</tr>`).join('')}</table>
    <p class="nota">Las mismas reglas las aplica el servidor (reglas de seguridad de Cloud Firestore): aunque se manipulase la web, el servidor rechazaría las operaciones no permitidas.</p>

    <h2>5. Relación con la normativa (orientativa)</h2>
    <table>${NORMATIVA.map((n) => `<tr><td style="width:150px"><b>${e(n.n)}</b></td><td><b>${e(n.t)}.</b> ${e(n.d)}</td></tr>`).join('')}</table>
    <p class="nota">Este informe demuestra la existencia y el funcionamiento de los controles técnicos en la fecha indicada. No sustituye a una auditoría o certificación externa, para la que puede servir como evidencia.</p>

    <div class="firmas"><div>Elaborado por: ${e(this.session.nombre || '')}</div><div>Revisado / aprobado por:</div></div>
    <footer><span>${e(instalacion)} · Informe de seguridad</span><span>${fecha(Date.now())}</span></footer>`, 'Informe de seguridad');
  }
}
