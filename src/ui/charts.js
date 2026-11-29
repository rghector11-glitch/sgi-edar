import {
  Chart, LineController, LineElement, PointElement, BarController, BarElement,
  LinearScale, CategoryScale, Filler, Tooltip, Legend,
} from 'chart.js';
import annotationLimite from './chartLimitPlugin.js';

Chart.register(LineController, LineElement, PointElement, BarController, BarElement, LinearScale, CategoryScale, Filler, Tooltip, Legend, annotationLimite);

Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
Chart.defaults.font.size = 11.5;
Chart.defaults.color = '#7b889a';
Chart.defaults.borderColor = '#edf1f5';
Chart.defaults.plugins.tooltip.backgroundColor = '#152132';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 8;
Chart.defaults.plugins.tooltip.titleFont = { weight: '700' };
Chart.defaults.plugins.legend.display = false;
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.animation.duration = 500;

/** Paleta categórica (orden fijo por parámetro para que siempre coincida el color). */
export const SERIE_COLORES = ['#0e9f8e', '#2f6fd0', '#c77700', '#7a4fd1', '#d6366f', '#5fae4b'];

export function lineChart(canvas, { labels, datasets, yMax, yTitle, limite }) {
  return new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      interaction: { mode: 'index', intersect: false },
      elements: { point: { radius: 0, hoverRadius: 4 }, line: { tension: 0.3, borderWidth: 2 } },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
        y: { beginAtZero: true, suggestedMax: yMax, title: { display: !!yTitle, text: yTitle }, grid: { color: '#edf1f5' } },
      },
      plugins: { limite: limite ? { value: limite.value, label: limite.label } : false },
    },
  });
}

export { Chart };
