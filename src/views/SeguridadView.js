import { View, raw } from '../core/View.js';
import { icon } from '../ui/icons.js';
import { escapeHtml as e } from '../utils/format.js';
import { GUIA, enlace, personalizar } from '../models/SeguridadModel.js';

/** Medidas de seguridad explicadas para personas no técnicas (también van en el informe). */
export const MEDIDAS = [
  { ico: 'key', t: 'Acceso con usuario y contraseña personal', d: 'Cada persona entra con su propio usuario. Las contraseñas las gestiona Google (Firebase Authentication): la aplicación nunca las ve ni las guarda, y se almacenan cifradas con algoritmos de un solo sentido.' },
  { ico: 'shield', t: 'Permisos comprobados en el servidor', d: 'Lo que puede ver o hacer cada usuario lo decide el servidor de Google con unas reglas de seguridad, no la página web. Aunque alguien manipulara la web en su navegador, el servidor rechazaría cualquier operación no permitida. Todo lo que no está expresamente permitido está prohibido.' },
  { ico: 'users', t: 'Roles con el mínimo privilegio', d: 'Tres roles (operador, supervisor y administrador). Cada uno solo accede a lo que necesita para su trabajo: por ejemplo, un operador registra datos pero no puede validarlos, borrarlos ni gestionar usuarios.' },
  { ico: 'check', t: 'Trazabilidad de cada dato', d: 'Cada registro guarda quién lo creó, modificó o validó y cuándo, con la hora del servidor (no la del ordenador). Nadie puede firmar en nombre de otra persona. Los usuarios se desactivan, no se borran, para conservar lo que firmaron.' },
  { ico: 'log', t: 'Registro de accesos inalterable', d: 'Cada entrada y salida queda registrada con usuario, fecha, navegador y sistema. El registro solo admite añadir: nadie, ni el administrador, puede modificarlo ni borrarlo.' },
  { ico: 'lock', t: 'Cifrado en tránsito y en reposo', d: 'La comunicación entre el navegador y el servidor va siempre cifrada (HTTPS/TLS). Google cifra además todos los datos almacenados en sus servidores (AES-256).' },
  { ico: 'globe', t: 'Datos alojados en Google Cloud', d: 'Los datos se guardan en la infraestructura de Google Cloud (Firebase), certificada en ISO 27001, ISO 27017, ISO 27018 y SOC 2, en la región elegida al crear el proyecto (recomendada: Unión Europea).' },
  { ico: 'doc', t: 'Claves fuera del código', d: 'Las claves del proyecto no están en el código fuente: se guardan como secretos en GitHub y se añaden solo al publicar. La configuración que lleva la web es pública por diseño (identifica el proyecto, pero no da acceso a nada sin usuario).' },
  { ico: 'clock', t: 'Cierre de sesión por inactividad', d: 'Si nadie usa la aplicación durante el tiempo configurado, la sesión se cierra sola. Evita que un ordenador compartido de la planta quede con una sesión abierta.' },
  { ico: 'target', t: 'Protección frente a inyección de código', d: 'La versión publicada incluye una política de seguridad de contenidos (CSP): el navegador solo ejecuta el código de la propia aplicación y solo se conecta a los servidores autorizados.' },
  { ico: 'refresh', t: 'Librerías revisadas', d: 'En cada publicación se analizan las librerías de terceros en busca de vulnerabilidades conocidas, y cada semana se revisa si hay actualizaciones de seguridad.' },
];

/** Relación con normativa (orientativa). */
export const NORMATIVA = [
  { n: 'RGPD (UE 2016/679) · art. 32', t: 'Seguridad del tratamiento', d: 'Cifrado, control de acceso por roles, trazabilidad, registro de accesos y verificación periódica de la eficacia de las medidas (esta comprobación).' },
  { n: 'RGPD · art. 5.1.f', t: 'Integridad y confidencialidad', d: 'Solo los usuarios autorizados acceden a los datos; los registros no pueden alterarse sin dejar constancia.' },
  { n: 'RGPD · art. 28', t: 'Encargado del tratamiento', d: 'Google actúa como encargado del tratamiento con su acuerdo de tratamiento de datos (Data Processing Addendum) y cláusulas contractuales tipo.' },
  { n: 'ENS (RD 311/2022) · op.acc', t: 'Control de acceso', d: 'Identificación única por usuario, autenticación, mínimo privilegio y segregación de funciones por rol.' },
  { n: 'ENS · op.exp.8', t: 'Registro de la actividad', d: 'Registro de accesos y firma de cada operación, no modificables.' },
  { n: 'ENS · mp.com', t: 'Protección de las comunicaciones', d: 'Cifrado TLS en todas las comunicaciones.' },
  { n: 'ISO/IEC 27001 · A.5.15, A.8.5', t: 'Control de acceso y autenticación segura', d: 'Gestión de usuarios y roles, cierre de sesión por inactividad, alta y baja controladas por el administrador.' },
];

/** Nombres legibles de los permisos. */
const MODULOS = {
  panel: 'Panel de control', analiticas: 'Control de calidad', tareas: 'Tareas', nc: 'No conformidades', biologia: 'Biología del fango',
  datos: 'Carga de datos', sms: 'SMS diario', calibraciones: 'Calibraciones', colectores: 'Mapa de colectores', procedimientos: 'Procedimientos',
  inventario: 'Inventario', reactor: 'Reactor biológico', modulos: 'Módulos técnicos', accesos: 'Registro de accesos', usuarios: 'Usuarios',
  ajustes: 'Ajustes', seguridad: 'Seguridad',
};
const ACCIONES = {
  ver: 'Ver', crear: 'Registrar', validar: 'Validar', borrar: 'Borrar', completar: 'Completar', abrir: 'Abrir', gestionar: 'Gestionar',
  importar: 'Importar Excel', historial: 'Ver historial', guardar: 'Guardar', registrar: 'Registrar', alta: 'Dar de alta', configurar: 'Configurar',
};
export const nombrePermiso = (k) => { const [m, a] = k.split('.'); return { modulo: MODULOS[m] || m, accion: ACCIONES[a] || a }; };

const ESTADO = { ok: ['ok', 'check', 'Correcto'], warn: ['warn', 'alert', 'Revisar'], bad: ['bad', 'x', 'Fallo'] };
const fecha = (t) => (t ? new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export class SeguridadView extends View {
  render({ roles, permisos, checklist, inactividadMin, demo }) {
    const filasPerm = Object.entries(permisos).map(([k, rs]) => ({ k, ...nombrePermiso(k), rs }));
    this.root.innerHTML = this.html`
      <div class="page-head">
        <div class="t"><h2>Seguridad del sistema</h2><p>Comprobación en vivo de las medidas de seguridad y protección de los datos</p></div>
        <div class="actions">
          <button class="btn btn-ghost" data-act="informe">${raw(icon('download', 16))} Informe PDF</button>
          <button class="btn btn-primary" data-act="comprobar">${raw(icon('shield', 16))} Ejecutar comprobación</button>
        </div>
      </div>
      ${raw(demo ? `<div class="alerta info"><div><b>Modo demostración.</b> No hay servidor real: las pruebas contra el servidor se muestran simuladas. Con Firebase real se ejecutan de verdad.</div></div>` : '')}
      <div data-resultado></div>

      <details class="card sg-guia">
        <summary>${raw(icon('doc', 16))} <b>Guía: cómo usar esta página y cómo leer los resultados</b>${raw(icon('chevron', 16))}</summary>
        <div class="card-b"><div class="sg-guia-g">${raw(GUIA.map((g) => `<div><b>${e(g.t)}</b><p>${e(g.d)}</p></div>`).join(''))}</div></div>
      </details>

      <section class="card">
        <div class="card-h"><div><h3>Medidas de seguridad</h3><p>Cómo se protegen los datos, explicado sin tecnicismos</p></div></div>
        <div class="card-b"><div class="sg-medidas">${raw(MEDIDAS.map((m) => `<div class="sg-medida"><div class="ico">${icon(m.ico, 18)}</div><div><b>${e(m.t)}</b><p>${e(m.d)}</p></div></div>`).join(''))}</div></div>
      </section>

      <div class="grid g-2">
        <section class="card">
          <div class="card-h"><div><h3>Sesión</h3><p>Cierre automático si nadie usa la app</p></div></div>
          <div class="card-b">
            <label class="field"><span>Cerrar la sesión tras</span>
              <select class="select" data-inact>${raw([[0, 'Nunca (no recomendado)'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas']].map(([v, t]) => `<option value="${v}" ${v === inactividadMin ? 'selected' : ''}>${t}</option>`).join(''))}</select>
            </label>
            <p class="muted sm" style="margin-top:8px">Un minuto antes avisa en pantalla. Usar la app en cualquier pestaña mantiene la sesión abierta. Se aplica a todos los usuarios.</p>
          </div>
        </section>
        <section class="card">
          <div class="card-h"><div><h3>Cómo se revisa la consola</h3><p>Lo que la app no puede ver por sí misma</p></div></div>
          <div class="card-b sm">
            <p>Hay 9 ajustes que se revisan en la consola de Firebase, Google Cloud y GitHub. Abajo tienes cada uno con su guía paso a paso y botones que abren directamente la página de tu proyecto.</p>
            <p class="muted" style="margin-top:8px">Necesitas entrar con la cuenta de Google que creó el proyecto de Firebase (o una con permiso de propietario). Revísalos una vez y, después, cada 6 meses o cuando cambie algo.</p>
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card-h"><div><h3>Comprobaciones en la consola de Firebase</h3><p data-ck-sub>Márcalas al revisarlas</p></div></div>
        <div class="card-b"><div class="sg-ck" data-ck></div></div>
      </section>

      <section class="card">
        <div class="card-h"><div><h3>Permisos por rol</h3><p>Generada a partir de los permisos reales del programa · el servidor aplica las mismas reglas</p></div></div>
        <div class="card-b flush"><div class="table-wrap"><table class="t sg-perm">
          <thead><tr><th>Módulo</th><th>Acción</th>${raw(Object.values(roles).map((r) => `<th class="c">${e(r.nombre)}</th>`).join(''))}</tr></thead>
          <tbody>${raw(filasPerm.map((p, i) => `<tr${i && filasPerm[i - 1].modulo === p.modulo ? ' class="cont"' : ''}><td>${i && filasPerm[i - 1].modulo === p.modulo ? '' : `<b>${e(p.modulo)}</b>`}</td><td>${e(p.accion)}</td>${Object.keys(roles).map((r) => `<td class="c">${p.rs.includes(r) ? `<span class="sg-si">${icon('check', 14)}</span>` : '<span class="sg-no">—</span>'}</td>`).join('')}</tr>`).join(''))}</tbody>
        </table></div></div>
      </section>

      <section class="card">
        <div class="card-h"><div><h3>Relación con la normativa</h3><p>Orientativo: cómo ayudan estas medidas a cumplir RGPD, ENS e ISO 27001</p></div></div>
        <div class="card-b flush"><div class="table-wrap"><table class="t">
          <tbody>${raw(NORMATIVA.map((n) => `<tr><td class="nowrap"><b>${e(n.n)}</b></td><td><b>${e(n.t)}</b><div class="muted sm">${e(n.d)}</div></td></tr>`).join(''))}</tbody>
        </table></div>
        <p class="muted sm sg-nota">Esta página demuestra que los controles funcionan, pero no sustituye a una auditoría o certificación externa. Su informe sirve como evidencia para ella.</p></div>
      </section>`;

    this.on('click', '[data-act]', (ev, b) => this.fire(b.dataset.act));
    this.on('change', '[data-inact]', (ev, el) => this.fire('inactividad', Number(el.value)));
    this.on('change', '[data-ck-item]', (ev, el) => this.fire('checklist', el.dataset.ckItem, el.checked));
    this.renderChecklist(checklist);
  }

  renderChecklist({ items, estado, actualizadoPor, actualizadoEn }) {
    const hechos = items.filter((i) => estado[i.k]?.ok).length;
    this.$('[data-ck-sub]').textContent = `${hechos} de ${items.length} revisadas${actualizadoPor ? ` · última revisión: ${actualizadoPor.nombre}, ${fecha(actualizadoEn)}` : ''}`;
    const abiertos = new Set(this.$$('[data-ck-guia][open]').map((d) => d.dataset.ckGuia));
    this.$('[data-ck]').innerHTML = items.map((i, n) => {
      const links = (i.links || []).map((l) => ({ ...l, url: enlace(l.url) })).filter((l) => l.url);
      return `
      <div class="sg-ck-i ${estado[i.k]?.ok ? 'on' : ''}">
        <label class="sg-ck-h"><input type="checkbox" data-ck-item="${e(i.k)}" ${estado[i.k]?.ok ? 'checked' : ''}>
          <div><b>${n + 1}. ${e(i.t)}</b><p>${e(i.por)}</p>${estado[i.k]?.ok ? `<small>Revisado por ${e(estado[i.k].por || '')} · ${fecha(estado[i.k].en)}</small>` : ''}</div></label>
        <details class="sg-ck-g" data-ck-guia="${e(i.k)}" ${abiertos.has(i.k) ? 'open' : ''}>
          <summary>${icon('chevron', 14)} Cómo se comprueba</summary>
          <ol>${i.pasos.map((p) => `<li>${e(personalizar(p))}</li>`).join('')}</ol>
          <div class="sg-ck-r ok"><b>Qué debes ver</b><p>${e(personalizar(i.ver))}</p></div>
          <div class="sg-ck-r warn"><b>Si no está bien</b><p>${e(i.mal)}</p></div>
          ${links.length ? `<div class="sg-ck-l">${links.map((l) => `<a class="btn btn-ghost btn-sm" href="${e(l.url)}" target="_blank" rel="noopener noreferrer">${icon('chevron', 13)} ${e(l.t)}</a>`).join('')}</div>` : ''}
        </details>
      </div>`;
    }).join('');
  }

  progreso(txt) {
    const b = this.$('[data-act="comprobar"]');
    b.disabled = !!txt;
    b.innerHTML = txt ? `<span class="spinner sm"></span> ${e(txt)}` : `${icon('shield', 16)} Ejecutar comprobación`;
  }

  renderResultado(r) {
    const el = this.$('[data-resultado]');
    if (!r) {
      el.innerHTML = `<section class="card sg-vacio"><div class="card-b"><div class="ico">${icon('shield', 28)}</div><div><b>Aún no se ha ejecutado ninguna comprobación</b><p class="muted">Pulsa «Ejecutar comprobación». Tarda unos segundos y no modifica ningún dato.</p></div></div></section>`;
      return;
    }
    const { resumen: s } = r;
    const nivel = s.bad ? 'bad' : s.warn ? 'warn' : 'ok';
    const titulo = s.bad ? 'Hay fallos de seguridad que corregir' : s.warn ? 'Seguro, con puntos a revisar' : 'Todas las comprobaciones son correctas';
    el.innerHTML = `
      <section class="sg-banner ${nivel}">
        <div class="ico">${icon(nivel === 'ok' ? 'check' : 'alert', 26)}</div>
        <div><b>${titulo}</b><p>Comprobación del ${fecha(r.en)}${r.por ? ` por ${e(r.por.nombre)}` : ''}${r.demo ? ' · modo demostración (pruebas de servidor simuladas)' : ''}</p></div>
        <div class="sg-cnt"><div class="ok"><b>${s.ok}</b><span>correctas</span></div><div class="warn"><b>${s.warn}</b><span>a revisar</span></div><div class="bad"><b>${s.bad}</b><span>fallos</span></div></div>
      </section>
      <div class="sg-grupos">${r.grupos.map((g) => {
        const malos = g.items.filter((i) => i.estado !== 'ok').length;
        return `<details class="card sg-grupo" ${malos ? 'open' : ''}>
          <summary><div><b>${e(g.t)}</b><p>${e(g.d)}</p></div>
            <span class="tag ${malos ? (g.items.some((i) => i.estado === 'bad') ? 'bad' : 'warn') : 'ok'} plain">${g.items.length - malos}/${g.items.length} correctas</span>${icon('chevron', 16)}</summary>
          <ul class="sg-items">${g.items.map((i) => { const [c, ic, t] = ESTADO[i.estado]; return `<li class="${c}"><span class="sg-st">${icon(ic, 14)}</span><div><b>${e(i.t)}</b><p>${e(i.det)}</p></div><span class="sg-lbl">${t}</span></li>`; }).join('')}</ul>
        </details>`;
      }).join('')}</div>`;
  }
}
