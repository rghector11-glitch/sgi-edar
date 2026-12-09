import { nivel, textoUmbral } from '../../config/umbrales.js';
/**
 * Calculadoras de los procedimientos de laboratorio (lógica pura, sin DOM).
 * Cada calculadora declara sus campos y una función que devuelve
 * los resultados a partir de los valores introducidos.
 */

const n = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')));
const ok = (v) => v != null && Number.isFinite(v);
const todos = (...vs) => vs.every(ok);

/** Rangos del equipo respirométrico de DBO₅ (mg/L → mL de muestra). */
export const RANGOS_DBO = [
  { max: 90, vol: 400 },
  { max: 250, vol: 250 },
  { max: 600, vol: 150 },
  { max: 999, vol: 100 },
];

export const CALCULADORAS = {
  dbo5: {
    titulo: 'Elegir rango a partir de la DQO',
    campos: [{ k: 'dqo', lbl: 'DQO de la muestra', unit: 'mg/L' }],
    calcular({ dqo }) {
      const q = n(dqo);
      if (!ok(q) || q <= 0) return [];
      const min = q * 0.2, max = q * 0.4;
      const r = RANGOS_DBO.find((x) => max <= x.max);
      const out = [
        { lbl: 'DBO₅ esperada', val: `${fmt(min, 0)} – ${fmt(max, 0)}`, unit: 'mg/L', nota: '20–40 % de la DQO' },
      ];
      if (r) {
        out.push({ lbl: 'Rango recomendado', val: `0 – ${r.max}`, unit: 'mg/L', cls: 'ok' });
        out.push({ lbl: 'Volumen de muestra', val: r.vol, unit: 'mL', cls: 'ok' });
      } else {
        out.push({ lbl: 'Rango', val: 'Fuera de rango', cls: 'bad', nota: 'La DBO₅ esperada supera 999 mg/L: diluir la muestra antes de medir.' });
      }
      return out;
    },
  },

  solidos: {
    titulo: 'Cálculo de SS, SD y SSV',
    campos: [
      { k: 'v', lbl: 'Volumen filtrado', unit: 'mL', def: 100 },
      { k: 'mF', lbl: 'mF · filtro seco inicial', unit: 'g' },
      { k: 'mF2', lbl: 'mF2 · filtro + sólidos (105 °C)', unit: 'g' },
      { k: 'mF3', lbl: 'mF3 · filtro + cenizas (550 °C)', unit: 'g' },
      { k: 'mV', lbl: 'mV · vaso vacío', unit: 'g' },
      { k: 'mV2', lbl: 'mV2 · vaso + residuo seco', unit: 'g' },
    ],
    calcular(x) {
      const V = n(x.v) / 1000;
      const [mF, mF2, mF3, mV, mV2] = ['mF', 'mF2', 'mF3', 'mV', 'mV2'].map((k) => n(x[k]));
      if (!ok(V) || V <= 0) return [];
      const out = [];
      const ss = todos(mF, mF2) ? ((mF2 - mF) / V) * 1000 : null; // g/L → mg/L
      if (ok(ss)) out.push({ lbl: 'SS', val: fmt(ss, 1), unit: 'mg/L', cls: ss < 0 ? 'bad' : '' });
      if (todos(mV, mV2)) { const sd = ((mV2 - mV) / V) * 1000; out.push({ lbl: 'SD', val: fmt(sd, 1), unit: 'mg/L', cls: sd < 0 ? 'bad' : '' }); }
      if (todos(mF2, mF3)) {
        const ssv = ((mF2 - mF3) / V) * 1000;
        out.push({ lbl: 'SSV', val: fmt(ssv, 1), unit: 'mg/L', cls: ssv < 0 ? 'bad' : '' });
        if (ok(ss) && ss > 0) out.push({ lbl: 'SSV / SS', val: fmt((ssv / ss) * 100, 1), unit: '%' });
      }
      if (out.some((r) => r.cls === 'bad' && !r.nota)) out.push({ lbl: 'Revisar', val: 'Resultado negativo', cls: 'bad', nota: 'Alguna pesada final es menor que la inicial.' });
      return out;
    },
  },

  v30: {
    titulo: 'Corrección por dilución',
    campos: [
      { k: 'lect', lbl: 'Lectura en la probeta', unit: 'mL/L' },
      { k: 'dil', lbl: 'Diluciones 1:1 realizadas', tipo: 'select', opciones: [['0', 'Sin dilución'], ['1', '1 dilución (× 2)'], ['2', '2 diluciones (× 4)']], def: '0' },
    ],
    calcular({ lect, dil }) {
      const L = n(lect), d = Number(dil) || 0;
      if (!ok(L) || L < 0) return [];
      const f = 2 ** d;
      const out = [{ lbl: 'V30 final', val: fmt(L * f, 0), unit: 'mL/L', cls: 'ok', nota: d ? `Lectura × ${f}` : 'Lectura directa' }];
      if (d === 0 && L > 800) out.push({ lbl: 'Aviso', val: 'Diluir', cls: 'warn', nota: 'V30 > 800 mL/L: repetir con una dilución al 50 % con agua de efluente.' });
      if (d > 0 && L >= 400) out.push({ lbl: 'Aviso', val: 'No válido', cls: 'bad', nota: d < 2 ? 'Tras la dilución debe quedar < 400 mL/L: hacer una 2ª dilución al 50 %.' : 'Tras la dilución debe quedar < 400 mL/L.' });
      if (d > 0 && L < 400) out.push({ lbl: 'Criterio', val: 'Válido', cls: 'ok', nota: 'Lectura tras dilución < 400 mL/L.' });
      return out;
    },
  },

  sequedad: {
    titulo: 'Cálculo de sequedad y materia volátil',
    campos: [
      { k: 'm1', lbl: 'm₁ · crisol vacío', unit: 'g' },
      { k: 'm2', lbl: 'm₂ · crisol + fango húmedo', unit: 'g' },
      { k: 'm3', lbl: 'm₃ · crisol + seco (105 °C)', unit: 'g' },
      { k: 'm4', lbl: 'm₄ · crisol + cenizas (550 °C)', unit: 'g' },
    ],
    calcular(x, umb) {
      const [m1, m2, m3, m4] = ['m1', 'm2', 'm3', 'm4'].map((k) => n(x[k]));
      const out = [];
      const aviso = (u, v) => { const nv = nivel(u, v); return nv && nv !== 'ok' ? { cls: nv, nota: `${nv === 'bad' ? 'Alarma roja' : 'Aviso amarillo'}: ${textoUmbral(u, nv === 'bad' ? 'r' : 'a')} (umbral de la instalación)` } : {}; };
      if (todos(m1, m2, m3) && m2 !== m1) {
        const s = ((m3 - m1) / (m2 - m1)) * 100;
        out.push({ lbl: 'Sequedad', val: fmt(s, 2), unit: '%', cls: s < 0 || s > 100 ? 'bad' : 'ok', ...(s >= 0 && s <= 100 ? aviso(umb?.sequedad, s) : {}) });
        out.push({ lbl: 'Humedad', val: fmt(100 - s, 2), unit: '%' });
      }
      if (todos(m1, m3, m4) && m3 !== m1) {
        const mv = ((m3 - m4) / (m3 - m1)) * 100;
        out.push({ lbl: 'Materia volátil (SSV/SS)', val: fmt(mv, 2), unit: '% s.m.s.', cls: mv < 0 || mv > 100 ? 'bad' : 'ok', ...(mv >= 0 && mv <= 100 ? aviso(umb?.ssv, mv) : {}) });
        out.push({ lbl: 'Cenizas', val: fmt(100 - mv, 2), unit: '% s.m.s.' });
      }
      if (out.some((r) => r.cls === 'bad' && !r.nota)) out.push({ lbl: 'Revisar', val: 'Fuera de 0–100 %', cls: 'bad', nota: 'Comprueba el orden de las pesadas.' });
      return out;
    },
  },

  micro: {
    titulo: 'Recuento en UFC / 100 mL',
    campos: [
      { k: 'col', lbl: 'Colonias contadas', unit: 'UFC' },
      { k: 'vol', lbl: 'Volumen filtrado', unit: 'mL', def: 100 },
      { k: 'dil', lbl: 'Dilución sembrada', tipo: 'select', opciones: [['0', 'Sin diluir'], ['1', '10⁻¹'], ['2', '10⁻²'], ['3', '10⁻³'], ['4', '10⁻⁴']], def: '0' },
    ],
    calcular({ col, vol, dil }) {
      const c = n(col), v = n(vol), d = Number(dil) || 0;
      if (!todos(c, v) || v <= 0 || c < 0) return [];
      const ufc = (c / v) * 100 * 10 ** d;
      const out = [{ lbl: 'Resultado', val: fmtUfc(ufc), unit: 'UFC/100 mL', cls: 'ok', nota: `${fmt(c, 0)} col. × 100 / ${fmt(v, 0)} mL${d ? ` × 10${sup(d)}` : ''}` }];
      if (c > 0 && c < 20) out.push({ lbl: 'Aviso', val: 'Pocas colonias', cls: 'warn', nota: 'Recuento bajo: el resultado es poco preciso. Valorar una dilución menor.' });
      if (c > 200) out.push({ lbl: 'Aviso', val: 'Placa saturada', cls: 'warn', nota: 'Más de 200 colonias: usar una dilución mayor.' });
      return out;
    },
  },
};

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (d) => String(d).split('').map((c) => SUP[c]).join('');

export function fmt(v, dec = 2) {
  if (!ok(v)) return '—';
  return v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

/** UFC: enteros hasta 10⁵, notación científica por encima. */
export function fmtUfc(v) {
  if (!ok(v)) return '—';
  if (v < 1e5) return Math.round(v).toLocaleString('es-ES');
  const exp = Math.floor(Math.log10(v));
  return `${(v / 10 ** exp).toLocaleString('es-ES', { maximumFractionDigits: 2 })} × 10${sup(exp)}`;
}
