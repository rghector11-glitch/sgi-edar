import { TIPOS_REGISTRO, RESULTADOS, magnitud } from './criterios.js';

const C = { marca: 'FF0E9F8E', blanco: 'FFFFFFFF', suave: 'FFF4F6F9', linea: 'FFD4DCE6', ok: 'FFE6F5EE', okT: 'FF1E7A4C', warn: 'FFFDF3E0', warnT: 'FF9A5B00', bad: 'FFFDE8E8', badT: 'FFB3261E' };
const b = { style: 'thin', color: { argb: C.linea } };
const BORDES = { top: b, left: b, bottom: b, right: b };
const ESTILO = { ok: [C.ok, C.okT], warn: [C.warn, C.warnT], bad: [C.bad, C.badT], mute: [C.suave, 'FF46566B'] };

/** Libro Excel con Instrumentos, Registros, Vencimientos y Criterios. Devuelve un ArrayBuffer. */
export async function libroCalibraciones({ instalacion, ambitoNombre, nombreAmbito, instrumentos, registros, umbrales, fecha }) {
  const m = await import('exceljs');
  const ExcelJS = m.default || m;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SGI EDAR';

  const hoja = (nombre, titulo, cols, filas, estilo) => {
    const ws = wb.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 4 }] });
    ws.columns = cols.map((c) => ({ width: c.w }));
    ws.mergeCells(1, 1, 1, cols.length);
    ws.getCell(1, 1).value = titulo;
    ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF152132' } };
    ws.mergeCells(2, 1, 2, cols.length);
    ws.getCell(2, 1).value = `${instalacion || 'EDAR'} · ${ambitoNombre} · generado el ${fecha}`;
    ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: 'FF7B889A' } };
    const h = ws.getRow(4);
    cols.forEach((c, i) => {
      const cell = h.getCell(i + 1);
      cell.value = c.t;
      cell.font = { bold: true, color: { argb: C.blanco }, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.marca } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = BORDES;
    });
    h.height = 28;
    filas.forEach((f, ri) => {
      const row = ws.getRow(5 + ri);
      f.forEach((v, ci) => {
        const cell = row.getCell(ci + 1);
        cell.value = v ?? '';
        cell.border = BORDES;
        cell.font = { size: 10 };
        if (ri % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.suave } };
        if (typeof v === 'number') cell.alignment = { horizontal: 'right' };
      });
      const st = estilo?.(ri);
      if (st) st.forEach(([ci, k]) => { if (!ESTILO[k]) return; const cell = row.getCell(ci + 1); cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ESTILO[k][0] } }; cell.font = { bold: true, size: 10, color: { argb: ESTILO[k][1] } }; });
    });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + filas.length, column: cols.length } };
    return ws;
  };

  hoja('Instrumentos', 'Instrumentos de medición', [
    { t: 'TAG', w: 14 }, { t: 'Descripción', w: 30 }, { t: 'Magnitud', w: 20 }, { t: 'Unidad', w: 10 }, { t: 'Ámbito', w: 14 }, { t: 'Ubicación', w: 18 },
    { t: 'Fabricante / modelo', w: 22 }, { t: 'Nº serie', w: 14 }, { t: 'Rango', w: 14 }, { t: 'Frecuencia (d)', w: 11 }, { t: 'Umbral apto %', w: 11 },
    { t: 'Último registro', w: 13 }, { t: 'Próxima revisión', w: 13 }, { t: 'Días', w: 8 }, { t: 'Estado', w: 18 },
  ], instrumentos.map((i) => [i.tag, i.descripcion, magnitud(i.magnitud).t, i.unidad, nombreAmbito(i.ambito), i.ubicacion, i.modelo, i.nSerie, i.rango, i.frecuencia,
    i.desvMax ?? `${umbrales.ok} (global)`, i.est.ultimo?.fecha || 'Sin registros', i.est.proxima || '—', i.est.dias ?? '—', i.activo === false ? 'Baja' : i.est.venc.texto]),
  (ri) => [[14, instrumentos[ri].activo === false ? 'mute' : instrumentos[ri].est.venc.clase]]);

  const maxP = Math.max(1, ...registros.map((r) => (r.puntos || []).length));
  const colsP = [];
  for (let k = 1; k <= maxP; k++) colsP.push({ t: `Patrón ${k}`, w: 10 }, { t: `Lectura ${k}`, w: 10 }, { t: `Desv. % ${k}`, w: 10 });
  hoja('Registros', 'Registros de calibración y verificación', [
    { t: 'Fecha', w: 12 }, { t: 'TAG', w: 14 }, { t: 'Ámbito', w: 14 }, { t: 'Tipo', w: 13 }, { t: 'Unidad', w: 10 }, ...colsP,
    { t: 'Desv. máx. %', w: 11 }, { t: 'Resultado', w: 11 }, { t: 'Ajuste realizado', w: 26 }, { t: 'Patrón / referencia', w: 24 }, { t: 'Lote', w: 12 }, { t: 'Técnico', w: 16 }, { t: 'Observaciones', w: 28 },
  ], registros.map((r) => {
    const ps = [];
    for (let k = 0; k < maxP; k++) { const p = r.puntos?.[k]; ps.push(p?.patron ?? '', p?.lectura ?? '', p?.desvPct ?? ''); }
    return [r.fecha, r.tag, nombreAmbito(r.ambito), TIPOS_REGISTRO[r.tipo]?.texto, r.unidad, ...ps, r.desvMaxPct ?? '', r.resultado ? RESULTADOS[r.resultado].texto : '', r.ajuste, r.referencia, r.lote, r.tecnico || r.creadoPor?.nombre, r.notas];
  }), (ri) => [[5 + maxP * 3 + 1, registros[ri].resultado]]);

  const venc = instrumentos.filter((i) => i.activo !== false).sort((a, c) => a.est.venc.orden - c.est.venc.orden || (a.est.dias ?? 0) - (c.est.dias ?? 0));
  hoja('Vencimientos', 'Estado de vencimientos', [
    { t: 'TAG', w: 14 }, { t: 'Descripción', w: 30 }, { t: 'Ámbito', w: 14 }, { t: 'Último registro', w: 14 }, { t: 'Próxima revisión', w: 14 }, { t: 'Días restantes', w: 12 }, { t: 'Estado', w: 18 },
  ], venc.map((i) => [i.tag, i.descripcion, nombreAmbito(i.ambito), i.est.ultimo?.fecha || 'Sin registros', i.est.proxima || '—', i.est.dias ?? '—', i.est.venc.texto]),
  (ri) => [[6, venc[ri].est.venc.clase]]);

  const ws = hoja('Criterios', 'Criterios de aceptación', [{ t: 'Resultado', w: 16 }, { t: 'Desviación', w: 22 }, { t: 'Actuación', w: 60 }], [
    ['Apto', `≤ ${umbrales.ok} %`, RESULTADOS.ok.largo], ['Atención', `> ${umbrales.ok} % y ≤ ${umbrales.warn} %`, RESULTADOS.warn.largo], ['No apto', `> ${umbrales.warn} %`, RESULTADOS.bad.largo],
  ], (ri) => [[0, ['ok', 'warn', 'bad'][ri]]]);
  ws.getCell('A9').value = 'Desviación = lectura − patrón · Desviación % = desviación / |patrón| × 100 (se evalúa el valor absoluto; con varios puntos, el peor).';
  ws.getCell('A10').value = 'Umbral propio del instrumento: apto ≤ valor; atención hasta 2,5 × valor; no apto por encima.';

  return wb.xlsx.writeBuffer();
}
