import { Controller } from '../core/Controller.js';
import { CargaDatosView } from '../views/CargaDatosView.js';
import { CargaDatosModel } from '../models/CargaDatosModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { generarPlantilla, leerLibro } from '../services/excel.js';

/** Carga del Excel de datos diarios y reparto a toda la aplicación. */
export class CargaDatosController extends Controller {
  async mount(container) {
    this.model = this.use(new CargaDatosModel(this.ctx.db));
    this.lineas = ConfigModel.plantas(this.session.config);
    this.view = new CargaDatosView(container).bind({
      plantilla: (anio) => this.descargarPlantilla(+anio),
      archivo: (f) => this.leer(f),
      asignar: (i, linea) => { this.asignacion[i] = linea; this.recalcular(); },
      cargar: () => this.cargar(),
      cancelar: () => this.reiniciar(),
      otra: () => this.reiniciar(),
      limpiar: () => this.limpiarVacios(),
    });
    const verHistorial = this.can('datos.historial');
    this.view.render({ verHistorial, lineas: this.lineas, anio: new Date().getFullYear(), puedeLimpiar: this.session.rol === 'admin' });
    if (verHistorial) {
      this.model.on('change', (items) => this.view.renderHistorial(items));
      this.model.watchCargas();
    }
  }

  /** Borra los días guardados con todo a 0 o con fecha futura (filas de plantilla sin rellenar). */
  async limpiarVacios() {
    const hoy = new Date().toLocaleDateString('sv-SE');
    const lista = await this.run(() => this.model.diasVacios(hoy));
    if (!lista) return;
    if (!lista.length) return this.ctx.toast.ok('No hay días vacíos ni con fecha futura.');
    const nombre = (id) => this.lineas.find((l) => l.id === id)?.nombre || id;
    const futuros = lista.filter((d) => d.motivo === 'fecha futura').length;
    const rango = `${lista[0].fecha.split('-').reverse().join('/')} – ${lista.at(-1).fecha.split('-').reverse().join('/')}`;
    const lineas = [...new Set(lista.map((d) => nombre(d.planta)))].join(', ');
    const ok = await this.ctx.modal.confirm(
      `Se van a borrar ${lista.length} registro(s) sin datos reales (todo a 0 o vacío)${futuros ? `, de ellos ${futuros} con fecha posterior a hoy` : ''}.\n\nFechas: ${rango}\nLíneas: ${lineas}\n\nLos días con algún dato no se tocan.`,
      { peligro: true, ok: `Borrar ${lista.length}`, titulo: 'Limpiar días vacíos' });
    if (!ok) return;
    await this.run(() => this.model.borrarDias(lista), `${lista.length} registro(s) borrados.`);
  }

  reiniciar() {
    this.lectura = null;
    this.plan = null;
    this.view.limpiar();
    this.view.setArchivo('Arrastra aquí el archivo o pulsa para elegirlo', false);
    this.view.$('[data-drop]').classList.remove('loaded');
  }

  async descargarPlantilla(anio) {
    await this.run(async () => {
      const buf = await generarPlantilla(this.lineas, { instalacion: this.session.config?.nombre, anio });
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `plantilla-datos-diarios-${anio}.xlsx` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'Plantilla descargada.');
  }

  async leer(file) {
    if (!/\.xls[xm]$/i.test(file.name)) return this.ctx.toast.warn('Elige un archivo de Excel (.xlsx).');
    this.archivo = file.name;
    this.view.limpiar();
    this.view.setArchivo(file.name, true);
    const lectura = await this.run(async () => leerLibro(await file.arrayBuffer()));
    this.view.setArchivo(file.name, false);
    if (!lectura) return;
    this.lectura = lectura;
    this.asignacion = CargaDatosModel.asignar(lectura.hojas, this.lineas);
    await this.recalcular();
  }

  async recalcular() {
    this.plan = null;
    const base = { lectura: this.lectura, asignacion: this.asignacion, lineas: this.lineas };
    this.view.renderRevision({ ...base, calculando: true });
    const plan = await this.run(() => this.model.planificar(this.lectura.hojas, this.asignacion, this.lineas, this.session));
    if (!plan) return;
    this.plan = plan;
    this.view.renderRevision({ ...base, plan });
  }

  async cargar() {
    if (!this.plan) return;
    this.view.bloquear(true);
    this.view.setProgreso('Guardando…');
    const n = await this.run(() => this.model.aplicar(this.plan, { archivo: this.archivo, formato: this.lectura.formato }, this.session.firma(),
      (hecho, total) => this.view.setProgreso(`Guardando… ${hecho} de ${total}`)));
    if (n === undefined) { this.view.bloquear(false); this.view.setProgreso(''); return; }
    this.ctx.toast.ok('Datos cargados.');
    this.view.renderResultado({ n, plan: this.plan });
  }
}
