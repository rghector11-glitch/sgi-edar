/** Plugin de Chart.js: dibuja una línea horizontal de límite (p. ej. 100 % del RD 509/1996). */
export default {
  id: 'limite',
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts || opts.value === undefined || opts.value === null) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    const py = y.getPixelForValue(opts.value);
    if (py < a.top || py > a.bottom) return;
    const k = opts.escala || 1; // tamaño mayor para informes impresos
    ctx.save();
    ctx.strokeStyle = '#d6363d';
    ctx.setLineDash([5 * k, 4 * k]);
    ctx.lineWidth = 1.5 * k;
    ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    if (opts.label) {
      ctx.setLineDash([]);
      ctx.font = `700 ${10.5 * k}px 'Plus Jakarta Sans', sans-serif`;
      const w = ctx.measureText(opts.label).width + 10 * k;
      ctx.fillStyle = '#d6363d';
      ctx.beginPath(); ctx.roundRect(a.right - w, py - 18 * k, w, 15 * k, 4 * k); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(opts.label, a.right - w + 5 * k, py - 7 * k);
    }
    ctx.restore();
  },
};
