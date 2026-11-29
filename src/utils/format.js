/** Utilidades de formato (sin dependencias del DOM ni de Firebase). */

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const nfCache = new Map();
export function num(v, dec = 0) {
  if (v === null || v === undefined || v === '' || Number.isNaN(+v)) return '—';
  if (!nfCache.has(dec)) nfCache.set(dec, new Intl.NumberFormat('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  return nfCache.get(dec).format(+v);
}

export const pct = (v, dec = 0) => (v === null || v === undefined || Number.isNaN(v) ? '—' : num(v, dec) + ' %');

/** Fecha local en formato AAAA-MM-DD (clave de las analíticas). */
export function isoDate(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function fechaCorta(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y.slice(2)}`;
}

export function fechaLarga(iso) {
  if (!iso) return '—';
  const d = typeof iso === 'number' ? new Date(iso) : new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function fechaHora(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function haceTiempo(ms) {
  if (!ms) return '';
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

export function diasHasta(iso) {
  if (!iso) return null;
  const hoy = new Date(isoDate() + 'T00:00:00');
  return Math.round((new Date(iso + 'T00:00:00') - hoy) / 864e5);
}

export const iniciales = (nombre = '') =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
