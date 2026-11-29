import { spec } from '../models/bio/filamentos.js';

/**
 * Motor de dibujo de esquemas (SVG) de filamentosos y microfauna.
 * Los esquemas se generan a partir de los rasgos de cada ficha: forma del
 * tricoma, septos, constricciones, vaina, ramificación, epifitos, azufre…
 * Son orientativos y no están a escala.
 */
const W = 380, H = 180;
let uid = 0;

function rng(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function densify(pts, step = 1.5) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = 1; j <= n; j++) out.push([x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n]);
  }
  return out;
}
function pathFor(forma, R, x0 = 70, y0 = 95, len = 290) {
  const P = [];
  if (forma === 'rec') P.push([x0, y0], [x0 + len, y0 - 22]);
  else if (forma === 'cur') for (let t = 0; t <= 1.0001; t += 0.02) P.push([x0 + len * t, y0 + 10 - 60 * Math.sin(Math.PI * t * 0.9)]);
  else if (forma === 'tor') [[0, 0], [0.3, -45], [0.55, 20], [0.8, -35], [1, -5]].forEach(([a, b]) => P.push([x0 + len * a, y0 + b]));
  else if (forma === 'enr') for (let t = 0; t <= 1.0001; t += 0.004) P.push([x0 + len * 0.85 * t - 24 * Math.sin(2 * Math.PI * 3.2 * t), y0 - 10 + 30 * Math.cos(2 * Math.PI * 3.2 * t) * (0.7 + 0.3 * Math.sin(5 * t))]);
  else P.push([x0, y0], [x0 + len, y0]);
  return densify(P);
}
function arcLen(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; }
function at(P, L, s) {
  let i = 1;
  while (i < L.length - 1 && L[i] < s) i++;
  const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
  return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])];
}
const polyD = (P) => 'M' + P.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');

function floc(cx, cy, r, R, id) {
  let d = '';
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * Math.PI * 2, rr = r * (0.78 + 0.35 * R());
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr * 0.8).toFixed(1);
  }
  let dots = '';
  for (let i = 0; i < Math.round(r * 1.4); i++) {
    const a = R() * 6.28, rr = R() * r * 0.8;
    dots += `<circle cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(cy + Math.sin(a) * rr * 0.75).toFixed(1)}" r="${(0.8 + R() * 1.6).toFixed(1)}" fill="#8a6a3a" opacity=".5"/>`;
  }
  return `<path d="${d}Z" fill="url(#fl${id})" stroke="#a78550" stroke-width="1" opacity=".9"/>${dots}`;
}

function cellShape(cx, cy, ang, len, w, shape, fill, stroke) {
  let el;
  if (shape === 'coc') el = `<circle cx="0" cy="0" r="${(w / 2).toFixed(2)}"/>`;
  else if (shape === 'ova') el = `<ellipse cx="0" cy="0" rx="${(len / 2).toFixed(2)}" ry="${(w / 2).toFixed(2)}"/>`;
  else if (shape === 'ton') { const l = len / 2, h = w / 2; el = `<path d="M${-l},${-h * 0.75} Q0,${-h * 1.25} ${l},${-h * 0.75} L${l},${h * 0.75} Q0,${h * 1.25} ${-l},${h * 0.75}Z"/>`; }
  else { const rx = shape === 'bac' ? Math.min(w / 2, len / 2) : shape === 'dis' ? w * 0.12 : Math.min(1.3, w * 0.15); el = `<rect x="${(-len / 2).toFixed(2)}" y="${(-w / 2).toFixed(2)}" width="${len.toFixed(2)}" height="${w.toFixed(2)}" rx="${rx.toFixed(2)}"/>`; }
  return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${((ang * 180) / Math.PI).toFixed(1)})" fill="${fill}" stroke="${stroke}" stroke-width=".8">${el}</g>`;
}

function trichome(P, o, R, opt = {}) {
  const L = arcLen(P), tot = L[L.length - 1];
  const d = (o.d[0] + o.d[1]) / 2, w = Math.max(3.6, Math.min(26, d * 6.2));
  const cs = spec(o.cf), shape = cs ? cs.t[0] || cs.p[0] : 'rec';
  let cl = o.cl ? ((o.cl[0] + o.cl[1]) / 2) * 6.2 : w * 1.8;
  if (shape === 'coc') cl = w;
  if (shape === 'dis') cl = Math.max(2.5, w * 0.55);
  cl = Math.max(cl, 3);
  const sep = spec(o.se).t[0] === 'si', con = spec(o.co).t[0] === 'si', va = spec(o.va).t[0] === 'si';
  const tra = (o.ot || []).includes('tra');
  const fill = tra ? '#f4f8fb' : d >= 2.5 ? '#55606c' : '#6c7a88', stroke = tra ? '#7e95a8' : '#3a4652';
  let g = '';
  if (va) g += `<path d="${polyD(P)}" fill="none" stroke="#bcd7e6" stroke-width="${(w + 5).toFixed(1)}" stroke-linecap="round" opacity=".9"/><path d="${polyD(P)}" fill="none" stroke="#e9eef3" stroke-width="${(w + 2).toFixed(1)}" stroke-linecap="round"/>`;
  const gap0 = va ? tot * 0.62 : -1, gap1 = va ? tot * 0.62 + Math.max(18, cl * 2.2) : -1;
  const taper = (o.ot || []).includes('api');
  if (!sep) {
    const tramo = (seg) => seg.length > 1 ? `<path d="${polyD(seg)}" fill="none" stroke="${stroke}" stroke-width="${(w + 1.4).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${polyD(seg)}" fill="none" stroke="${fill}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    if (va) g += tramo(P.filter((p, i) => L[i] < gap0)) + tramo(P.filter((p, i) => L[i] > gap1));
    else g += tramo(P);
    if (spec(o.co).p.includes('si') || o.id === 'fle') {
      const [x, y, a] = at(P, L, tot / 2);
      g += `<g transform="translate(${x},${y}) rotate(${a * 57.3})"><path d="M-1.5,${-w / 2 - 1} L0,${-w / 2 + 1.5} L1.5,${-w / 2 - 1}Z M-1.5,${w / 2 + 1} L0,${w / 2 - 1.5} L1.5,${w / 2 + 1}Z" fill="#e9eef3"/></g>`;
    }
    if (o.id === 'mic') for (let s = 8; s < tot; s += 14 + R() * 10) { const [x, y] = at(P, L, s); g += `<circle cx="${x}" cy="${y}" r="${(w * 0.62).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width=".6"/>`; }
  } else {
    const gapC = con ? Math.max(0.8, cl * 0.12) : 0;
    for (let s = 0; s + cl <= tot + 0.1; s += cl) {
      const mid = s + cl / 2;
      if (va && mid > gap0 && mid < gap1) continue;
      const [x, y, a] = at(P, L, mid);
      const ww = taper ? w * (1.25 - (0.6 * mid) / tot) : w;
      g += cellShape(x, y, a, cl - gapC, ww, shape === 'ton' && taper && mid > tot * 0.6 ? 'rec' : shape, fill, tra ? stroke : '#d3dce4');
    }
  }
  const sI = spec(o.si), sq = (sI && sI.t[0] === 'sq') || o.id === '914';
  if ((sI && (sI.t.includes('si') || sI.t.includes('sq'))) || opt.sulfur) {
    for (let s = cl * 0.5; s < tot; s += cl * (o.id === 'beg' ? 0.55 : 1.3)) {
      if ((va && s > gap0 && s < gap1) || R() < 0.25) continue;
      const [x, y, a] = at(P, L, s), off = (R() - 0.5) * w * 0.4;
      const xx = x - Math.sin(a) * off, yy = y + Math.cos(a) * off;
      g += sq
        ? `<rect x="${(xx - w * 0.22).toFixed(1)}" y="${(yy - w * 0.22).toFixed(1)}" width="${(w * 0.44).toFixed(1)}" height="${(w * 0.44).toFixed(1)}" fill="#ffe14d" stroke="#b89300" stroke-width=".6" transform="rotate(${a * 57.3} ${xx} ${yy})"/>`
        : `<circle cx="${xx.toFixed(1)}" cy="${yy.toFixed(1)}" r="${Math.max(1.2, w * 0.2).toFixed(1)}" fill="#ffe14d" stroke="#b89300" stroke-width=".6"/><circle cx="${(xx - 0.5).toFixed(1)}" cy="${(yy - 0.5).toFixed(1)}" r="${Math.max(0.4, w * 0.07).toFixed(1)}" fill="#fff"/>`;
    }
  }
  if ((o.ot || []).includes('osc')) for (let s = cl; s < tot; s += cl) { const [x, y] = at(P, L, s); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.1" fill="#1d2630"/>`; }
  const ep = spec(o.ep), lvl = ep ? ep.t[0] : 'aus';
  const nE = opt.epi != null ? opt.epi : lvl === 'abu' ? Math.round(tot / 6) : lvl === 'inc' ? 7 : 0;
  for (let i = 0; i < nE; i++) {
    const s = R() * tot, [x, y, a] = at(P, L, s), side = R() < 0.5 ? -1 : 1;
    const perp = a + (side * Math.PI) / 2 + (o.id === '1851' ? 0 : (R() - 0.5) * 0.6);
    const r0 = w / 2 + (va ? 2.5 : 0) + 3;
    g += `<rect x="-3.2" y="-1.4" width="6.4" height="2.8" rx="1.4" fill="#9aa8b5" stroke="#4a5866" stroke-width=".5" transform="translate(${(x + Math.cos(perp) * r0).toFixed(1)},${(y + Math.sin(perp) * r0).toFixed(1)}) rotate(${(perp * 57.3).toFixed(0)})"/>`;
  }
  if ((o.ot || []).includes('gon') && !opt.noGon) {
    const [x, y, a] = at(P, L, tot);
    for (let i = 1; i <= 3; i++) g += `<ellipse cx="${(x + Math.cos(a) * (i * w * 1.1 + 3)).toFixed(1)}" cy="${(y + Math.sin(a) * (i * w * 1.1 + 3) + (R() - 0.5) * 4).toFixed(1)}" rx="${(w * 0.45).toFixed(1)}" ry="${(w * 0.32).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width=".6"/>`;
  }
  return g;
}

function chain(o, R, x0, y0, n) {
  const d = (o.d[0] + o.d[1]) / 2, w = Math.max(3.5, d * 5.2), shape = spec(o.cf).t[0];
  let x = x0, y = y0, a = -0.1, g = '';
  for (let i = 0; i < n; i++) {
    const sh = o.id === '1863' && R() < 0.4 ? 'coc' : shape;
    const len = sh === 'coc' ? w : o.cl ? ((o.cl[0] + o.cl[1]) / 2) * 5 : w * 2.2;
    const ca = o.id === '1863' ? a + (R() - 0.5) * 1.6 : a;
    x += Math.cos(a) * len * 0.55; y += Math.sin(a) * len * 0.55;
    g += cellShape(x, y, ca, len * 0.95, w, sh, '#6c7a88', '#3a4652');
    x += Math.cos(a) * len * 0.55; y += Math.sin(a) * len * 0.55;
    a += (R() - 0.5) * 0.7;
    if (y < 35) a += 0.3;
    if (y > 150) a -= 0.3;
  }
  return g;
}

/** Esquema de un filamentoso a partir de su ficha. */
export function dibujarFilamento(o, opt = {}) {
  const R = rng(o.id + (opt.seed || ''));
  const id = 'b' + uid++;
  const loc = spec(o.lo).t[0], fo = spec(o.fo).t[0];
  let g = '';
  const defs = `<defs><radialGradient id="fl${id}"><stop offset="0" stop-color="#d8bb85"/><stop offset="1" stop-color="#c49f62" stop-opacity=".85"/></radialGradient></defs>`;
  if (loc === 'int') g += floc(190, 92, 95, R, id);
  else if (loc === 'ext') g += floc(70, 100, 62, R, id);
  else g += floc(28, 40, 26, R, id) + floc(W - 22, H - 26, 24, R, id);

  if (fo === 'irr') {
    g += chain(o, R, 60, 110, o.id === 'str' ? 22 : o.id === '1863' ? 16 : 9);
    if (o.id === 'bac') g += chain(o, R, 90, 60, 6);
  } else if (fo === 'mic') {
    const big = o.id === 'hon';
    const segs = big
      ? [[[60, 120], [200, 95], [330, 60]], [[200, 95], [260, 150]], [[130, 108], [150, 40]], [[270, 80], [330, 120]]]
      : [[[130, 100], [190, 90], [250, 70]], [[190, 90], [215, 130]], [[160, 95], [165, 55]], [[225, 80], [255, 100]], [[165, 70], [140, 45]], [[300, 40], [330, 55], [345, 40]], [[300, 40], [300, 22]]];
    segs.forEach((s) => { g += trichome(densify(s), o, R, { epi: 0 }); });
    if (big) [[200, 95], [130, 108], [270, 80]].forEach((p) => (g += `<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="#55606c"/>`));
    else [[190, 90], [160, 95], [225, 80], [165, 70], [300, 40]].forEach((p) => (g += `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="#6c7a88"/>`));
  } else {
    const x0 = loc === 'ext' ? 95 : loc === 'int' ? 40 : 50, y0 = loc === 'int' ? 100 : 95;
    let len = loc === 'ext' ? 265 : 300;
    if ((o.ot || []).includes('gon')) len -= 45;
    if (o.id === '1701') {
      g += trichome(pathFor('enr', R, 120, 92, 150), o, R);
      g += trichome(densify([[230, 80], [300, 55], [345, 62]]), o, R, { epi: 3 });
    } else {
      const P = pathFor(fo, R, x0, y0, len);
      g += trichome(P, o, R);
      if ((o.ot || []).includes('hac') || o.id === 'mic') {
        g += trichome(pathFor(fo, R, x0 + 6, y0 + (fo === 'enr' ? 26 : 14), len - 30), o, R, { noGon: 1 });
        if (o.id !== 'mic') g += trichome(pathFor(fo, R, x0 + 12, y0 - 12, len - 50), o, R, { noGon: 1 });
      }
      if (o.ra && spec(o.ra).t[0] === 'fal') {
        const L = arcLen(P), [x, y, a] = at(P, L, L[L.length - 1] * 0.45), b = a - 0.55;
        const w = Math.max(3.2, ((o.d[0] + o.d[1]) / 2) * 5);
        const sx = x + Math.cos(a - Math.PI / 2) * (w / 2 + 3), sy = y + Math.sin(a - Math.PI / 2) * (w / 2 + 3);
        g += trichome(densify([[sx, sy], [sx + Math.cos(b) * 120, sy + Math.sin(b) * 120]]), o, R, { noGon: 1 });
      }
      if (o.id === '803') {
        g += '<polygon points="250,150 262,142 270,152 258,160" fill="#fff" stroke="#7d8b98"/>';
        g += trichome(densify([[262, 150], [340, 150]]), o, R);
        g += trichome(densify([[256, 152], [200, 165]]), o, R);
      }
    }
  }
  return `<svg class="slide" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Esquema de ${o.n || 'filamento'}">${defs}<rect width="${W}" height="${H}" fill="#e9eef3"/>${g}</svg>`;
}

/** Ficha «de laboratorio» con valores por defecto, para la guía de morfología. */
export function fichaEjemplo(o) {
  return Object.assign({ id: 'x' + uid++, n: '', d: [1, 1], l: [100, 200], g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', fo: 'rec', lo: 'lib', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cf: 'rec', cl: [2, 2], mo: 'no', ot: [] }, o);
}

export function roseta() {
  const o = fichaEjemplo({ id: 'ros', d: [2, 2], cl: [3.5, 3.5] });
  const R = rng('ros');
  let g = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g += trichome(densify([[190 + Math.cos(a) * 6, 90 + Math.sin(a) * 6], [190 + Math.cos(a) * 85, 90 + Math.sin(a) * 70]]), o, R, { noGon: 1 });
  }
  return `<svg class="slide" viewBox="0 0 ${W} ${H}" width="100%"><rect width="${W}" height="${H}" fill="#e9eef3"/>${g}<circle cx="190" cy="90" r="6" fill="#a78550"/></svg>`;
}

/** Miniatura del resultado de una tinción (Gram / Neisser / azufre / vaina). */
export function tincionSvg(kind, val, big = false) {
  const wh = big ? 'width="110" height="36"' : 'width="80" height="26"';
  if (kind === 's') return `<svg viewBox="0 0 80 26" ${wh}><rect width="80" height="26" rx="5" fill="#3b4652"/><rect x="4" y="9" width="72" height="8" rx="2" fill="#8794a1"/>${[10, 24, 37, 52, 66].map((x) => `<circle cx="${x}" cy="13" r="2.6" fill="#ffe14d"/><circle cx="${x - 0.7}" cy="12.3" r=".8" fill="#fff"/>`).join('')}</svg>`;
  if (kind === 'v') return `<svg viewBox="0 0 80 26" ${wh}><rect width="80" height="26" rx="5" fill="#eef1f4"/><rect x="2" y="7" width="76" height="12" rx="6" fill="#f2bfd5"/>${[4, 14, 24, 48, 58, 68].map((x) => `<rect x="${x}" y="9" width="9" height="8" rx="1.5" fill="#4a1b78"/>`).join('')}</svg>`;
  const type = kind === 'g' ? 'g' : 'n';
  const gran = kind === 'ng';
  const v = gran ? '-' : val;
  const col = type === 'g' ? (v === '+' ? '#6b2fa3' : '#e0566f') : v === '+' ? '#2f3f9e' : '#c9a24f';
  let g = v === 'v' ? '<rect x="4" y="9" width="36" height="8" rx="4" fill="#6b2fa3"/><rect x="40" y="9" width="36" height="8" rx="4" fill="#e0566f"/>' : `<rect x="4" y="9" width="72" height="8" rx="4" fill="${col}"/>`;
  if (gran) for (let i = 0; i < 7; i++) g += `<circle cx="${10 + i * 10}" cy="13" r="2.2" fill="#14163a"/>`;
  return `<svg viewBox="0 0 80 26" ${wh}><rect width="80" height="26" rx="5" fill="${type === 'g' ? '#fbf3f6' : '#fbf7ea'}"/>${g}</svg>`;
}

/** Iconos esquemáticos de los grupos de microfauna. */
export function iconoMicrofauna(k, size = 56) {
  const st = 'stroke="#2c3e50" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const cil = (cx, cy, rx, ry, n) => { let s = ''; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; s += `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a) * 4}" y2="${y + Math.sin(a) * 4}"/>`; } return s; };
  let g = '';
  if (k === 'flag') g = `<ellipse cx="44" cy="44" rx="14" ry="9" fill="#cfe6d8"/><ellipse cx="44" cy="44" rx="14" ry="9" ${st}/><path d="M57 41 Q72 30 84 38 Q94 45 104 34" ${st}/><path d="M31 47 Q22 56 14 52" ${st}/><circle cx="46" cy="44" r="3" fill="#2c3e50"/>`;
  else if (k === 'ameba') g = `<path d="M30 40 Q28 24 44 26 Q52 14 62 26 Q80 22 78 38 Q92 46 76 54 Q70 66 54 58 Q40 68 34 56 Q18 52 30 40Z" fill="#e4dcf3"/><path d="M30 40 Q28 24 44 26 Q52 14 62 26 Q80 22 78 38 Q92 46 76 54 Q70 66 54 58 Q40 68 34 56 Q18 52 30 40Z" ${st}/><circle cx="54" cy="42" r="5" fill="#9b8ac4"/><circle cx="66" cy="48" r="2.5" ${st}/>`;
  else if (k === 'teca') g = `<path d="M28 50 Q28 18 60 18 Q92 18 92 50Z" fill="#f2dcae"/><path d="M28 50 Q28 18 60 18 Q92 18 92 50Z" ${st}/><path d="M50 50 Q46 62 40 66 M60 50 L60 68 M70 50 Q76 62 82 64" ${st}/>`;
  else if (k === 'swim') g = `<ellipse cx="60" cy="40" rx="30" ry="15" fill="#d6e7f6"/><g ${st}>${cil(60, 40, 30, 15, 28)}</g><ellipse cx="60" cy="40" rx="30" ry="15" ${st}/><path d="M38 36 Q46 44 40 50" ${st}/><ellipse cx="66" cy="40" rx="6" ry="4" fill="#7fa3c8"/>`;
  else if (k === 'crawl') g = `<ellipse cx="60" cy="38" rx="28" ry="16" fill="#f6e3cf"/><ellipse cx="60" cy="38" rx="28" ry="16" ${st}/><path d="M40 52 L36 62 M50 54 L48 64 M60 54 L60 65 M70 54 L72 64 M80 51 L85 60" ${st}/><path d="M38 32 Q50 24 62 30" ${st}/>`;
  else if (k === 'suct') g = `<circle cx="60" cy="30" r="14" fill="#f3d6dc"/><circle cx="60" cy="30" r="14" ${st}/>${[-70, -40, -10, 20, 200, 230, 250].map((a) => { const r = (a * Math.PI) / 180, x1 = 60 + Math.cos(r) * 14, y1 = 30 + Math.sin(r) * 14, x2 = 60 + Math.cos(r) * 26, y2 = 30 + Math.sin(r) * 26; return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${st}/><circle cx="${x2}" cy="${y2}" r="2" fill="#2c3e50"/>`; }).join('')}<line x1="60" y1="44" x2="60" y2="72" ${st}/>`;
  else if (k === 'vort') g = `<path d="M44 18 L76 18 Q72 40 60 44 Q48 40 44 18Z" fill="#dff0ee"/><path d="M44 18 L76 18 Q72 40 60 44 Q48 40 44 18Z" ${st}/><g ${st}>${[46, 51, 56, 61, 66, 71, 75].map((x) => `<line x1="${x}" y1="18" x2="${x - 1}" y2="12"/>`).join('')}</g><path d="M60 44 Q66 50 60 54 Q54 58 60 62 Q66 66 60 70 L60 74" ${st}/>`;
  else if (k === 'colon') g = `<path d="M60 74 L60 52 L42 36 M60 52 L78 36 M42 36 L34 26 M42 36 L50 26 M78 36 L70 26 M78 36 L86 26" ${st}/>${[[34, 26], [50, 26], [70, 26], [86, 26]].map(([x, y]) => `<path d="M${x - 6} ${y - 10} L${x + 6} ${y - 10} Q${x + 5} ${y - 1} ${x} ${y} Q${x - 5} ${y - 1} ${x - 6} ${y - 10}Z" fill="#dff0ee" ${st}/>`).join('')}`;
  else if (k === 'rot') g = `<path d="M48 22 Q60 30 72 22 L70 50 Q66 60 62 66 L58 66 Q54 60 50 50Z" fill="#f7efc9"/><path d="M48 22 Q60 30 72 22 L70 50 Q66 60 62 66 L58 66 Q54 60 50 50Z" ${st}/><circle cx="50" cy="18" r="6" ${st}/><circle cx="70" cy="18" r="6" ${st}/><g ${st}>${cil(50, 18, 6, 6, 10)}${cil(70, 18, 6, 6, 10)}</g><path d="M58 66 L55 74 M62 66 L65 74" ${st}/>`;
  else if (k === 'nem') g = '<path d="M14 50 Q30 20 50 40 T86 34 Q98 30 106 40" stroke="#2c3e50" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 50 Q30 20 50 40 T86 34 Q98 30 106 40" stroke="#efe3d3" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
  else if (k === 'oli') g = '<path d="M14 44 Q40 30 64 42 T108 40" stroke="#2c3e50" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M14 44 Q40 30 64 42 T108 40" stroke="#f1d0c4" stroke-width="9" fill="none" stroke-linecap="round"/>';
  else if (k === 'cyst') g = '<circle cx="60" cy="40" r="18" fill="#e7e2d8"/><circle cx="60" cy="40" r="18" stroke="#2c3e50" stroke-width="4" fill="none"/><circle cx="60" cy="40" r="10" fill="#bfb59f"/>';
  return `<svg viewBox="0 0 120 80" width="${size * 1.5}" height="${size}" style="background:#eef2f5;border-radius:8px;flex-shrink:0" aria-hidden="true">${g}</svg>`;
}
