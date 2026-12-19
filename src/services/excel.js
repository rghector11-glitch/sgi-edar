import {
  COLUMNAS, GRUPOS, COLBY, cabecera, FILA_CABECERA, FILA_DATOS, VERSION_PLANTILLA,
  ALIAS_ANTIGUOS, ALIAS_REACTOR_ANTIGUO,
} from '../models/importacion/plantilla.js';

/**
 * Plantilla Excel de datos diarios: generación y lectura.
 * La librería (exceljs) solo se descarga cuando hace falta.
 * Funciona en el navegador y en Node (para generar plantillas desde un script).
 */
async function excelLib() {
  const m = await import('exceljs');
  return m.default || m;
}

const COLOR = { tinta: 'FF152132', gris: 'FF7B889A', suave: 'FFF4F6F9', linea: 'FFD4DCE6', marca: 'FF0E9F8E', blanco: 'FFFFFFFF' };
const borde = { style: 'thin', color: { argb: COLOR.linea } };
const BORDES = { top: borde, left: borde, bottom: borde, right: borde };
const colLetra = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

/**
 * Genera la plantilla: hoja de instrucciones + una hoja por línea.
 * @param {{id:string, nombre:string}[]} lineas
 * @param {{instalacion?:string, anio?:number, desde?:string, dias?:number}} opt
 * @returns {Promise<ArrayBuffer>}
 */
export async function generarPlantilla(lineas, opt = {}) {
  const ExcelJS = await excelLib();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SGI EDAR';
  wb.created = new Date();
  const anio = opt.anio || new Date().getFullYear();

  hojaInstrucciones(wb, lineas, opt.instalacion);
  for (const l of lineas) hojaLinea(wb, l, anio, opt.instalacion);
  wb.views = [{ activeTab: lineas.length ? 1 : 0 }];
  return wb.xlsx.writeBuffer();
}

function hojaInstrucciones(wb, lineas, instalacion) {
  const ws = wb.addWorksheet('Instrucciones', {
    properties: { tabColor: { argb: COLOR.marca } }, views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [{ width: 3 }, { width: 30 }, { width: 14 }, { width: 70 }];
  const t = ws.getCell('B2');
  t.value = 'Plantilla de datos diarios';
  t.font = { size: 18, bold: true, color: { argb: COLOR.tinta } };
  ws.getCell('B3').value = `${instalacion || 'SGI EDAR'} · ${VERSION_PLANTILLA}`;
  ws.getCell('B3').font = { color: { argb: COLOR.gris } };

  const pasos = [
    'Rellena una fila por día en la hoja de cada línea (las fechas del año ya están puestas).',
    'Deja en blanco lo que no tengas: las celdas vacías no borran datos ya guardados en la aplicación.',
    'Usa números sin texto: 1250 o 1250,5. No cambies los títulos de las columnas ni el nombre de las hojas.',
    'En la aplicación: Carga de datos → selecciona este archivo → revisa la vista previa → «Cargar y repartir datos».',
    'Puedes volver a cargar el mismo archivo cuando añadas días: solo se actualiza lo que haya cambiado.',
  ];
  let r = 5;
  ws.getCell(`B${r}`).value = 'Cómo se usa';
  ws.getCell(`B${r}`).font = { bold: true, size: 12, color: { argb: COLOR.marca } };
  pasos.forEach((p, i) => {
    r++;
    ws.mergeCells(`B${r}:D${r}`);
    ws.getCell(`B${r}`).value = `${i + 1}.  ${p}`;
    ws.getCell(`B${r}`).alignment = { wrapText: true, vertical: 'top' };
    ws.getRow(r).height = 20;
  });

  r += 2;
  ws.getCell(`B${r}`).value = 'Líneas incluidas';
  ws.getCell(`B${r}`).font = { bold: true, size: 12, color: { argb: COLOR.marca } };
  for (const l of lineas) {
    r++;
    ws.getCell(`B${r}`).value = l.nombre;
    ws.getCell(`C${r}`).value = `código: ${l.id}`;
    ws.getCell(`C${r}`).font = { color: { argb: COLOR.gris } };
  }

  r += 2;
  ws.getCell(`B${r}`).value = 'Qué hace la aplicación con cada dato';
  ws.getCell(`B${r}`).font = { bold: true, size: 12, color: { argb: COLOR.marca } };
  r++;
  ['Columna', 'Unidad', 'Dónde se usa'].forEach((h, i) => {
    const c = ws.getCell(r, i + 2);
    c.value = h;
    c.font = { bold: true, color: { argb: COLOR.blanco } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.tinta } };
    c.border = BORDES;
  });
  const destino = (c) => {
    const d = [];
    if (c.a) d.push(c.a.startsWith('entrada') || c.a.startsWith('salida') ? 'Control de calidad (RD 509/1996) y SMS diario' : c.a.startsWith('extra') ? 'Control de calidad y SMS diario' : 'Control de calidad, panel y SMS diario');
    if (c.e) d.push(c.e.startsWith('reactor') ? 'Reactor biológico (edad de fango, F/M, purgas)' : c.e === 'consumoKwh' ? 'Energía (ISO 50001)' : c.e === 'observaciones' ? 'Parte diario de explotación' : c.e.startsWith('fangos') ? 'Línea de fangos (sala de control)' : 'Parte diario y caudales');
    return [...new Set(d)].join(' · ');
  };
  for (const c of COLUMNAS.filter((x) => x.k !== 'fecha')) {
    r++;
    [c.cab, c.u || '', destino(c)].forEach((v, i) => {
      const cell = ws.getCell(r, i + 2);
      cell.value = v;
      cell.border = BORDES;
      cell.alignment = { wrapText: true, vertical: 'top' };
    });
    if (c.gL) ws.getCell(r, 3).value = 'mg/L (o g/L)';
  }
  r += 2;
  ws.mergeCells(`B${r}:D${r}`);
  ws.getCell(`B${r}`).value = 'Los SS del reactor y de la recirculación se pueden poner en mg/L (3500) o en g/L (3,5): la aplicación lo detecta. Si un valor sale fuera de lo habitual, la vista previa lo avisa antes de cargar.';
  ws.getCell(`B${r}`).alignment = { wrapText: true };
  ws.getCell(`B${r}`).font = { italic: true, color: { argb: COLOR.gris } };
  ws.getRow(r).height = 32;
}

function hojaLinea(wb, linea, anio, instalacion) {
  const nombre = nombreHoja(linea.nombre);
  const grupo = Object.fromEntries(GRUPOS.map((g) => [g.id, g]));
  const ws = wb.addWorksheet(nombre, {
    properties: { tabColor: { argb: 'FF2F6FD0' } },
    views: [{ state: 'frozen', xSplit: 1, ySplit: FILA_CABECERA }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${FILA_CABECERA - 1}:${FILA_CABECERA}` },
  });
  ws.columns = COLUMNAS.map((c) => ({ key: c.k, width: c.ancho || Math.max(11, cabecera(c).length * 0.95 + 2) }));
  const nCol = COLUMNAS.length;
  const ultima = colLetra(nCol);

  // Fila 1: título · Fila 2: instrucciones y código de línea
  ws.mergeCells(`A1:${colLetra(nCol - 1)}1`);
  ws.getCell('A1').value = `Datos diarios · ${linea.nombre}${instalacion ? ' · ' + instalacion : ''}`;
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: COLOR.tinta } };
  ws.mergeCells(`A2:${colLetra(nCol - 1)}2`);
  ws.getCell('A2').value = 'Una fila por día. Deja en blanco lo que no tengas. No cambies los títulos de las columnas.';
  ws.getCell('A2').font = { italic: true, color: { argb: COLOR.gris } };
  ws.getCell(`${ultima}2`).value = `código: ${linea.id}`;
  ws.getCell(`${ultima}2`).font = { size: 8, color: { argb: COLOR.gris } };
  ws.getCell(`${ultima}1`).value = VERSION_PLANTILLA;
  ws.getCell(`${ultima}1`).font = { size: 8, color: { argb: COLOR.gris } };

  // Fila 3: bandas de grupo
  let i = 0;
  while (i < nCol) {
    const g = COLUMNAS[i].grupo;
    let j = i;
    while (j + 1 < nCol && COLUMNAS[j + 1].grupo === g) j++;
    if (j > i) ws.mergeCells(3, i + 1, 3, j + 1);
    const c = ws.getCell(3, i + 1);
    c.value = grupo[g].titulo;
    c.font = { bold: true, size: 9, color: { argb: COLOR.blanco } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let k = i; k <= j; k++) ws.getCell(3, k + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: grupo[g].color } };
    i = j + 1;
  }

  // Fila 4: cabeceras
  const fc = ws.getRow(FILA_CABECERA);
  COLUMNAS.forEach((c, idx) => {
    const cell = fc.getCell(idx + 1);
    cell.value = cabecera(c);
    cell.font = { bold: true, size: 10, color: { argb: COLOR.tinta } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF4' } };
    cell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
    cell.border = BORDES;
  });
  fc.height = 34;

  // Filas de datos: todas las fechas del año
  const ini = Date.UTC(anio, 0, 1);
  const dias = (Date.UTC(anio + 1, 0, 1) - ini) / 864e5;
  for (let d = 0; d < dias; d++) {
    const row = ws.getRow(FILA_DATOS + d);
    const f = new Date(ini + d * 864e5);
    row.getCell(1).value = f;
    row.getCell(1).numFmt = 'dd/mm/yyyy';
    row.getCell(1).font = { bold: true };
    const finde = [0, 6].includes(f.getUTCDay());
    COLUMNAS.forEach((c, idx) => {
      const cell = row.getCell(idx + 1);
      cell.border = BORDES;
      if (finde) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.suave } };
      if (idx > 0 && c.tipo !== 'texto') cell.numFmt = '#,##0.##';
    });
  }
  // Validación: números ≥ 0 (aviso, no bloqueo)
  const fin = FILA_DATOS + dias - 1;
  COLUMNAS.forEach((c, idx) => {
    if (c.k === 'fecha' || c.tipo === 'texto') return;
    const L = colLetra(idx + 1);
    ws.dataValidations.add(`${L}${FILA_DATOS}:${L}${fin}`, {
      type: 'decimal', operator: 'between', allowBlank: true, showErrorMessage: true, errorStyle: 'warning',
      formulae: [c.min ?? 0, c.max ?? 1e9], errorTitle: 'Valor fuera de lo habitual',
      error: `${cabecera(c)}: revisa el valor (rango habitual ${c.min ?? 0}–${c.max ?? '∞'}).`,
    });
  });
  ws.autoFilter = { from: { row: FILA_CABECERA, column: 1 }, to: { row: FILA_CABECERA, column: nCol } };
}

/** Excel limita los nombres de hoja a 31 caracteres y sin \/?*[]: */
export function nombreHoja(s) {
  return String(s || 'Línea').replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
}

/* ═════════════════════════ Lectura ═════════════════════════ */

export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/₅/g, '5').replace(/\(.*?\)/g, ' ').replace(/[\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Valor «plano» de una celda de exceljs (fórmulas, texto enriquecido, hipervínculos…). */
function plano(v) {
  if (v == null) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if ('result' in v) return plano(v.result);
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if ('text' in v) return v.text;
    if (v.error) return null;
  }
  return v;
}

/** Número desde celda: admite 1250 · "1.250,5" · "1,250.5" · "1250,5" */
export function aNumero(v) {
  v = plano(v);
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\s/g, '');
  if (!s || /^[-—–]$/.test(s)) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** Fecha desde celda → 'AAAA-MM-DD' (Date de Excel, serial, dd/mm/aaaa, aaaa-mm-dd). */
export function aFecha(v) {
  v = plano(v);
  if (v == null || v === '') return null;
  const z = (n) => String(n).padStart(2, '0');
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    // exceljs devuelve las fechas a medianoche UTC
    return `${v.getUTCFullYear()}-${z(v.getUTCMonth() + 1)}-${z(v.getUTCDate())}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${z(m[2])}-${z(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${z(m[2])}-${z(m[1])}`; }
  return null;
}

/**
 * Lee un libro y devuelve sus hojas de datos ya interpretadas.
 * @param {ArrayBuffer} buffer
 * @returns {Promise<{formato:'plantilla'|'antigua'|'desconocido', hojas:Hoja[]}>}
 *  Hoja = { nombre, codigo, columnas:string[], filas:{fila, fecha, v:{}}[], avisos:string[], sinFecha:number }
 */
export async function leerLibro(buffer) {
  const ExcelJS = await excelLib();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const hojas = [];
  let formato = 'desconocido';

  for (const ws of wb.worksheets) {
    if (/^instruc/i.test(ws.name) || ws.state === 'hidden' || ws.state === 'veryHidden') continue;
    const cab = buscarCabecera(ws);
    if (!cab) continue;
    const textos = cab.celdas.map((c) => norm(c.texto));

    // ¿Plantilla antigua unificada? (cabeceras con sufijo edari / edaru)
    const conSufijo = textos.map((t) => (t.match(/\b(edar[a-z])$/) || [])[1]).filter(Boolean);
    const sufijos = [...new Set(conSufijo)];
    const mapaNuevo = mapearNuevo(cab.celdas);
    if (sufijos.length && conSufijo.length >= 3 && conSufijo.length >= Object.keys(mapaNuevo).length) {
      formato = 'antigua';
      hojas.push(...leerAntigua(ws, cab, sufijos));
      continue;
    }
    if (Object.keys(mapaNuevo).length < 2) continue;
    formato = formato === 'desconocido' ? 'plantilla' : formato;
    hojas.push(leerFilas(ws, cab.fila, mapaNuevo, { nombre: ws.name, codigo: buscarCodigo(ws) }));
  }
  return { formato, hojas };
}

function buscarCabecera(ws) {
  for (let r = 1; r <= Math.min(12, ws.rowCount); r++) {
    const celdas = [];
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, col) => {
      const t = plano(cell.value);
      if (t != null && typeof t !== 'object') celdas.push({ col, texto: String(t) });
    });
    if (celdas.some((c) => /^fecha\b/.test(norm(c.texto))) && celdas.length >= 3) return { fila: r, celdas };
  }
  return null;
}

function buscarCodigo(ws) {
  for (let r = 1; r <= 3; r++) {
    let cod = null;
    ws.getRow(r).eachCell((cell) => {
      const m = String(plano(cell.value) ?? '').match(/c[oó]digo:\s*([\w-]+)/i);
      if (m) cod = m[1];
    });
    if (cod) return cod;
  }
  return null;
}

function mapearNuevo(celdas) {
  const porTexto = new Map(COLUMNAS.flatMap((c) => [[norm(c.cab), c.k], ...(c.alias || []).map((a) => [norm(a), c.k])]));
  const mapa = {};
  for (const { col, texto } of celdas) {
    const k = porTexto.get(norm(texto));
    if (k && !Object.values(mapa).includes(k)) mapa[col] = k;
  }
  return mapa;
}

function leerAntigua(ws, cab, sufijos) {
  // Una «hoja virtual» por sufijo (EDARi, EDARu…). El bloque de reactor sin sufijo va a la primera.
  const out = [];
  sufijos.forEach((suf, idx) => {
    const mapa = {};
    for (const { col, texto } of cab.celdas) {
      const t = norm(texto);
      if (/^fecha\b/.test(t)) { mapa[col] = 'fecha'; continue; }
      if (t.endsWith(' ' + suf)) {
        const base = t.slice(0, -suf.length - 1).trim();
        const hit = ALIAS_ANTIGUOS.find(([, al]) => al.some((a) => base === a || base.startsWith(a + ' ')));
        if (hit) mapa[col] = hit[0];
      } else if (idx === 0 && !/\bedar[a-z]$/.test(t)) {
        const hit = ALIAS_REACTOR_ANTIGUO.find(([, al]) => al.some((a) => t === a || t.startsWith(a)));
        if (hit && !Object.values(mapa).includes(hit[0])) mapa[col] = hit[0];
      }
    }
    const nombre = suf.replace(/^edar/, 'EDAR');
    out.push(leerFilas(ws, cab.fila, mapa, { nombre, codigo: null, antigua: true }));
  });
  return out;
}

const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function leerFilas(ws, filaCab, mapa, meta) {
  const hoja = { nombre: meta.nombre, codigo: meta.codigo, antigua: !!meta.antigua, columnas: [...new Set(Object.values(mapa))].filter((k) => k !== 'fecha'), filas: [], avisos: [], sinFecha: 0 };
  const colFecha = Number(Object.keys(mapa).find((c) => mapa[c] === 'fecha'));
  if (!colFecha) { hoja.avisos.push('No se encuentra la columna «Fecha».'); return hoja; }
  const vistas = new Set();
  for (let r = filaCab + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const v = {};
    let hay = false;
    for (const [col, k] of Object.entries(mapa)) {
      if (k === 'fecha') continue;
      const raw = row.getCell(Number(col)).value;
      if (COLBY[k].tipo === 'texto') {
        const t = plano(raw);
        if (t != null && String(t).trim()) { v[k] = String(t).trim(); hay = true; }
        continue;
      }
      const n = aNumero(raw);
      if (n == null) continue;
      if (Number.isNaN(n)) { hoja.avisos.push(`Fila ${r}: «${plano(raw)}» no es un número (${COLBY[k].cab}). Se ignora.`); continue; }
      v[k] = n;
      hay = true;
    }
    if (!hay) continue;
    // Fila de plantilla sin rellenar: todo a 0 (p. ej. fórmulas de días que aún no han llegado)
    if (Object.values(v).every((x) => x === 0)) continue;
    const fecha = aFecha(row.getCell(colFecha).value);
    if (!fecha) { hoja.sinFecha++; hoja.avisos.push(`Fila ${r}: tiene datos pero no una fecha válida. Se ignora.`); continue; }
    if (fecha > hoyIso()) { hoja.futuras = (hoja.futuras || 0) + 1; continue; }
    if (vistas.has(fecha)) hoja.avisos.push(`Fila ${r}: la fecha ${fecha} está repetida; se usa la última.`);
    vistas.add(fecha);
    hoja.filas = hoja.filas.filter((f) => f.fecha !== fecha);
    hoja.filas.push({ fila: r, fecha, v });
  }
  hoja.filas.sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (hoja.futuras) hoja.avisos.push(`${hoja.futuras} fila(s) con fecha posterior a hoy. Se ignoran.`);
  return hoja;
}
