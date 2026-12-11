/** Plugin de Chart.js: dibuja una línea horizontal de límite (p. ej. 100 % del RD 509/1996). */
export default {
  id: 'limite',
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts) return;
    // Línea de aviso amarillo (umbral interno de la línea), si se indica
    if (opts.aviso?.value != null) linea(chart, { ...opts.aviso, escala: opts.escala }, '#c77700', true);
    (opts.lineas || []).forEach((l) => { if (l?.value != null) linea(chart, { ...l, escala: opts.escala }, l.color || '#c77700', !!l.abajo); });
    if (opts.value === undefined || opts.value === null) return;
    linea(chart, opts, '#d6363d');
  },
};

function linea(chart, opts, color, abajo = false) {
  {
    const { ctx, chartArea: a, scales: { y } } = chart;
    const py = y.getPixelForValue(opts.value);
    if (py < a.top || py > a.bottom) return;
    const k = opts.escala || 1; // tamaño mayor para informes impresos
    ctx.save();
    ctx.strokeStyle = color;
    ctx.setLineDash([5 * k, 4 * k]);
    ctx.lineWidth = 1.5 * k;
    ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    if (opts.label) {
      ctx.setLineDash([]);
      ctx.font = `700 ${10.5 * k}px 'Plus Jakarta Sans', sans-serif`;
      const w = ctx.measureText(opts.label).width + 10 * k;
      ctx.fillStyle = color;
      const dy = abajo ? 3 * k : -18 * k;
      const x0 = abajo ? a.left + 4 * k : a.right - w;
      ctx.beginPath(); ctx.roundRect(x0, py + dy, w, 15 * k, 4 * k); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(opts.label, x0 + 5 * k, py + dy + 11 * k);
    }
    ctx.restore();
  }
}
