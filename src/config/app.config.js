/**
 * Configuración funcional de la aplicación.
 * Todo lo que cambia entre clientes (marca, plantas, límites) tiene aquí
 * su valor por defecto y el administrador lo puede sobrescribir en Ajustes
 * (se guarda en Firestore: config/instalacion).
 */

export const APP_NAME = import.meta.env.VITE_APP_NAME || 'SGI EDAR';
export const APP_VERSION = '2.0.0';

/* ── Roles ──────────────────────────────────────────────── */
export const ROLES = {
  admin:      { id: 'admin',      nombre: 'Administrador', nivel: 3, color: 'violet' },
  supervisor: { id: 'supervisor', nombre: 'Supervisor',    nivel: 2, color: 'blue' },
  operador:   { id: 'operador',   nombre: 'Operador',      nivel: 1, color: 'teal' },
};

/**
 * Matriz de permisos. Cada acción indica los roles que la pueden realizar.
 * Las mismas reglas se repiten en firestore.rules (la seguridad real está allí;
 * esto solo decide qué ve cada uno en pantalla).
 */
export const PERMISOS = {
  'panel.ver':            ['admin', 'supervisor', 'operador'],
  'analiticas.ver':       ['admin', 'supervisor', 'operador'],
  'analiticas.crear':     ['admin', 'supervisor', 'operador'],
  'analiticas.validar':   ['admin', 'supervisor'],
  'analiticas.borrar':    ['admin'],
  'tareas.ver':           ['admin', 'supervisor', 'operador'],
  'tareas.crear':         ['admin', 'supervisor'],
  'tareas.completar':     ['admin', 'supervisor', 'operador'],
  'tareas.borrar':        ['admin', 'supervisor'],
  'nc.ver':               ['admin', 'supervisor', 'operador'],
  'nc.abrir':             ['admin', 'supervisor', 'operador'],
  'nc.gestionar':         ['admin', 'supervisor'],
  'biologia.ver':         ['admin', 'supervisor', 'operador'],
  'biologia.crear':       ['admin', 'supervisor', 'operador'],
  'biologia.gestionar':   ['admin', 'supervisor'],
  'datos.importar':       ['admin', 'supervisor', 'operador'],
  'datos.historial':      ['admin', 'supervisor'],
  'sms.ver':              ['admin', 'supervisor', 'operador'],
  'sms.guardar':          ['admin', 'supervisor', 'operador'],
  'sms.borrar':           ['admin', 'supervisor'],
  'modulos.ver':          ['admin', 'supervisor', 'operador'],
  'accesos.ver':          ['admin', 'supervisor'],
  'usuarios.gestionar':   ['admin'],
  'ajustes.gestionar':    ['admin'],
};

/* ── Parámetros analíticos ──────────────────────────────── */
// Límites por defecto: RD 509/1996 (anexo I, cuadro 1 y 2). Editables en Ajustes.
export const PARAMETROS = [
  { id: 'dbo5', nombre: 'DBO₅', unidad: 'mg/L O₂', limite: 25,  reduccionMin: 70, decimales: 0 },
  { id: 'dqo',  nombre: 'DQO',  unidad: 'mg/L O₂', limite: 125, reduccionMin: 75, decimales: 0 },
  { id: 'sst',  nombre: 'SST',  unidad: 'mg/L',    limite: 35,  reduccionMin: 90, decimales: 0 },
  { id: 'nt',   nombre: 'N total', unidad: 'mg/L N', limite: 15, reduccionMin: 70, decimales: 1 },
  { id: 'pt',   nombre: 'P total', unidad: 'mg/L P', limite: 2,  reduccionMin: 80, decimales: 2 },
];

// Parámetros complementarios (sin límite legal de vertido)
export const PARAMETROS_EXTRA = [
  { id: 'ph',     nombre: 'pH',            unidad: 'ud. pH', decimales: 1 },
  { id: 'cond',   nombre: 'Conductividad', unidad: 'µS/cm',  decimales: 0 },
  { id: 'turb',   nombre: 'Turbidez',      unidad: 'NTU',    decimales: 1 },
];

export const PLANTAS_DEFECTO = [
  { id: 'principal', nombre: 'Línea principal', parametros: ['dbo5', 'dqo', 'sst', 'nt', 'pt'] },
];

/* ── Umbrales visuales ──────────────────────────────────── */
export const UMBRAL_VIGILAR = 0.85; // ≥ 85 % del límite → aviso

/* ── Catálogo de módulos técnicos (páginas HTML independientes) ──
   Copia los archivos HTML del SGI anterior en  public/modulos/
   y aparecerán aquí. 'roles' limita quién los ve. */
export const MODULOS_TECNICOS = [
  { grupo: 'Proceso',          archivo: 'simulador-proceso-edari.html',  titulo: 'Simulador de proceso',          icono: 'flask',     desc: 'Edad del fango, F/M, purgas y escenarios what-if.', roles: ['admin', 'supervisor'] },
  { grupo: 'Operación',        archivo: 'ruta-colector-edaru.html',      titulo: 'Ruta de colectores',            icono: 'route',     desc: 'Pozos, incidencias y fotos por ruta.' },
  { grupo: 'Operación',        archivo: 'mapa-colectores.html',          titulo: 'Mapa de colectores',            icono: 'map',       desc: 'Todas las rutas sobre el mapa.' },
  { grupo: 'Laboratorio',      archivo: 'calibraciones.html',            titulo: 'Calibraciones',                 icono: 'gauge',     desc: 'Verificación y calibración de sensores.' },
  { grupo: 'Laboratorio',      archivo: 'inventarios.html',              titulo: 'Inventario',                    icono: 'box',       desc: 'Reactivos, consumibles y repuestos.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-dbo5.html',       titulo: 'DBO₅',                          icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-solidos.html',    titulo: 'Sólidos en suspensión',         icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-v30.html',        titulo: 'V30',                           icono: 'doc',       desc: 'Sólidos sedimentables a 30 min.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-turbidez.html',   titulo: 'Turbidez',                      icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-cloro-libre.html', titulo: 'Cloro libre',                  icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-sequedad.html',   titulo: 'Sequedad del fango',            icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
  { grupo: 'Procedimientos',   archivo: 'procedimiento-microbiologia.html', titulo: 'Microbiología',              icono: 'doc',       desc: 'Procedimiento de laboratorio.' },
];
