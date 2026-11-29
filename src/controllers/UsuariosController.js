import { Controller } from '../core/Controller.js';
import { UsuariosView } from '../views/UsuariosView.js';
import { UsuarioModel } from '../models/UsuarioModel.js';
import { ROLES } from '../config/app.config.js';

const opcionesRol = Object.values(ROLES).map((r) => ({ value: r.id, label: r.nombre }));

/** Gestión de usuarios (solo administrador). */
export class UsuariosController extends Controller {
  async mount(container) {
    this.model = this.use(new UsuarioModel(this.ctx.db, this.ctx.auth));
    this.view = new UsuariosView(container).bind({
      nuevo: () => this.nuevo(),
      editar: (id) => this.editar(id),
    });
    this.view.render();
    this.model.on('change', (items) => this.view.renderTabla(items, this.session.uid));
    this.model.watchTodos();
  }

  async nuevo() {
    const d = await this.ctx.modal.form({
      titulo: 'Nuevo usuario', subtitulo: 'Se creará su cuenta de acceso con esta contraseña inicial', ancho: 520, textoEnviar: 'Crear usuario',
      campos: [
        { name: 'nombre', label: 'Nombre y apellidos', required: true, full: true, autocomplete: 'off' },
        { name: 'email', label: 'Correo electrónico', type: 'email', required: true, full: true, autocomplete: 'off' },
        { name: 'rol', label: 'Rol', type: 'select', options: opcionesRol, default: 'operador' },
        { name: 'password', label: 'Contraseña inicial', type: 'password', required: true, autocomplete: 'new-password', help: 'Mínimo 8 caracteres. Pídele que la cambie al entrar.' },
      ],
      validar: (x) => (!/^\S+@\S+\.\S+$/.test(x.email) ? 'El correo no es válido.' : x.password.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : null),
    });
    if (d) await this.run(() => this.model.crear(d, this.session.firma()), `Usuario ${d.nombre} creado.`);
  }

  async editar(id) {
    const u = this.model.items.find((x) => x.id === id);
    if (!u) return;
    const d = await this.ctx.modal.form({
      titulo: 'Editar usuario', subtitulo: u.email, ancho: 480,
      valores: { nombre: u.nombre, rol: u.rol, activo: u.activo !== false },
      campos: [
        { name: 'nombre', label: 'Nombre', required: true, full: true },
        { name: 'rol', label: 'Rol', type: 'select', options: opcionesRol, full: true },
        { name: 'activo', label: 'Usuario activo (puede iniciar sesión)', type: 'checkbox', full: true },
      ],
    });
    if (d) await this.run(() => this.model.actualizar(id, d), 'Usuario actualizado.');
  }
}
