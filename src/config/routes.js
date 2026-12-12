import { PanelController } from '../controllers/PanelController.js';
import { SinopticoController } from '../controllers/SinopticoController.js';
import { AnaliticasController } from '../controllers/AnaliticasController.js';
import { TareasController } from '../controllers/TareasController.js';
import { NoConformidadesController } from '../controllers/NoConformidadesController.js';
import { ModulosController } from '../controllers/ModulosController.js';
import { MODULOS_TECNICOS } from './app.config.js';
import { UsuariosController } from '../controllers/UsuariosController.js';
import { AccesosController } from '../controllers/AccesosController.js';
import { AjustesController } from '../controllers/AjustesController.js';
import { CargaDatosController } from '../controllers/CargaDatosController.js';
import { SmsController } from '../controllers/SmsController.js';
import { ReactorController } from '../controllers/ReactorController.js';
import { CalibracionesController } from '../controllers/CalibracionesController.js';
import { InventarioController } from '../controllers/InventarioController.js';
import { ProcedimientosController, ProcedimientoController } from '../controllers/ProcedimientosController.js';
import { SeguridadController } from '../controllers/SeguridadController.js';
import { ColectoresController, ColectorController } from '../controllers/ColectoresController.js';
import { BioHistorialController, BioAnalisisController, BioGuiaController } from '../controllers/BiologiaController.js';

/**
 * Rutas de la aplicación. Añadir una sección nueva =
 *   1) crear Modelo + Vista + Controlador
 *   2) añadir una línea aquí (y su permiso en app.config.js)
 */
export const ROUTES = [
  { id: 'panel',      path: '/panel',            controller: PanelController,           permiso: 'panel.ver',          titulo: 'Panel de control',   icono: 'panel',   grupo: 'General' },
  { id: 'sinoptico',  path: '/sinoptico',        controller: SinopticoController,       permiso: 'panel.ver',          titulo: 'Sinóptico de planta', icono: 'flujo',  grupo: 'General' },
  { id: 'analiticas', path: '/analiticas',       controller: AnaliticasController,      permiso: 'analiticas.ver',     titulo: 'Control de calidad', icono: 'flask',   grupo: 'Calidad' },
  { id: 'reactor',    path: '/reactor',          controller: ReactorController,         permiso: 'reactor.ver',        titulo: 'Reactor biológico',  icono: 'gauge',   grupo: 'Calidad'    },
  { id: 'biologia',   path: '/biologia',         controller: BioHistorialController,    permiso: 'biologia.ver',       titulo: 'Biología del fango', icono: 'microscope', grupo: 'Calidad' },
  { id: 'bio-an',     path: '/biologia/analisis/:id', controller: BioAnalisisController, permiso: 'biologia.ver',       titulo: 'Análisis biológico', icono: 'microscope', grupo: 'Calidad', oculto: true },
  { id: 'bio-guia',   path: '/biologia/guia',    controller: BioGuiaController,         permiso: 'biologia.ver',       titulo: 'Guía de identificación', icono: 'microscope', grupo: 'Calidad', oculto: true },
  { id: 'bio-guia-s', path: '/biologia/guia/:seccion', controller: BioGuiaController,   permiso: 'biologia.ver',       titulo: 'Guía de identificación', icono: 'microscope', grupo: 'Calidad', oculto: true },
  { id: 'colectores', path: '/colectores',       controller: ColectoresController,      permiso: 'colectores.ver',     titulo: 'Mapa de colectores', icono: 'map',     grupo: 'Calidad' },
  { id: 'colector',   path: '/colectores/:id',   controller: ColectorController,        permiso: 'colectores.ver',     titulo: 'Ruta de colector',   icono: 'map',     grupo: 'Calidad', oculto: true },
  { id: 'nc',         path: '/no-conformidades', controller: NoConformidadesController, permiso: 'nc.ver',             titulo: 'No conformidades',   icono: 'alert',   grupo: 'Calidad' },
  { id: 'datos',      path: '/carga-datos',      controller: CargaDatosController,      permiso: 'datos.importar',     titulo: 'Carga de datos',     icono: 'upload',  grupo: 'Operación' },
  { id: 'sms',        path: '/sms',              controller: SmsController,             permiso: 'sms.ver',            titulo: 'SMS diario',         icono: 'message', grupo: 'Operación' },
  { id: 'tareas',     path: '/tareas',           controller: TareasController,          permiso: 'tareas.ver',         titulo: 'Tareas',             icono: 'tasks',   grupo: 'Operación' },
  { id: 'calibraciones', path: '/calibraciones',  controller: CalibracionesController,  permiso: 'calibraciones.ver',  titulo: 'Calibraciones',      icono: 'target',   grupo: 'Operación' },
  { id: 'inventario', path: '/inventario',       controller: InventarioController,      permiso: 'inventario.ver',     titulo: 'Inventario',         icono: 'box',     grupo: 'Operación' },
  { id: 'procedimientos', path: '/procedimientos', controller: ProcedimientosController, permiso: 'procedimientos.ver', titulo: 'Procedimientos', icono: 'clipboard', grupo: 'Operación' },
  { id: 'procedimiento',  path: '/procedimientos/:id', controller: ProcedimientoController, permiso: 'procedimientos.ver', titulo: 'Procedimiento',  icono: 'clipboard', grupo: 'Operación', oculto: true },
  { id: 'modulos',    path: '/modulos',          controller: ModulosController,         permiso: 'modulos.ver',        titulo: 'Módulos técnicos',   icono: 'modules', grupo: 'Operación' },
  { id: 'modulo',     path: '/modulos/:archivo', controller: ModulosController,         permiso: 'modulos.ver',        titulo: 'Módulo',             icono: 'modules', grupo: 'Operación', oculto: true },
  { id: 'usuarios',   path: '/usuarios',         controller: UsuariosController,        permiso: 'usuarios.gestionar', titulo: 'Usuarios',           icono: 'users',   grupo: 'Administración' },
  { id: 'accesos',    path: '/accesos',          controller: AccesosController,         permiso: 'accesos.ver',        titulo: 'Registro de accesos', icono: 'log',    grupo: 'Administración' },
  { id: 'seguridad',  path: '/seguridad',        controller: SeguridadController,       permiso: 'seguridad.ver',      titulo: 'Seguridad',          icono: 'shield',  grupo: 'Administración' },
  { id: 'ajustes',    path: '/ajustes',          controller: AjustesController,         permiso: 'ajustes.gestionar',  titulo: 'Ajustes',            icono: 'settings', grupo: 'Administración' },
];

/** Menú agrupado, filtrado por los permisos del usuario. */
export function menuPara(session) {
  const grupos = [];
  ROUTES.filter((r) => !r.oculto && session.can(r.permiso) && (r.id !== 'modulos' || MODULOS_TECNICOS.length)).forEach((r) => {
    let g = grupos.find((x) => x.titulo === r.grupo);
    if (!g) grupos.push((g = { titulo: r.grupo, items: [] }));
    g.items.push(r);
  });
  return grupos;
}
