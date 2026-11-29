import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';

/** Pantalla de acceso y asistente de primera instalación. */
export class LoginView extends View {
  render({ appName, nombrePlanta, demo, instalar }) {
    this.root.innerHTML = this.html`
      <div class="auth">
        <aside class="auth-art">
          <div class="brand">
            <div class="brand-mark">${raw(icon('drop', 20))}</div>
            <div class="brand-txt"><b style="color:#fff">${appName}</b><span style="color:rgba(255,255,255,.8)">${nombrePlanta || 'Gestión de calidad · EDAR'}</span></div>
          </div>
          <div>
            <h1>Calidad del agua, tareas y no conformidades en un solo lugar.</h1>
            <p>Registro diario de analíticas con control automático frente al RD 509/1996, trazabilidad por usuario y acceso desde cualquier dispositivo.</p>
            <ul>
              <li>${raw(icon('check', 16))} Control de vertido y rendimientos</li>
              <li>${raw(icon('check', 16))} Tareas y no conformidades (ISO 9001 · 14001)</li>
              <li>${raw(icon('check', 16))} Roles: administrador, supervisor y operador</li>
            </ul>
          </div>
          <svg class="waves" viewBox="0 0 800 120" preserveAspectRatio="none"><path d="M0 60 C150 10 250 110 400 60 S650 10 800 60 V120 H0Z" fill="#fff" opacity=".35"/><path d="M0 80 C150 40 250 120 400 80 S650 40 800 80 V120 H0Z" fill="#fff" opacity=".45"/></svg>
        </aside>
        <main class="auth-form">
          ${raw(instalar ? this.#setupHtml() : this.#loginHtml(demo))}
        </main>
      </div>`;

    this.on('submit', 'form', (e) => {
      e.preventDefault();
      const f = e.target;
      const d = Object.fromEntries(new FormData(f).entries());
      this.setBusy(true);
      this.fire(f.dataset.form, d);
    });
    this.on('click', '[data-demo]', (e, b) => {
      this.$('[name=email]').value = b.dataset.demo;
      this.$('[name=password]').value = 'demo1234';
      this.$('form').requestSubmit();
    });
    this.on('click', '[data-reset]', () => this.fire('reset', this.$('[name=email]').value));
  }

  #loginHtml(demo) {
    return `
      <form class="auth-box" data-form="login" novalidate>
        <div><h2>Iniciar sesión</h2></div>
        <p>Accede con tu correo y contraseña.</p>
        <label class="field"><span>Correo electrónico</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="field"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password" required></label>
        <div class="form-err" hidden></div>
        <button class="btn btn-primary" type="submit">Entrar</button>
        <button class="link" type="button" data-reset>¿Has olvidado la contraseña?</button>
        ${demo ? `<div class="demo-box"><b>Modo demostración · entra como:</b>
          <div class="accs">
            <button type="button" data-demo="admin@demo.es">Administrador</button>
            <button type="button" data-demo="supervisor@demo.es">Supervisor</button>
            <button type="button" data-demo="operador@demo.es">Operador</button>
          </div></div>` : ''}
      </form>`;
  }

  #setupHtml() {
    return `
      <form class="auth-box" data-form="instalar" novalidate>
        <div><span class="tag teal plain">Primera instalación</span></div>
        <h2>Configura tu planta</h2>
        <p>Crea la cuenta del administrador. Después podrás dar de alta a supervisores y operadores.</p>
        <label class="field"><span>Nombre de la instalación</span><input name="instalacion" placeholder="EDAR …" required></label>
        <label class="field"><span>Tu nombre</span><input name="nombre" autocomplete="name" required></label>
        <label class="field"><span>Correo del administrador</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="field"><span>Contraseña (mín. 8 caracteres)</span><input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
        <div class="form-err" hidden></div>
        <button class="btn btn-primary" type="submit">Crear administrador</button>
      </form>`;
  }

  setBusy(b) {
    const btn = this.$('button[type=submit]');
    if (btn) { btn.disabled = b; btn.innerHTML = b ? '<span class="spinner" style="width:18px;height:18px;border-color:rgba(255,255,255,.4);border-top-color:#fff"></span>' : (this.$('form').dataset.form === 'login' ? 'Entrar' : 'Crear administrador'); }
  }

  error(msg) {
    this.setBusy(false);
    const e = this.$('.form-err');
    e.textContent = msg;
    e.hidden = !msg;
  }
}
