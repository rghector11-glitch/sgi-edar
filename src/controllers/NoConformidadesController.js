import { Controller } from '../core/Controller.js';
import { NoConformidadesView, detalleNC } from '../views/NoConformidadesView.js';
import { NoConformidadModel, GRAVEDAD_NC, ORIGEN_NC } from '../models/NoConformidadModel.js';
import { UsuarioModel } from '../models/UsuarioModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { icon } from '../ui/icons.js';
import { diasHasta, isoDate } from '../utils/format.js';

export class NoConformidadesController extends Controller {
  async mount(container) {
    const { db, auth } = this.ctx;
    this.filtro = 'abiertas';
    this.texto = '';
    this.model = this.use(new NoConformidadModel(db));
    this.usuarios = this.use(new UsuarioModel(db, auth));
    if (this.can('nc.gestionar')) this.usuarios.watchTodos();

    this.view = new NoConformidadesView(container).bind({
      filtro: (f) => { this.filtro = f; this.pintar(); },
      buscar: (t) => { this.texto = t.toLowerCase(); this.pintar(); },
      nueva: () => this.nueva(),
      ver: (id) => this.ver(id),
    });
    this.view.render();
    this.model.on('change', () => this.pintar());
    this.model.watchTodas();
  }

  pintar() {
    const all = this.model.items;
    const y = new Date().getFullYear();
    const cerradasAno = all.filter((n) => n.estado === 'cerrada' && new Date(n.cerradaEn).getFullYear() === y);
    const dias = cerradasAno.filter((n) => n.cerradaEn && n.abiertaEn).map((n) => (n.cerradaEn - n.abiertaEn) / 864e5);
    this.view.renderKpis({
      abiertas: all.filter((n) => n.estado === 'abierta').length,
      tratamiento: all.filter((n) => n.estado === 'en_tratamiento').length,
      verificacion: all.filter((n) => n.estado === 'verificacion').length,
      vencidas: all.filter((n) => n.estado !== 'cerrada' && (diasHasta(n.fechaLimite) ?? 1) < 0).length,
      cerradasAno: cerradasAno.length,
      diasMedio: dias.length ? Math.round(dias.reduce((a, b) => a + b, 0) / dias.length) : null,
    });
    let items = all;
    if (this.filtro === 'abiertas') items = items.filter((n) => n.estado !== 'cerrada');
    if (this.filtro === 'cerradas') items = items.filter((n) => n.estado === 'cerrada');
    if (this.texto) items = items.filter((n) => `${n.codigo} ${n.titulo} ${n.descripcion}`.toLowerCase().includes(this.texto));
    this.view.renderTabla(items);
  }

  async nueva() {
    const plantas = ConfigModel.plantas(this.session.config);
    const d = await this.ctx.modal.form({
      titulo: 'Abrir no conformidad', subtitulo: `Se asignará el código ${this.model.siguienteCodigo()}`, ancho: 600, textoEnviar: 'Abrir NC',
      campos: [
        { name: 'titulo', label: 'Título', required: true, full: true, placeholder: 'Qué ha pasado, en una frase' },
        { name: 'origen', label: 'Origen', type: 'select', options: Object.entries(ORIGEN_NC).map(([k, v]) => ({ value: k, label: v })) },
        { name: 'gravedad', label: 'Gravedad', type: 'select', options: Object.entries(GRAVEDAD_NC).map(([k, v]) => ({ value: k, label: v.texto })), default: 'menor' },
        ...(plantas.length > 1 ? [{ name: 'planta', label: 'Línea', type: 'select', options: plantas.map((p) => ({ value: p.id, label: p.nombre })) }] : []),
        { name: 'descripcion', label: 'Descripción del hecho', type: 'textarea', required: true, full: true, rows: 4, placeholder: 'Dónde, cuándo, valores medidos, evidencias…' },
      ],
    });
    if (!d) return;
    await this.run(() => this.model.abrir({ ...d, planta: d.planta || plantas[0].id }, this.session.firma()), 'No conformidad abierta.');
  }

  ver(id) {
    const n = this.model.items.find((x) => x.id === id);
    if (!n) return;
    const g = this.can('nc.gestionar');
    const b = (act, txt, cls = 'btn-ghost', ic = 'chevron') => `<button class="btn ${cls} btn-sm" data-nc="${act}">${icon(ic, 14)} ${txt}</button>`;
    let acc = '';
    if (g) {
      if (n.estado === 'abierta') acc += b('tratar', 'Analizar causa y definir acción', 'btn-primary', 'edit');
      if (n.estado === 'en_tratamiento') acc += b('tratar', 'Editar análisis') + b('verificar', 'Acción implantada → verificar', 'btn-primary', 'check');
      if (n.estado === 'verificacion') acc += b('cerrar', 'Cerrar NC (eficaz)', 'btn-primary', 'check') + b('tratar', 'No eficaz → nueva acción', 'btn-ghost', 'back');
      if (n.estado === 'cerrada') acc += b('reabrir', 'Reabrir', 'btn-ghost', 'back');
    }
    const m = this.ctx.modal.open({ titulo: `${n.codigo} · ${n.titulo}`, ancho: 680, body: detalleNC(n, acc) });
    m.el.querySelectorAll('[data-nc]').forEach((btn) => btn.addEventListener('click', () => { m.close(); this.accion(n, btn.dataset.nc); }));
  }

  async accion(n, act) {
    const firma = this.session.firma();
    if (act === 'tratar') {
      const us = this.usuarios.activos().filter((u) => u.rol !== 'operador');
      const d = await this.ctx.modal.form({
        titulo: 'Análisis y acción correctiva', subtitulo: n.codigo, ancho: 600,
        valores: { causa: n.causa, accion: n.accion, responsable: n.responsable?.uid || firma.uid, fechaLimite: n.fechaLimite || isoDate(new Date(Date.now() + 15 * 864e5)) },
        campos: [
          { name: 'causa', label: 'Causa raíz', type: 'textarea', required: true, full: true, help: 'Usa los 5 porqués o un diagrama de Ishikawa si ayuda.' },
          { name: 'accion', label: 'Acción correctiva', type: 'textarea', required: true, full: true },
          { name: 'responsable', label: 'Responsable', type: 'select', options: (us.length ? us : [{ id: firma.uid, nombre: firma.nombre }]).map((u) => ({ value: u.id, label: u.nombre })) },
          { name: 'fechaLimite', label: 'Plazo', type: 'date' },
        ],
      });
      if (!d) return;
      const r = us.find((u) => u.id === d.responsable) || { id: firma.uid, nombre: firma.nombre };
      await this.run(() => this.model.actualizar(n, { causa: d.causa, accion: d.accion, fechaLimite: d.fechaLimite, responsable: { uid: r.id, nombre: r.nombre }, estado: 'en_tratamiento' },
        firma, n.estado === 'verificacion' ? 'Acción no eficaz: nueva acción definida' : n.estado === 'abierta' ? 'En tratamiento' : 'Análisis actualizado'), 'No conformidad actualizada.');
    } else if (act === 'verificar') {
      await this.run(() => this.model.actualizar(n, { estado: 'verificacion' }, firma, 'Acción implantada · pendiente de verificar eficacia'), 'Pendiente de verificar eficacia.');
    } else if (act === 'cerrar') {
      const d = await this.ctx.modal.form({
        titulo: 'Cerrar no conformidad', subtitulo: n.codigo, ancho: 520, textoEnviar: 'Cerrar NC',
        campos: [{ name: 'eficacia', label: 'Evidencia de eficacia', type: 'textarea', required: true, full: true, placeholder: 'Cómo se ha comprobado que el problema no se repite' }],
      });
      if (d) await this.run(() => this.model.actualizar(n, { estado: 'cerrada', eficacia: d.eficacia }, firma, 'Cerrada'), 'No conformidad cerrada.');
    } else if (act === 'reabrir') {
      await this.run(() => this.model.actualizar(n, { estado: 'en_tratamiento' }, firma, 'Reabierta'), 'No conformidad reabierta.');
    }
  }
}
