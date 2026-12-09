import { umbralesDe } from '../config/umbrales.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { Controller } from '../core/Controller.js';
import { ProcedimientoModel } from '../models/ProcedimientoModel.js';
import { ProcedimientosView, ProcedimientoView, nombreCategoria } from '../views/ProcedimientosView.js';
import { imprimirProcedimiento } from '../ui/informeProcedimiento.js';

/** Índice de procedimientos de laboratorio. */
export class ProcedimientosController extends Controller {
  async mount(container, params = {}) {
    this.model = this.use(new ProcedimientoModel(this.ctx.db));
    const q = params.query || {};
    this.filtros = { q: q.q || '', cat: q.cat || '' };
    this.view = new ProcedimientosView(container).bind({
      filtro: (k, v) => { this.filtros[k] = v; this.pintar(); },
    });
    this.view.render({ categorias: this.model.categorias(), filtros: this.filtros });
    this.pintar();
  }

  pintar() { this.view.renderLista(this.model.lista(this.filtros), this.model.categorias()); }
}

/** Ficha de un procedimiento: pasos, calculadora e impresión. */
export class ProcedimientoController extends Controller {
  async mount(container, { id }) {
    this.model = this.use(new ProcedimientoModel(this.ctx.db));
    this.p = this.model.get(id);
    this.view = new ProcedimientoView(container);
    if (!this.p) return this.view.renderNoEncontrado();
    this.calc = this.model.calculadora(this.p);
    this.categoria = nombreCategoria(this.model.categorias(), this.p.categoria);
    this.view.bind({
      calcular: (v) => this.calcular(v),
      imprimir: () => this.imprimir(),
      reiniciar: () => this.view.reiniciar(),
    });
    this.view.render({ p: this.p, categoria: this.categoria, calc: this.calc, vecinos: this.model.vecinos(id) });
    if (this.calc) this.calcular(this.view.valores());
    container.closest('.main, main')?.scrollTo?.(0, 0);
  }

  calcular(valores) {
    this.valores = valores;
    this.res = this.model.calcular(this.p, valores, umbralesDe(this.session.config, ConfigModel.plantas(this.session.config)[0]?.id));
    this.view.renderResultados(this.res);
  }

  imprimir() {
    imprimirProcedimiento({
      p: this.p, categoria: this.categoria, calc: this.calc, valores: this.valores, resultados: this.res,
      instalacion: this.session.config?.nombre, autor: this.session.nombre,
    });
  }
}
