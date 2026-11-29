import { Controller } from '../core/Controller.js';
import { SmsView } from '../views/SmsView.js';
import { SmsModel } from '../models/SmsModel.js';
import { ConfigModel } from '../models/ConfigModel.js';
import { textoSms } from '../models/sms/formato.js';
import { isoDate } from '../utils/format.js';

const toNum = (v) => { if (v == null || String(v).trim() === '') return null; const n = Number(String(v).trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const desplazar = (iso, d) => { const f = new Date(iso + 'T12:00:00'); f.setDate(f.getDate() + d); return isoDate(f); };

/** SMS diario de explotación. */
export class SmsController extends Controller {
  async mount(container) {
    this.model = this.use(new SmsModel(this.ctx.db));
    this.lineas = ConfigModel.plantas(this.session.config);
    this.fecha = await this.model.ultimaFechaConDatos(this.lineas, isoDate());

    this.view = new SmsView(container).bind({
      fecha: (f) => this.cargar(f),
      anterior: () => this.cargar(desplazar(this.fecha, -1)),
      siguiente: () => this.cargar(desplazar(this.fecha, 1)),
      valor: (l, k, v) => { (this.valores[l] ||= {})[k] = toNum(v); this.view.setTexto(l, this.texto(l)); },
      // Botón de una línea: copiar(linea) · botón del historial: copiar(fecha, linea)
      copiar: (a, b) => (b ? this.copiarDeHistorial(a, b) : this.copiar(this.texto(a))),
      whatsapp: (l) => window.open(`https://wa.me/?text=${encodeURIComponent(this.texto(l))}`, '_blank', 'noopener'),
      restaurar: (l) => { this.valores[l] = { ...(this.guardados[l] || {}) }; this.pintarLineas(); },
      copiarTodo: () => this.copiar(this.lineas.map((l) => this.texto(l.id)).join('\n\n')),
      guardar: () => this.guardar(),
      abrir: (f) => { this.cargar(f); window.scrollTo({ top: 0, behavior: 'smooth' }); },
      borrar: (f) => this.borrar(f),
    });
    this.view.render({ fecha: this.fecha, puedeGuardar: this.can('sms.guardar') });
    this.model.on('change', (items) => this.view.renderHistorial(items, this.lineas, this.can('sms.borrar')));
    this.model.watchHistorial();
    await this.cargar(this.fecha);
  }

  linea(id) { return this.lineas.find((l) => l.id === id); }
  texto(id) { return textoSms(this.linea(id), this.fecha, this.valores[id] || {}); }

  async cargar(fecha) {
    this.fecha = fecha;
    this.view.setFecha(fecha);
    const [datos, parte] = await Promise.all([this.model.datosDia(fecha, this.lineas), this.model.getParte(fecha)]);
    this.datos = datos;
    this.parte = parte;
    this.guardados = Object.fromEntries(this.lineas.map((l) => [l.id, datos[l.id]?.valores || {}]));
    // Si el parte ya se guardó, se muestra tal como se envió
    this.valores = Object.fromEntries(this.lineas.map((l) => [l.id, { ...(parte?.lineas?.[l.id]?.valores || this.guardados[l.id]) }]));
    this.view.renderEstado({ fecha, datos, lineas: this.lineas, parte });
    this.pintarLineas();
  }

  pintarLineas() {
    const textos = Object.fromEntries(this.lineas.map((l) => [l.id, this.texto(l.id)]));
    this.view.renderLineas(this.lineas, this.valores, this.guardados, textos);
  }

  async copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const ta = Object.assign(document.createElement('textarea'), { value: texto });
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    this.ctx.toast.ok('Copiado al portapapeles.');
  }

  copiarDeHistorial(fecha, linea) {
    const p = this.model.items.find((x) => x.fecha === fecha);
    const t = p?.lineas?.[linea]?.texto;
    if (t) this.copiar(t);
  }

  async guardar() {
    const ok = await this.run(async () => { await this.model.guardar(this.fecha, this.lineas, this.valores, this.session.firma()); return true; }, 'Parte guardado.');
    if (ok) await this.cargar(this.fecha);
  }

  async borrar(fecha) {
    if (await this.ctx.modal.confirm(`¿Eliminar el parte del ${fecha.split('-').reverse().join('/')}? Los datos de analíticas y explotación no se borran.`, { peligro: true, ok: 'Eliminar' })) {
      await this.run(() => this.model.borrar(fecha), 'Parte eliminado.');
      if (fecha === this.fecha) await this.cargar(fecha);
    }
  }
}
