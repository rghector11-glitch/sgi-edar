import { Chart } from './charts.js';
import { num } from '../utils/format.js';

/**
 * Gráfica para informes impresos: se dibuja fuera de pantalla con colores fijos claros
 * (se imprime bien aunque la app esté en modo oscuro) y se devuelve como imagen PNG.
 *  - serie: { data, estimado } (de rellenarHuecos): los tramos estimados van en discontinua
 *  - limite: { value, label } línea roja · banda: { min, max, label } rango de referencia en verde
 *  - malo(v): pinta en rojo los puntos que no cumplen
 */
const C = { tinta: '#46566b', rejilla: '#e4e9f0', rojo: '#d6363d', verde: '#23955a', ambar: '#c77700' };

export function graficaImagen({ labels, serie, color, unidad, dec = 0, limite, banda, malo = () => false, nivel, lineas = [], yMin, yMax, ancho = 760, alto = 430 }) {
  const { data, estimado } = serie;
  // nivel(v) → 'warn' | 'bad' | null: colorea cada punto (ámbar aviso, rojo alarma); si no, se usa malo(v)
  const niv = nivel || ((v) => (malo(v) ? 'bad' : null));
  const colPunto = (v) => { const n = v == null ? null : niv(v); return n === 'bad' ? C.rojo : n === 'warn' ? C.ambar : color; };
  const canvas = document.createElement('canvas');
  canvas.width = ancho; canvas.height = alto;
  const datasets = [{
    data, borderColor: color, backgroundColor: color + '1a', fill: !banda, spanGaps: true, borderWidth: 3, tension: 0.3,
    pointRadius: data.map((v, i) => (estimado[i] || v == null ? 0 : niv(v) ? 6.5 : 3.5)),
    pointBackgroundColor: data.map(colPunto),
    pointBorderColor: data.map(colPunto),
    segment: {
      borderDash: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? [8, 7] : undefined),
      borderColor: (c) => (estimado[c.p0DataIndex] || estimado[c.p1DataIndex] ? color + '99' : undefined),
    },
  }];
  if (banda) {
    const linea = (v) => labels.map(() => v);
    datasets.push(
      { data: linea(banda.min), borderColor: C.verde + '80', borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, fill: false },
      { data: linea(banda.max), borderColor: C.verde + '80', borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(35,149,90,.09)' },
    );
  }
  const vistos = data.filter((v) => v != null);
  const ch = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: false, animation: false, devicePixelRatio: 1.6,
      layout: { padding: { top: 6, right: 10 } },
      scales: {
        x: { grid: { display: false }, border: { color: C.rejilla }, ticks: { color: C.tinta, maxTicksLimit: 6, maxRotation: 0, font: { size: 19 } } },
        y: {
          beginAtZero: yMin == null && !banda, min: yMin ?? undefined, max: unidad === '%' ? 100 : undefined,
          suggestedMin: banda ? Math.min(banda.min, ...lineas.map((l) => l.value), ...vistos) * 0.9 : undefined,
          suggestedMax: yMax ?? (banda || lineas.length ? Math.max(banda?.max ?? 0, ...lineas.map((l) => l.value), ...vistos) * 1.05 : undefined),
          grid: { color: C.rejilla }, border: { display: false },
          ticks: { color: C.tinta, font: { size: 19 }, maxTicksLimit: 6, callback: (v) => num(v, unidad === '%' ? 0 : dec > 1 ? Math.min(dec, 2) : dec) },
          title: { display: true, text: unidad, color: C.tinta, font: { size: 18 } },
        },
      },
      plugins: { legend: { display: false }, tooltip: { enabled: false }, limite: limite || lineas.length ? { value: limite?.value, label: limite?.label, lineas, escala: 1.7 } : false },
    },
  });
  const url = canvas.toDataURL('image/png');
  ch.destroy();
  return url;
}
