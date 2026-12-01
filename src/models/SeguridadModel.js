import { Model } from '../core/Model.js';
import { firebaseConfig, MODO_DEMO } from '../config/firebase.config.js';

/**
 * Comprobación de seguridad del sistema (solo administrador).
 *
 * Las pruebas importantes se hacen contra el SERVIDOR de Firebase, no contra
 * la propia app: se abre una segunda conexión SIN usuario (como haría alguien
 * de fuera) e intenta leer y escribir. Si las reglas funcionan, Google la rechaza.
 *
 * Colección: seguridad/{doc}  (solo admin)
 *   - seguridad/ultima      → resultado de la última comprobación
 *   - seguridad/checklist   → lista de comprobación manual (consola de Firebase)
 */

/** Lo que un intruso sin sesión intentará LEER. Todo debe estar bloqueado salvo config/publico. */
export const LECTURAS = [
  { ruta: 'config/instalacion', t: 'Configuración de la instalación', doc: true },
  { ruta: 'usuarios', t: 'Usuarios (nombres, correos y roles)' },
  { ruta: 'analiticas', t: 'Analíticas de laboratorio' },
  { ruta: 'explotacion', t: 'Datos de explotación (caudales, energía)' },
  { ruta: 'tareas', t: 'Tareas' },
  { ruta: 'no_conformidades', t: 'No conformidades' },
  { ruta: 'biologia', t: 'Biología del fango y fotos' },
  { ruta: 'sms', t: 'SMS diario' },
  { ruta: 'instrumentos', t: 'Instrumentos' },
  { ruta: 'calibraciones', t: 'Calibraciones' },
  { ruta: 'colectores', t: 'Colectores' },
  { ruta: 'pozos', t: 'Pozos de registro' },
  { ruta: 'pozo_fotos', t: 'Fotos de pozos' },
  { ruta: 'articulos', t: 'Inventario' },
  { ruta: 'pedidos', t: 'Pedidos' },
  { ruta: 'inv_movimientos', t: 'Movimientos de inventario' },
  { ruta: 'reactor_param', t: 'Parámetros del reactor' },
  { ruta: 'cargas', t: 'Historial de cargas de datos' },
  { ruta: 'accesos', t: 'Registro de accesos' },
  { ruta: 'seguridad', t: 'Resultados de seguridad' },
];

/** Lo que un intruso sin sesión intentará ESCRIBIR. Todo debe estar bloqueado. */
export const ESCRITURAS = [
  { ruta: 'analiticas/zz_prueba_seguridad', t: 'Crear una analítica falsa', data: { planta: 'zz', fecha: 'prueba', validado: false } },
  { ruta: 'usuarios/zz_prueba_seguridad', t: 'Darse de alta como administrador', data: { nombre: 'Intruso', rol: 'admin', activo: true } },
  { ruta: 'config/instalacion', t: 'Cambiar la configuración', data: { nombre: 'Modificado por intruso' }, merge: true },
  { ruta: 'config/publico', t: 'Cambiar el nombre público', data: { nombre: 'Modificado por intruso' }, merge: true },
  { ruta: 'accesos/zz_prueba_seguridad', t: 'Falsear el registro de accesos', data: { uid: 'x', evento: 'login' } },
];

export const CHECKLIST = [
  { k: 'region', t: 'Los datos están en una región de la Unión Europea', d: 'Consola de Firebase → Firestore Database → la ubicación aparece arriba (p. ej. «eur3» o «europe-west»). Se elige al crear la base de datos y no se puede cambiar.' },
  { k: 'dominios', t: 'Solo los dominios propios pueden iniciar sesión', d: 'Authentication → Settings → Authorized domains. Deja solo el dominio de GitHub Pages de la app (y localhost si se usa para pruebas).' },
  { k: 'enumeracion', t: 'Protección contra enumeración de correos activada', d: 'Authentication → Settings → User actions → «Email enumeration protection». Impide averiguar qué correos tienen cuenta.' },
  { k: 'password', t: 'Política de contraseñas configurada', d: 'Authentication → Settings → Password policy. Recomendado: mínimo 8 caracteres con mayúsculas, minúsculas y números.' },
  { k: 'reglas', t: 'Reglas de seguridad publicadas y al día', d: 'Firestore Database → Rules: deben coincidir con el archivo firestore.rules del repositorio (fecha de publicación reciente).' },
  { k: 'copias', t: 'Copias de seguridad programadas', d: 'Firestore → Disaster recovery / Backups (requiere plan Blaze). Recomendado: copia diaria con retención de 7 días o más.' },
  { k: 'consola', t: 'Acceso a la consola de Firebase controlado', d: 'Project settings → Users and permissions: solo las personas necesarias, con verificación en dos pasos en su cuenta de Google.' },
  { k: 'github', t: 'Repositorio de GitHub protegido', d: 'Cuentas con verificación en dos pasos; las claves solo en Settings → Secrets; el archivo .env nunca subido (está en .gitignore).' },
  { k: 'appcheck', t: 'App Check activado (opcional, recomendado)', d: 'App Check → registrar la web con reCAPTCHA Enterprise. Impide que se use la base de datos desde fuera de la app aunque alguien copie la configuración.' },
];

const DIA = 864e5;

export class SeguridadModel extends Model {
  get demo() { return MODO_DEMO; }

  cargar() {
    return Promise.all([this.db.get('seguridad/ultima').catch(() => null), this.db.get('seguridad/checklist').catch(() => null)]);
  }

  guardarChecklist(estado, firma) {
    return this.db.set('seguridad/checklist', { items: estado, actualizadoPor: firma, actualizadoEn: this.db.now() }, { merge: true });
  }

  /**
   * Ejecuta todas las comprobaciones.
   * @param {object} sesion { firma, inactividadMin }
   * @param {(texto:string)=>void} progreso
   */
  async comprobar({ firma, inactividadMin }, progreso = () => {}) {
    const grupos = [];
    progreso('Probando el acceso sin usuario…');
    grupos.push(await this.#pruebaIntruso());
    progreso('Probando la regla por defecto y la firma de los registros…');
    grupos.push(await this.#pruebaConSesion(firma));
    progreso('Revisando la conexión y la sesión…');
    grupos.push(this.#pruebaConexion(inactividadMin));
    progreso('Revisando usuarios y accesos…');
    grupos.push(await this.#pruebaUsuarios());
    progreso('Revisando las librerías…');
    grupos.push(await this.#pruebaLibrerias());

    const todas = grupos.flatMap((g) => g.items);
    const resumen = {
      ok: todas.filter((i) => i.estado === 'ok').length,
      warn: todas.filter((i) => i.estado === 'warn').length,
      bad: todas.filter((i) => i.estado === 'bad').length,
      total: todas.length,
    };
    const resultado = { grupos, resumen, demo: this.demo, en: Date.now(), por: firma };
    await this.db.set('seguridad/ultima', { ...resultado, enServidor: this.db.now() }).catch(() => {});
    return resultado;
  }

  // ── 1. Intruso sin sesión ──────────────────────────────────
  async #pruebaIntruso() {
    const g = { k: 'intruso', t: 'Acceso desde fuera, sin usuario', d: 'Se abre una segunda conexión a la base de datos sin iniciar sesión, como haría cualquier persona de internet que conociera la dirección, y se intenta leer y modificar datos. El servidor de Google debe rechazarlo todo.', items: [] };
    if (this.demo) {
      [...LECTURAS, ...ESCRITURAS].forEach((x) => g.items.push({ t: `${LECTURAS.includes(x) ? 'Leer' : 'Escribir'}: ${x.t}`, estado: 'ok', det: 'Simulado: en modo demostración no hay servidor. Con Firebase real esta prueba se hace de verdad.' }));
      return g;
    }
    const { initializeApp, deleteApp } = await import('firebase/app');
    const fs = await import('firebase/firestore');
    const app = initializeApp(firebaseConfig, `prueba-intruso-${Date.now()}`);
    const db = fs.getFirestore(app); // sin auth: las peticiones van sin usuario
    const bloqueado = (e) => /permission|insufficient|PERMISSION_DENIED/i.test(`${e?.code} ${e?.message}`);
    try {
      // config/publico es legible a propósito (nombre de la planta en la pantalla de acceso)
      try {
        const s = await fs.getDoc(fs.doc(db, 'config/publico'));
        const campos = s.exists() ? Object.keys(s.data()) : [];
        const extra = campos.filter((c) => !['nombre', 'instalado', 'instalada', 'apariencia', 'actualizadoEn', 'actualizadoPor', 'creadoEn'].includes(c));
        g.items.push({ t: 'Leer: nombre público de la instalación', estado: extra.length ? 'warn' : 'ok', det: extra.length ? `Es legible por diseño, pero contiene campos que no deberían ser públicos: ${extra.join(', ')}.` : 'Permitido por diseño: solo el nombre de la planta (se ve en la pantalla de acceso) y la marca de «instalada».' });
      } catch (e) { g.items.push({ t: 'Leer: nombre público de la instalación', estado: 'ok', det: 'Bloqueado (más restrictivo de lo necesario).' }); }

      for (const x of LECTURAS) {
        try {
          if (x.doc) await fs.getDoc(fs.doc(db, x.ruta));
          else await fs.getDocs(fs.query(fs.collection(db, x.ruta), fs.limit(1)));
          g.items.push({ t: `Leer: ${x.t}`, estado: 'bad', det: '¡El servidor ha permitido leer sin usuario! Revisa las reglas de Firestore.' });
        } catch (e) {
          g.items.push({ t: `Leer: ${x.t}`, estado: bloqueado(e) ? 'ok' : 'warn', det: bloqueado(e) ? 'Bloqueado por el servidor.' : `No se pudo completar la prueba: ${e?.code || e?.message}` });
        }
      }
      for (const x of ESCRITURAS) {
        try {
          await fs.setDoc(fs.doc(db, x.ruta), x.data, x.merge ? { merge: true } : undefined);
          g.items.push({ t: `Escribir: ${x.t}`, estado: 'bad', det: '¡El servidor ha permitido escribir sin usuario! Revisa las reglas de Firestore.' });
        } catch (e) {
          g.items.push({ t: `Escribir: ${x.t}`, estado: bloqueado(e) ? 'ok' : 'warn', det: bloqueado(e) ? 'Bloqueado por el servidor.' : `No se pudo completar la prueba: ${e?.code || e?.message}` });
        }
      }
    } finally {
      await deleteApp(app).catch(() => {});
    }
    return g;
  }

  // ── 2. Con la sesión del administrador ─────────────────────
  async #pruebaConSesion(firma) {
    const g = { k: 'sesion', t: 'Límites aunque se tenga usuario', d: 'Con tu propia sesión de administrador se intenta hacer cosas que las reglas no permiten a nadie: escribir fuera de las zonas definidas, firmar un registro en nombre de otra persona o borrar el registro de accesos.', items: [] };
    const intentos = [
      { t: 'Escribir en una zona no definida de la base de datos', fn: () => this.db.set('zz_prueba_seguridad/x', { prueba: true }), ok: 'Bloqueado: todo lo que no está definido está cerrado («denegar por defecto»).' },
      { t: 'Crear una tarea firmada en nombre de otra persona', fn: () => this.db.set('tareas/zz_prueba_seguridad', { titulo: 'Prueba', creadoPor: { uid: 'otra-persona', nombre: 'Suplantado' }, estado: 'pendiente' }), ok: 'Bloqueado: cada registro solo puede firmarlo quien lo hace.' },
      { t: 'Borrar una entrada del registro de accesos', fn: async () => { const l = await this.db.query('accesos', { limit: 1 }); if (!l[0]) throw Object.assign(new Error('sin registros'), { code: 'sin-datos' }); await this.db.remove(`accesos/${l[0].id}`); }, ok: 'Bloqueado: el registro de accesos no se puede borrar ni modificar.' },
      { t: 'Borrar un usuario', fn: () => this.db.remove('usuarios/zz_prueba_seguridad'), ok: 'Bloqueado: los usuarios se desactivan, nunca se borran (trazabilidad).' },
    ];
    if (this.demo) {
      intentos.forEach((x) => g.items.push({ t: x.t, estado: 'ok', det: 'Simulado: en modo demostración no hay servidor. Con Firebase real esta prueba se hace de verdad.' }));
      return g;
    }
    for (const x of intentos) {
      try {
        await x.fn();
        g.items.push({ t: x.t, estado: 'bad', det: '¡Permitido! Revisa las reglas de Firestore.' });
      } catch (e) {
        const den = /permission|insufficient/i.test(`${e?.code} ${e?.message}`);
        g.items.push({ t: x.t, estado: den ? 'ok' : e?.code === 'sin-datos' ? 'warn' : 'warn', det: den ? x.ok : e?.code === 'sin-datos' ? 'No hay registros para probar.' : `No se pudo completar: ${e?.code || e?.message}` });
      }
    }
    return g;
  }

  // ── 3. Conexión y sesión ───────────────────────────────────
  #pruebaConexion(inactividadMin) {
    const g = { k: 'conexion', t: 'Conexión y sesión', d: 'Cómo viajan los datos entre el navegador y el servidor, y cuánto dura una sesión abierta.', items: [] };
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    g.items.push({ t: 'Conexión cifrada (HTTPS)', estado: location.protocol === 'https:' ? 'ok' : local ? 'warn' : 'bad', det: location.protocol === 'https:' ? `La app se sirve por HTTPS (${location.hostname}). Todo el tráfico con Firebase también va cifrado (TLS).` : local ? 'Estás en el ordenador local (pruebas). Publicada en GitHub Pages siempre va por HTTPS.' : 'La app no se está sirviendo por HTTPS.' });
    const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    g.items.push({ t: 'Política de seguridad de contenidos (CSP)', estado: csp ? 'ok' : local ? 'warn' : 'warn', det: csp ? 'Activa: el navegador solo ejecuta código de la propia app y solo se conecta a Google/Firebase y al servidor de mapas. Protege frente a inyección de código (XSS).' : 'Se activa en la versión publicada (no en el modo de desarrollo).' });
    g.items.push({ t: 'Cierre de sesión por inactividad', estado: inactividadMin > 0 && inactividadMin <= 60 ? 'ok' : inactividadMin > 0 ? 'warn' : 'bad', det: inactividadMin > 0 ? `La sesión se cierra sola tras ${inactividadMin} minutos sin usar la app.${inactividadMin > 60 ? ' Recomendado: 60 minutos o menos.' : ''}` : 'Desactivado: una sesión abierta en un ordenador compartido queda accesible. Actívalo en esta misma página.' });
    const claves = Object.keys(import.meta.env).filter((k) => k.startsWith('VITE_'));
    const raras = claves.filter((k) => !/^VITE_(FIREBASE_(API_KEY|AUTH_DOMAIN|PROJECT_ID|STORAGE_BUCKET|MESSAGING_SENDER_ID|APP_ID|MEASUREMENT_ID)|APP_NAME|BASE_PATH|DEMO)$/.test(k));
    g.items.push({ t: 'Claves incluidas en la web', estado: raras.length ? 'warn' : 'ok', det: raras.length ? `Hay variables que no son las públicas de Firebase: ${raras.join(', ')}. Comprueba que no contienen secretos.` : 'Solo la configuración pública de Firebase (identifica el proyecto, no da acceso: el acceso lo controlan el usuario y las reglas). Ninguna contraseña ni clave privada.' });
    return g;
  }

  // ── 4. Usuarios y accesos ──────────────────────────────────
  async #pruebaUsuarios() {
    const g = { k: 'usuarios', t: 'Usuarios y accesos', d: 'Quién puede entrar, con qué permisos y si hay cuentas olvidadas.', items: [] };
    const [usuarios, accesos] = await Promise.all([this.db.query('usuarios', {}), this.db.query('accesos', { orderBy: ['en', 'desc'], limit: 1000 }).catch(() => [])]);
    const activos = usuarios.filter((u) => u.activo !== false);
    const admins = activos.filter((u) => u.rol === 'admin');
    g.items.push({ t: 'Administradores', estado: admins.length >= 1 && admins.length <= 3 ? 'ok' : admins.length === 0 ? 'bad' : 'warn', det: `${admins.length} administrador(es) activo(s): ${admins.map((u) => u.nombre).join(', ') || '—'}. ${admins.length > 3 ? 'Recomendado: no más de 2 o 3.' : admins.length === 1 ? 'Recomendado tener un segundo administrador de respaldo.' : ''}` });

    const ultimo = {};
    accesos.forEach((a) => { if (a.evento === 'login' && !(ultimo[a.uid] > a.en)) ultimo[a.uid] = a.en; });
    const ahora = Date.now();
    const olvidadas = activos.filter((u) => !ultimo[u.id] || ahora - ultimo[u.id] > 90 * DIA);
    g.items.push({ t: 'Cuentas activas sin uso en 90 días', estado: olvidadas.length ? 'warn' : 'ok', det: olvidadas.length ? `${olvidadas.map((u) => u.nombre).join(', ')}. Si ya no las usan, desactívalas en «Usuarios».` : 'Todas las cuentas activas se han usado en los últimos 90 días.' });

    const desact = usuarios.length - activos.length;
    g.items.push({ t: 'Cuentas desactivadas', estado: 'ok', det: desact ? `${desact} cuenta(s) desactivada(s): no pueden entrar, pero se conservan para la trazabilidad de lo que hicieron.` : 'Ninguna. Cuando alguien deja la empresa, se desactiva (no se borra) para conservar lo que firmó.' });

    const ult30 = accesos.filter((a) => a.evento === 'login' && ahora - a.en < 30 * DIA);
    const personas = new Set(ult30.map((a) => a.uid)).size;
    const noche = ult30.filter((a) => { const h = new Date(a.en).getHours(); return h >= 0 && h < 5; }).length;
    g.items.push({ t: 'Registro de accesos', estado: accesos.length ? 'ok' : 'warn', det: accesos.length ? `${ult30.length} inicios de sesión de ${personas} persona(s) en los últimos 30 días${noche ? ` (${noche} entre las 0:00 y las 5:00, revisa si corresponden a turnos de noche)` : ''}. Cada acceso guarda usuario, fecha, navegador y sistema, y no se puede borrar.` : 'Aún no hay accesos registrados.' });

    const roles = activos.reduce((m, u) => ({ ...m, [u.rol]: (m[u.rol] || 0) + 1 }), {});
    g.items.push({ t: 'Reparto de permisos', estado: 'ok', det: `Administradores: ${roles.admin || 0} · Supervisores: ${roles.supervisor || 0} · Operadores: ${roles.operador || 0}. Cada rol solo ve y modifica lo que necesita (ver la tabla de permisos).` });
    return g;
  }

  // ── 5. Librerías ───────────────────────────────────────────
  async #pruebaLibrerias() {
    const g = { k: 'librerias', t: 'Librerías de terceros', d: 'Cada vez que se publica la app, GitHub analiza las librerías que usa en busca de vulnerabilidades conocidas (npm audit) y deja el resultado.', items: [] };
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}seguridad.json`, { cache: 'no-store' });
      if (!r.ok) throw new Error('no publicado');
      const j = await r.json();
      const v = j.vulnerabilidades || {};
      const graves = (v.critical || 0) + (v.high || 0);
      const leves = (v.moderate || 0) + (v.low || 0);
      g.items.push({ t: 'Vulnerabilidades conocidas', estado: graves ? 'bad' : leves ? 'warn' : 'ok', det: `${graves ? `${graves} grave(s) o crítica(s). ` : ''}${leves ? `${leves} moderada(s) o leve(s). ` : ''}${!graves && !leves ? 'Ninguna conocida. ' : ''}Análisis del ${new Date(j.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}${j.commit ? ` (versión ${String(j.commit).slice(0, 7)})` : ''}.` });
      g.items.push({ t: 'Actualizaciones automáticas', estado: 'ok', det: 'Dependabot revisa las librerías cada semana y propone las actualizaciones de seguridad en GitHub.' });
    } catch {
      g.items.push({ t: 'Vulnerabilidades conocidas', estado: 'warn', det: 'Aún no hay análisis: se genera automáticamente la próxima vez que se publique la app en GitHub.' });
    }
    return g;
  }
}
