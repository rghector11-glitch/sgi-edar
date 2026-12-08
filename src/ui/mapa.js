/**
 * Mapas con Leaflet + OpenStreetMap (sin claves de API).
 * Leaflet se carga bajo demanda para no engordar el arranque de la app.
 */
let _L = null;
export async function cargarLeaflet() {
  if (_L) return _L;
  const [mod] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
  _L = mod.default || mod;
  return _L;
}

export const ESTADOS_POZO = {
  operativo: { texto: 'Operativo', color: '#1e9e6a', clase: 'ok' },
  averia: { texto: 'Avería', color: '#d6363d', clase: 'bad' },
  reparacion: { texto: 'Reparación', color: '#2f6fd0', clase: 'info' },
  mantenimiento: { texto: 'Mantenimiento', color: '#c77700', clase: 'warn' },
};
export const estadoPozo = (k) => ESTADOS_POZO[k] || ESTADOS_POZO.operativo;

/** Convierte una coordenada (número o texto con coma o punto) en número válido, o null. */
export function coord(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
/** ¿El pozo tiene una posición válida para pintarlo? (descarta NaN, vacíos y 0,0) */
export const conCoords = (p) => {
  const la = p?.lat, lo = p?.lon;
  return Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0);
};

export const PALETA_RUTAS = ['#0e9f8e', '#3a7bd5', '#e0902a', '#d64f6b', '#8a6fd8', '#0ea5c6', '#c2569e', '#6b8e23'];

/** Crea un mapa base centrado en (lat, lon). */
export function crearMapa(L, el, { lat = 28.3185, lon = -16.398, zoom = 14 } = {}) {
  const map = L.map(el, { zoomControl: true, attributionControl: true }).setView([lat, lon], zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
  return map;
}

/** Marcador circular con el número del pozo. color = relleno, borde = estado. */
export function iconoPozo(L, { num, color, borde = '#fff', sel = false }) {
  const t = num != null && num <= 999 ? num : '?';
  return L.divIcon({
    className: '',
    html: `<div class="pozo-mk${sel ? ' sel' : ''}" style="background:${color};border-color:${borde}">${t}</div>`,
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12],
  });
}

/** Distancia en metros entre dos coordenadas. */
export function distanciaM(lat1, lon1, lat2, lon2) {
  const R = 6371000, r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Longitud total de una ruta (m) recorriendo los pozos en orden. */
export function longitudRuta(pozos) {
  let d = 0;
  for (let i = 1; i < pozos.length; i++) d += distanciaM(pozos[i - 1].lat, pozos[i - 1].lon, pozos[i].lat, pozos[i].lon);
  return d;
}

/** Plano esquemático de la ruta en un canvas (para el informe imprimible). */
export function planoEsquematico(pozos, { ancho = 1000, alto = 460 } = {}) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f7fa'; g.fillRect(0, 0, ancho, alto);
  const ps = pozos.filter(conCoords);
  if (!ps.length) return c.toDataURL('image/png');
  const pad = 40, ley = 40, h = alto - ley;
  let [a, b] = [Math.min(...ps.map((p) => p.lat)), Math.max(...ps.map((p) => p.lat))];
  let [m, n] = [Math.min(...ps.map((p) => p.lon)), Math.max(...ps.map((p) => p.lon))];
  if (b - a < 3e-4) { a -= 1.5e-4; b += 1.5e-4; }
  if (n - m < 3e-4) { m -= 1.5e-4; n += 1.5e-4; }
  // Mantener proporción (1° lon ≈ cos(lat) · 1° lat)
  const k = Math.cos(((a + b) / 2) * Math.PI / 180);
  const sx = (ancho - 2 * pad) / ((n - m) * k), sy = (h - 2 * pad) / (b - a), s = Math.min(sx, sy);
  const ox = (ancho - (n - m) * k * s) / 2, oy = (h - (b - a) * s) / 2;
  const P = (p) => [ox + (p.lon - m) * k * s, oy + (b - p.lat) * s];
  g.strokeStyle = '#0e9f8e'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
  ps.forEach((p, i) => { const [x, y] = P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
  ps.forEach((p) => {
    const [x, y] = P(p);
    g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fillStyle = estadoPozo(p.estado).color; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(p.num ?? '?'), x, y + 0.5);
  });
  let lx = pad;
  g.font = '12px sans-serif'; g.textAlign = 'left';
  Object.values(ESTADOS_POZO).forEach((e) => {
    g.beginPath(); g.arc(lx, h + ley / 2, 6, 0, Math.PI * 2); g.fillStyle = e.color; g.fill();
    g.fillStyle = '#152132'; g.fillText(e.texto, lx + 11, h + ley / 2);
    lx += 24 + g.measureText(e.texto).width;
  });
  return c.toDataURL('image/png');
}
