/**
 * Descripción macroscópica: licor mezcla (ensayo V30) y espumas.
 * Los campos de texto admiten texto libre; las opciones son sugerencias.
 */
export const MA_SECS = [
  { id: 'lm', t: 'Licor mezcla', sub: 'Características de la V30', fotoLbl: 'Foto de la probeta (V30)', fields: [
    { k: 'olor', l: 'Olor', o: ['Olor habitual', 'Olor a tierra húmeda', 'Olor séptico', 'Olor a sulfhídrico (huevos podridos)', 'Olor químico / disolvente'] },
    { k: 'color', l: 'Color', o: ['Posee color marrón', 'Marrón claro', 'Marrón oscuro', 'Gris', 'Negro', 'Amarillento'] },
    { k: 'grasas', l: 'Presencia de grasas', o: ['No se observan', 'Escasas', 'Abundantes'] },
    { k: 'reflote', l: 'Reflote', o: ['No se observa', 'Ligero reflote de flóculos', 'Reflote abundante (posible desnitrificación)'] },
    { k: 'clarif', l: 'Clarificado', o: ['Transparente', 'Con algunos flóculos en suspensión', 'Con numerosos flóculos en suspensión', 'Turbio'] },
    { k: 'vsed', l: 'Velocidad de sedimentación', o: ['Muy rápida', 'Rápida', 'Normal', 'Lenta', 'Muy lenta', 'No sedimenta'] },
    { k: 'bioag', l: 'Bioagregación', o: ['Flóculos pequeños', 'Flóculos medianos', 'Flóculos grandes', 'Flóculos dispersos (pin-point)', 'Flóculos esponjosos'] },
    { k: 'cond', l: 'Conductividad', u: 'µS/cm', num: 1, step: '1' },
    { k: 'ph', l: 'pH', num: 1, step: '0.01' },
    { k: 'dil', l: 'Dilución', o: ['Sin diluir', '1:2', '1:3', '1:4'] },
    { k: 'v5', l: 'V5', u: 'ml', num: 1, step: '1' },
    { k: 'v30', l: 'V30', u: 'ml', num: 1, step: '1' },
  ] },
  { id: 'esp', t: 'Espumas en probeta y reactores', sub: 'Si hay espumas, describe estos parámetros', fotoLbl: 'Fotos de probeta y reactores', fields: [
    { k: 'espProb', l: 'Espumas en probeta', o: ['No se observan', 'Escasas', 'Abundantes'] },
    { k: 'grasProb', l: 'Grasas en probeta', o: ['No presenta', 'Escasas', 'Abundantes'] },
    { k: 'turb', l: 'Turbidez', o: ['Baja', 'Media', 'Alta', 'Media, causada por flóculos diminutos en suspensión'] },
    { k: 'espReac', l: 'Espumas en la superficie de los reactores', o: ['No se observan espumas en la superficie de los reactores', 'Espuma blanca ligera', 'Espuma blanca abundante', 'Espuma marrón ligera', 'Espuma marrón espesa y estable', 'Espuma oscura / negra'] },
  ] },
];
export const MA_FIELDS = MA_SECS.flatMap((s) => s.fields);

export function factorDilucion(d) {
  const x = String(d || '').match(/1\s*:\s*(\d+)/);
  return x ? +x[1] : 1;
}

/** IVF (ml/g) = V30 (ml/l) × factor de dilución × 1000 / SST (mg/l) */
export function ivfDesdeV30(macro, sst) {
  const v30 = Number(macro?.v30);
  if (!Number.isFinite(v30) || !sst) return null;
  return Math.round((v30 * factorDilucion(macro.dil) * 1000) / sst);
}

export function nMacro(f = {}) {
  return MA_FIELDS.filter((F) => f[F.k] != null && f[F.k] !== '').length;
}
