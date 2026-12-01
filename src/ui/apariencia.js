import { Chart, SERIE_COLORES } from './charts.js';

/**
 * Apariencia de la aplicación: paleta, estilo de detalles, estilo de gráficas y modo claro/oscuro.
 *  - La instalación (administrador) guarda una apariencia por defecto en config/instalacion.apariencia.
 *  - Cada usuario puede cambiarla para sí mismo en su navegador (localStorage).
 * Solo se tocan atributos de <html> y los colores por defecto de Chart.js.
 */

export const OPCIONES = {
  paleta: [
    { k: 'agua', t: 'Agua', d: 'Verde azulado, la original', sw: ['#0b8f80', '#0e9f8e', '#5fae4b', '#ecfaf7'] },
    { k: 'oceano', t: 'Océano', d: 'Azul corporativo, sobrio', sw: ['#123f82', '#1f6fd1', '#36a3dc', '#eef5fd'] },
    { k: 'grafito', t: 'Grafito', d: 'Gris pizarra con índigo', sw: ['#232a3d', '#3a4370', '#4f5bd5', '#f0f1fb'] },
    { k: 'volcan', t: 'Volcán', d: 'Terracota y ámbar', sw: ['#6e2912', '#c2562b', '#e3a03b', '#fdf2ec'] },
  ],
  estilo: [
    { k: 'suave', t: 'Suave', d: 'Esquinas redondeadas y sombras ligeras' },
    { k: 'nitido', t: 'Nítido', d: 'Esquinas pequeñas, líneas finas, sin sombras' },
    { k: 'acento', t: 'Acento', d: 'KPI con franja de color e iconos rellenos' },
  ],
  graficas: [
    { k: 'curvas', t: 'Curvas', d: 'Líneas suavizadas, rejilla tenue' },
    { k: 'rectas', t: 'Técnicas', d: 'Tramos rectos, puntos y rejilla discontinua' },
    { k: 'relleno', t: 'Área', d: 'Curvas con área sombreada, sin rejilla vertical' },
  ],
  modo: [
    { k: 'claro', t: 'Claro', d: 'Fondo blanco' },
    { k: 'oscuro', t: 'Oscuro', d: 'Para la vista cansada y los turnos de noche' },
    { k: 'auto', t: 'Automático', d: 'Según el ajuste del ordenador o del móvil' },
  ],
};

export const POR_DEFECTO = { paleta: 'agua', estilo: 'suave', graficas: 'curvas', modo: 'claro' };
const LS = 'sgi-apariencia';

const LS_INST = 'sgi-apariencia-inst'; // copia local de la de la instalación (para la pantalla de acceso)
let instalacion = (() => { try { return JSON.parse(localStorage.getItem(LS_INST) || '{}'); } catch { return {}; } })();
let actual = { ...POR_DEFECTO };
const mq = window.matchMedia?.('(prefers-color-scheme: dark)');

/** Lo que el usuario eligió para sí (o null). */
export function propia() {
  try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch { return null; }
}
export const efectiva = () => ({ ...actual });

const valida = (ap) => Object.fromEntries(Object.keys(POR_DEFECTO).map((k) => [k, OPCIONES[k].some((o) => o.k === ap?.[k]) ? ap[k] : undefined]).filter(([, v]) => v));

/** Calcula y aplica: por defecto ← instalación ← preferencia del usuario. */
export function aplicar(extra) {
  actual = { ...POR_DEFECTO, ...valida(instalacion), ...valida(propia() || {}), ...valida(extra || {}) };
  const h = document.documentElement;
  h.dataset.paleta = actual.paleta;
  h.dataset.estilo = actual.estilo;
  h.dataset.graficas = actual.graficas;
  h.dataset.modo = actual.modo === 'auto' ? (mq?.matches ? 'oscuro' : 'claro') : actual.modo;
  ajustarGraficas();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = css('--brand-500') || '#0e9f8e';
  return actual;
}

export function fijarInstalacion(ap) {
  instalacion = ap || {};
  try { localStorage.setItem(LS_INST, JSON.stringify(instalacion)); } catch { /* privado */ }
  return aplicar();
}
export const deInstalacion = () => ({ ...POR_DEFECTO, ...valida(instalacion) });

/** Guarda la elección del usuario en este navegador (null = volver a la de la instalación). */
export function guardarPropia(ap) {
  try { ap ? localStorage.setItem(LS, JSON.stringify(valida(ap))) : localStorage.removeItem(LS); } catch { /* privado */ }
  return aplicar();
}

mq?.addEventListener?.('change', () => { if (actual.modo === 'auto') { aplicar(); window.dispatchEvent(new Event('sgi-apariencia')); } });

// ── Gráficas ────────────────────────────────────────────────
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
/** Color de marca actual (para las series principales de las gráficas). */
export const marca = () => css('--brand-500') || '#0e9f8e';

function ajustarGraficas() {
  Chart.defaults.color = css('--mute') || '#7b889a';
  Chart.defaults.borderColor = css('--line') || '#edf1f5';
  Chart.defaults.scale.grid.color = css('--line') || '#edf1f5';
  SERIE_COLORES[0] = marca();
}

/** Aplica el estilo de gráficas elegido a cada gráfica antes de dibujarla. */
const estiloGraficas = {
  id: 'sgiEstiloGraficas',
  beforeUpdate(chart) {
    const g = actual.graficas;
    const sc = chart.options.scales || {};
    chart.data.datasets.forEach((ds) => {
      const tipo = ds.type || chart.config.type;
      if (tipo !== 'line') return;
      ds._sgi ||= { tension: ds.tension, fill: ds.fill, bg: ds.backgroundColor, pr: ds.pointRadius };
      const banda = Array.isArray(ds.borderDash) && ds.borderDash.length; // líneas de límite / rango
      ds.tension = banda ? 0 : g === 'rectas' ? 0 : ds._sgi.tension ?? 0.3;
      if (g === 'relleno' && !banda && typeof ds.borderColor === 'string' && /^#[0-9a-f]{6}$/i.test(ds.borderColor)) {
        ds.fill = 'origin';
        ds.backgroundColor = ds.borderColor + '26';
      } else { ds.fill = ds._sgi.fill; ds.backgroundColor = ds._sgi.bg; }
      if (g === 'rectas' && !banda && (ds._sgi.pr === undefined || ds._sgi.pr === 0)) ds.pointRadius = 2.5;
      else ds.pointRadius = ds._sgi.pr;
    });
    if (sc.x) { sc.x.grid ||= {}; sc.x.grid.display = g === 'rectas'; }
    if (sc.y) { sc.y.border ||= {}; sc.y.border.dash = g === 'rectas' ? [4, 4] : []; sc.y.grid ||= {}; sc.y.grid.display = true; }
  },
};
Chart.register(estiloGraficas);
