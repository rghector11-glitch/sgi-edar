import { ORG, FIELDS, LBL, spec, OBYID, CAUSES } from './filamentos.js';

/**
 * Motor de identificación de filamentosos: compara lo observado con cada
 * ficha y devuelve los candidatos ordenados por % de coincidencia.
 * Cada parámetro pesa según su valor diagnóstico.
 */
export const WT = { g: 2, nt: 2.5, ng: 2, si: 3, st: 2.5, inc: 1, d: 3, l: 1, fo: 1.5, lo: 1, se: 1.5, ra: 3.5, co: 1.5, va: 2, ep: 1.2, cs: 1.2, cf: 1.5, mo: 3.5 };
export const MIN_PARAMS = 3;

function numScore(v, r, tol = 0.35) {
  if (!r) return 0.5;
  const [a, b] = r;
  if (v >= a * 0.97 && v <= b * 1.03) return 1;
  const dd = v < a ? (a - v) / a : (v - b) / b;
  return Math.max(0, 1 - dd / tol);
}

function fieldScore(o, k, v) {
  if (k === 'd') return numScore(v, o.d, 0.3);
  if (k === 'l') return numScore(v, o.l, 0.6);
  if (k === 'cs') {
    const [w, l] = v;
    let s = 0, n = 0;
    if (w != null) { s += numScore(w, o.cw || o.d, 0.35); n++; }
    if (l != null) { s += o.cl ? numScore(l, o.cl, 0.5) : 0.5; n++; }
    return n ? s / n : 0.5;
  }
  const sp = spec(o[k]);
  if (!sp) return 0.5;
  if (k === 'g' && v === 'v') { const all = [...sp.t, ...sp.p]; return all.includes('+') && all.includes('-') ? (sp.t.length > 1 ? 1 : 0.8) : 0.25; }
  if (k === 'g' && sp.t.length > 1 && sp.t.includes(v)) return 0.85;
  if (k === 'si' && v === 'si' && (sp.t.includes('sq') || sp.p.includes('sq'))) return 0.3;
  if (k === 'si' && v === 'sq') return sp.t.includes('sq') ? 1 : sp.p.includes('sq') ? 0.7 : (sp.t.includes('si') || sp.p.includes('si')) ? 0.35 : 0;
  if (sp.t.includes(v)) return 1;
  if (sp.p.includes(v)) return 0.6;
  if (k === 'fo') { const near = { rec: ['cur'], cur: ['rec', 'tor'], tor: ['cur', 'enr'], enr: ['tor'] }; if ((near[v] || []).some((x) => sp.t.includes(x))) return 0.35; }
  if (k === 'ep') { const ord = ['aus', 'inc', 'abu']; if (sp.t.some((x) => Math.abs(ord.indexOf(x) - ord.indexOf(v)) === 1)) return 0.35; }
  return 0;
}

const vacio = (v) => v == null || v === '' || (Array.isArray(v) && v[0] == null && v[1] == null);

/** Nº de parámetros rellenos de una columna (sin contar «otras características»). */
export function nFilled(obs = {}) {
  return FIELDS.filter((f) => !f.multi && !vacio(obs[f.k])).length;
}

/** Candidatos ordenados: [{ id, pct, det:[{k,s,obs}] }] */
export function puntuar(obs) {
  const out = [];
  for (const o of ORG) {
    let got = 0, max = 0;
    const det = [];
    for (const f of FIELDS) {
      const v = obs[f.k];
      if (f.multi || vacio(v)) continue;
      const s = fieldScore(o, f.k, v);
      const w = WT[f.k];
      got += s * w; max += w;
      det.push({ k: f.k, s, obs: Array.isArray(v) ? v.filter((x) => x != null).join(' × ') : (LBL[f.k]?.[v] || v) });
    }
    for (const x of obs.ot || []) {
      if ((o.ot || []).includes(x)) { got += 0.8; max += 0.8; } else max += 0.4;
    }
    out.push({ id: o.id, pct: max ? (got / max) * 100 : 0, det });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

export function confianza(pct) {
  return pct >= 85 ? { texto: 'alta', clase: 'ok' } : pct >= 70 ? { texto: 'media', clase: 'warn' } : { texto: 'baja', clase: 'bad' };
}

/** Convierte las columnas del editor en el array que se guarda en el registro. */
export function filamentosDeColumnas(cols) {
  return cols.map((c, i) => {
    const top = nFilled(c.obs) >= MIN_PARAMS ? puntuar(c.obs).slice(0, 5).map((x) => ({ id: x.id, pct: Math.round(x.pct * 10) / 10 })) : [];
    const id = c.final || top[0]?.id || '';
    const t = top.find((x) => x.id === id);
    return {
      n: i + 1, obs: c.obs, candidatos: top, identificacion: id, nombre: id ? OBYID[id].n : '',
      confianza: t ? t.pct : null, manual: !!c.final,
      abundancia: c.ab === '' || c.ab == null ? null : +c.ab,
      causas: id ? OBYID[id].c.map((x) => CAUSES[x]) : [],
    };
  }).filter((f) => nFilled(f.obs) > 0 || f.identificacion);
}
