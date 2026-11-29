import { Controller } from '../core/Controller.js';
import { TareasView } from '../views/TareasView.js';
import { TareaModel, PRIORIDADES } from '../models/TareaModel.js';
import { UsuarioModel } from '../models/UsuarioModel.js';
import { isoDate, fechaCorta, fechaHora, escapeHtml as e } from '../utils/format.js';

export class TareasController extends Controller {
  async mount(container) {
    const { db, auth, session } = this.ctx;
    this.tab = 'pendientes';
    this.persona = '';
    this.verEquipo = session.rol !== 'operador';

    this.tareas = this.use(new TareaModel(db));
    this.usuarios = this.use(new UsuarioModel(db, auth));

    this.view = new TareasView(container).bind({
      tab: (t) => { this.tab = t; this.pintar(); },
      persona: (uid) => { this.persona = uid; this.pintar(); },
      nueva: () => this.nueva(),
      toggle: (id) => this.toggle(id),
      borrar: (id) => this.borrar(id),
      ver: (id) => this.ver(id),
    });

    this.view.render({ puedeCrear: this.can('tareas.crear'), usuarios: [], verEquipo: this.verEquipo });
    if (this.verEquipo) {
      this.usuarios.on('change', () => this.view.setUsuarios(this.usuarios.activos()));
      this.usuarios.watchTodos();
    }
    this.tareas.on('change', () => this.pintar());
    this.tareas.watchTodas();
  }

  pintar() {
    const uid = this.verEquipo ? this.persona || null : this.session.uid;
    const items = this.tab === 'pendientes' ? this.tareas.pendientes(uid) : this.tareas.completadas(uid);
    this.view.renderLista(items, {
      tab: this.tab, verEquipo: this.verEquipo, puedeBorrar: this.can('tareas.borrar'),
      puedeCompletar: (t) => this.can('tareas.completar') && (this.session.rol !== 'operador' || t.asignadoA?.uid === this.session.uid),
    });
  }

  async nueva() {
    const ops = this.usuarios.activos();
    if (!ops.length) return this.ctx.toast.warn('No hay usuarios activos a los que asignar.');
    const d = await this.ctx.modal.form({
      titulo: 'Nueva tarea', ancho: 560, textoEnviar: 'Crear tarea',
      campos: [
        { name: 'titulo', label: 'Tarea', required: true, full: true, placeholder: 'Ej.: Limpiar vertederos del decantador' },
        { name: 'asignado', label: 'Asignar a', type: 'select', required: true, options: ops.map((u) => ({ value: u.id, label: `${u.nombre} (${u.rol})` })) },
        { name: 'prioridad', label: 'Prioridad', type: 'select', options: Object.entries(PRIORIDADES).map(([k, v]) => ({ value: k, label: v.texto })), default: 'media' },
        { name: 'vence', label: 'Fecha límite', type: 'date', default: isoDate(new Date(Date.now() + 2 * 864e5)), min: isoDate() },
        { name: 'descripcion', label: 'Instrucciones', type: 'textarea', full: true },
      ],
    });
    if (!d) return;
    const u = ops.find((x) => x.id === d.asignado);
    await this.run(() => this.tareas.crear({
      titulo: d.titulo, descripcion: d.descripcion, prioridad: d.prioridad, vence: d.vence || null,
      asignadoA: { uid: u.id, nombre: u.nombre },
    }, this.session.firma()), 'Tarea creada.');
  }

  async toggle(id) {
    const t = this.tareas.items.find((x) => x.id === id);
    if (!t) return;
    if (t.estado === 'completada') return this.run(() => this.tareas.reabrir(id), 'Tarea reabierta.');
    const d = await this.ctx.modal.form({
      titulo: 'Completar tarea', subtitulo: t.titulo, ancho: 460, textoEnviar: 'Marcar como hecha',
      campos: [{ name: 'nota', label: 'Nota (opcional)', type: 'textarea', full: true, placeholder: 'Qué se hizo, incidencias…' }],
    });
    if (d) await this.run(() => this.tareas.completar(id, this.session.firma(), d.nota), 'Tarea completada.');
  }

  async borrar(id) {
    const t = this.tareas.items.find((x) => x.id === id);
    if (await this.ctx.modal.confirm(`¿Eliminar la tarea «${t.titulo}»?`, { peligro: true, ok: 'Eliminar' })) {
      await this.run(() => this.tareas.borrar(id), 'Tarea eliminada.');
    }
  }

  ver(id) {
    const t = this.tareas.items.find((x) => x.id === id);
    if (!t) return;
    this.ctx.modal.open({
      titulo: t.titulo, subtitulo: `Prioridad ${PRIORIDADES[t.prioridad]?.texto.toLowerCase()}`, ancho: 520,
      body: `<dl class="kv">
        <dt>Asignada a</dt><dd>${e(t.asignadoA?.nombre || '—')}</dd>
        <dt>Fecha límite</dt><dd>${fechaCorta(t.vence)}</dd>
        <dt>Instrucciones</dt><dd>${e(t.descripcion || '—')}</dd>
        <dt>Creada por</dt><dd>${e(t.creadoPor?.nombre || '—')} · ${fechaHora(t.creadoEn)}</dd>
        ${t.estado === 'completada' ? `<dt>Completada</dt><dd>${e(t.completadoPor?.nombre || '')} · ${fechaHora(t.completadoEn)}</dd><dt>Nota</dt><dd>${e(t.nota || '—')}</dd>` : ''}
      </dl>`,
    });
  }
}
