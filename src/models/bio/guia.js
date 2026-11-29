/** Contenido de consulta: clave dicotómica, tinciones, umbrales y recuento de filamentos. */

/* ── Clave dicotómica: [texto, aclaración, destino] · destino '=id' es resultado ── */
export const CLAVE = {
  n1: { q: '¿Presenta ramificaciones?', o: [['Verdaderas', 'Continuidad citoplasmática entre ramas', 'nver'], ['Falsas', 'La 1ª célula de la rama se adhiere al lateral de otro filamento. «Ramas de árbol»', '=sph'], ['No', '', 'n2']] },
  nver: { q: '¿Diámetro y longitud del filamento?', o: [['Grueso, 3–8 µm, muy largo', 'Septos, pared gruesa, orgánulos. Gram −', '=hon'], ['≈1 µm, corto (10–100 µm), micelial', 'Sin septos visibles. Gram +. Espumas marrones', '=noc'], ['1,0–1,4 µm, enrollado, intraflocular', 'Septos con constricciones, Neisser +. Ramificación muy rara', '=nl2']] },
  n2: { q: '¿Es móvil? (descarta corrientes por evaporación)', o: [['Sí, por deslizamiento', '', 'nmov'], ['Sí, por flexión', 'Corto (20–100 µm), ≈1 µm, una constricción central', '=fle'], ['No', '', 'n3']] },
  nmov: { q: '¿Grosor y contenido celular?', o: [['1–3 µm con gránulos de azufre esféricos', 'Células rectangulares, septos sin constricción', '=beg'], ['2–5 µm, tono verde-azulado, sin gránulos', 'Septos y constricciones. Células cuadradas o en tonel', '=cya']] },
  n3: { q: '¿Gránulos de azufre (in situ o tras el test S)?', o: [['Sí, esféricos', 'Amarillos y brillantes en contraste de fases', 'ns'], ['Sí, cuadrados/rectangulares, siempre in situ', 'El test S no modifica su aspecto', '=914'], ['No', '', 'n4']] },
  ns: { q: '¿Presenta vaina?', o: [['Sí (difícil de ver)', 'Células rectangulares, septos sin constricción, rosetas y gonidios', 'nsv'], ['No', 'La pared persiste tras la lisis con marcas de septos. Células en tonel. Base gruesa → ápice fino con gonidios', '=21N']] },
  nsv: { q: '¿Diámetro del tricoma?', o: [['1,4–2,5 µm', 'Células 1,4–2,5 × 3–5 µm', '=th1'], ['0,8–1,4 µm', 'Células 0,8–1,4 × 1–2 µm. Hasta 800 µm de largo', '=th2']] },
  n4: { q: '¿Es una cadena irregular de células (sin tricoma rígido)?', o: [['Sí', '', 'nch'], ['No, tricoma definido', '', 'n5']] },
  nch: { q: '¿Gram y forma de las células?', o: [['Gram +, cocos 0,7–0,8 µm', 'Gránulos Neisser −', '=str'], ['Gram −, cocos/cocobacilos 0,8–1,5 µm', 'Gránulos Neisser +. El eje celular cambia a lo largo de la cadena', '=1863'], ['Bacilos 0,8–1 × 2–4 µm, Gram ±', 'Gránulos Neisser −. Libre cerca del flóculo', '=bac']] },
  n5: { q: 'Tinción de Neisser: ¿el tricoma se tiñe (azul-violeta)?', o: [['Sí, Neisser + en todo el tricoma', '', 'nnp'], ['No (amarillo-marrón)', '', 'n6']] },
  nnp: { q: '¿Gram y diámetro?', o: [['Gram −, corto (<100 µm), 0,8–1 µm, dentro del flóculo', 'Solo destaca con Neisser', '=092'], ['Gram +, 0,6–0,8 µm, septos difíciles', 'Células ovales si se ven. Sin PHB', '=nl1'], ['1,0–1,4 µm, septos con constricciones', 'Células ovales o discoidales. Gram variable', '=nl2'], ['1,6–2,0 µm, constricciones pronunciadas', 'Células esféricas, ovales o discoidales', '=nl3']] },
  n6: { q: 'Tinción de Gram', o: [['Positivo o variable', '', 'ngp'], ['Negativo', '', 'n7']] },
  ngp: { q: '¿Forma y estructura?', o: [['Enrollado, sin septos, 0,6–0,8 µm', 'Abundantes gránulos Neisser + (marrón oscuro). Marañas con bucles', '=mic'], ['Recto, con vaina y epifitos, 1,2–1,6 µm', 'Células cuadradas o rectangulares, 100–500 µm', '=041'], ['Recto, con vaina y epifitos, 0,5–1,0 µm', 'Células cuadradas, 50–150 µm', '=675']] },
  n7: { q: '¿Presenta vaina?', o: [['Sí', '', 'nv'], ['No', '', 'n8']] },
  nv: { q: '¿Diámetro y septos?', o: [['Muy fino, 0,3–0,5 µm, sin septos', 'Recto o torcido, radiando del flóculo o en haces', '=hal'], ['0,7–1,0 µm, septos con constricciones', 'Células bacilares, enrollado en el flóculo, epifitos variables', '=1701'], ['0,6–0,8 µm, corto (20–150 µm), sin septos claros', 'Sale del flóculo', '=1702'], ['0,5–0,8 µm, largo (200–400 µm), en haces', 'Epifitos escasos y perpendiculares', '=1851']] },
  n8: { q: '¿Septos celulares visibles?', o: [['No', 'Fino 0,4–0,7 µm, curvado o enrollado, libre o en haces (si es Gram +, revisa Microthrix)', '=581'], ['Sí', '', 'n8b']] },
  n8b: { q: '¿Constricciones en los septos?', o: [['Sí', '', 'n8c'], ['No', '', 'n8d']] },
  n8c: { q: '¿Diámetro y forma celular?', o: [['0,3–0,5 µm, células 0,5–0,7 µm', 'Torcido o enrollado, libre, corto', '=211'], ['≈0,8 µm, células bacilares 2–4 µm', 'Aspecto de «cadena de células» en el borde del flóculo', '=411']] },
  n8d: { q: '¿Aspecto en contraste de fases?', o: [['Transparente, 0,8–1,4 µm, largo (100–500 µm)', 'Células 1,5–4 µm, sale del flóculo, madejas', '=961'], ['Transparente, 0,6–0,8 µm, corto (20–80 µm)', 'Células 1–2 µm', '=1852'], ['≈0,8 µm, gránulos oscuros en los septos', 'Libre, a veces unido a partículas refringentes', '=803']] },
};

/* ── Tinciones (Anexo I): reactivos [nombre, preparación, color], pasos [texto, segundos, color] ── */
export const TINCIONES = [
  { t: 'Tinción de Gram', obj: 'Separa los filamentos por la estructura de la pared celular: Gram + (violeta-azul) y Gram − (rojo-rosa).',
    reag: [['Solución 1 · Cristal violeta', 'a) 2 g de cristal violeta + 20 ml de etanol 96%. b) 0,8 g de oxalato amónico + 80 ml de agua destilada. Guarda a y b por separado y mézclalas justo antes de usar.', '#6b2fa3'], ['Solución 2 · Lugol', '0,5 g de yodo + 1 g de yoduro potásico + 150 ml de agua destilada', '#8a5a1e'], ['Solución 3 · Safranina', '10 ml de safranina O al 2,5% en etanol 96% + 100 ml de agua destilada', '#e0566f']],
    steps: [['Extender 1–2 gotas de muestra en el porta y dejar secar al aire', 0, '#c9b48a'], ['Teñir con la solución 1 (cristal violeta)', 60, '#6b2fa3'], ['Lavar ligeramente con agua destilada', 0, '#bfe6ff'], ['Teñir con la solución 2 (lugol)', 60, '#8a5a1e'], ['Lavar bien con agua destilada', 0, '#bfe6ff'], ['Decolorar con etanol 96% sin pasarse', 0, '#d9dde2'], ['Teñir con la solución 3 (safranina)', 60, '#e0566f'], ['Lavar bien con agua destilada y dejar secar', 0, '#bfe6ff'], ['Observar a 1.000x en campo claro (inmersión)', 0, '#ffffff']],
    res: [['g', '+', 'Gram + : azul-violeta'], ['g', '-', 'Gram − : rojo']],
    tip: 'El fallo más típico es decolorar de más con el alcohol y obtener falsos Gram −. Con filamentos de vaina gruesa (Thiothrix I) o cargados de azufre (Beggiatoa, 021N, 0914) puede salir un falso Gram +.' },
  { t: 'Tinción de Neisser', obj: 'Detecta gránulos intracelulares de polifosfato (Neisser +) y filamentos que se tiñen enteros (tricoma Neisser +).',
    reag: [['Solución 1 · Azul de metileno + cristal violeta', 'a) 0,1 g de azul de metileno + 5 ml de etanol 96% + 5 ml de ácido acético glacial + 100 ml de agua destilada. b) 3,3 ml de cristal violeta 1:10 en etanol 96% + 6,7 ml de etanol 96% + 100 ml de agua destilada. Mezcla 2 partes de a con 1 de b y prepárala cada mes.', '#2f3f9e'], ['Solución 2 · Bismarck Brown', '33,3 ml de Bismarck Brown al 1% (1 g en 100 ml) enrasados a 100 ml con agua destilada', '#b07a2c']],
    steps: [['Extender 1–2 gotas de muestra y dejar secar al aire', 0, '#c9b48a'], ['Teñir con la solución 1', 30, '#2f3f9e'], ['Lavar 1 segundo con agua destilada', 0, '#bfe6ff'], ['Teñir con la solución 2 (Bismarck Brown)', 60, '#b07a2c'], ['Lavar bien con agua destilada y dejar secar', 0, '#bfe6ff'], ['Observar a 1.000x en campo claro', 0, '#ffffff']],
    res: [['n', '+', 'Tricoma Neisser + : azul-violeta'], ['n', '-', 'Neisser − : amarillo-marrón'], ['ng', '+', 'Gránulos +: puntos azul oscuro sobre fondo marrón']],
    tip: 'Imprescindible para ver el Tipo 0092 dentro del flóculo y para separar Microthrix (gránulos +) de N. limicola I (tricoma +).' },
  { t: 'Test de azufre', obj: 'Pone de manifiesto si el filamento acumula azufre: Thiothrix I/II, Beggiatoa y 021N. Es un indicador de septicidad o sulfuros.',
    reag: [['Tiosulfato sódico al 1%', '1 g de tiosulfato sódico en 100 ml de agua destilada', '#e6d56a']],
    steps: [['Dejar sedimentar fango activo y poner 20 ml de sobrenadante en un Erlenmeyer de 100 ml', 0, '#c9b48a'], ['Añadir 1–2 ml de fango activo', 0, '#c9b48a'], ['Añadir 1 ml de tiosulfato sódico', 0, '#e6d56a'], ['Mantener en agitación a temperatura ambiente durante 12 h', 43200, '#d9dde2'], ['Observar a 1.000x en contraste de fases', 0, '#ffffff']],
    res: [['s', '+', 'Positivo: gránulos intracelulares amarillos y brillantes']],
    tip: 'Anota también los gránulos in situ, antes del test. El Tipo 0914 tiene gránulos cuadrados in situ que el test no modifica, así que cuenta como test negativo.' },
  { t: 'Tinción de vaina (cristal violeta)', obj: 'Confirma si hay vaina verdadera y la distingue del halo del contraste de fases o de la pared residual del 021N.',
    reag: [['Cristal violeta al 0,1%', '0,1 g de cristal violeta en 100 ml de agua destilada', '#6b2fa3']],
    steps: [['Mezclar en el porta 1 gota de cristal violeta con 1 gota de fango activo', 0, '#6b2fa3'], ['Poner el cubre y observar a 1.000x en contraste de fases', 0, '#ffffff']],
    res: [['v', '+', 'Células violeta oscuro y vaina rosa pálido']],
    tip: 'La vaina se ve mejor en los tramos donde faltan células. Si la «vaina» conserva las marcas de los septos, es pared celular (Tipo 021N).' },
];

export const UMBRALES = [
  ['Riesgo de bulking (IVF)', 'IVF > 150–200 ml/g'],
  ['Susceptibilidad de bulking (microscopía)', '> 200 m de filamento/ml'],
  ['Riesgo de espumas por nocardioformes', '≈ 50 m/ml'],
  ['Espumas biológicas', 'M. parvicella y nocardioformes (episodios graves). Tipo 1863 (leves).'],
  ['Mayor gravedad', 'Los filamentos más largos y robustos. Ejemplos: 021N (IVF > 500), S. natans (> 300) y M. parvicella (200–400).'],
  ['Filamentos de «turbidez»', '0211, 0411, 1852 y 1863. Apenas afectan a la decantación, pero dan crecimiento disperso y efluente turbio.'],
];

export const NOTA_CAUSAS = '* N. limicola II prolifera por septicidad cuando el sistema trabaja con carga másica baja. Referencias: OD alto ≥ 2 mg/l, OD bajo ≤ 0,3 mg/l. Nutrientes: DBO₅:N:P = 100:5:1. pH óptimo entre 6,5 y 8,5. Con edades de fango de 4 a 20 días siempre hay algún filamentoso que encuentra su nicho.';

/**
 * Recuento de filamentos (método de Salvadó, 1990): L = (Ni · A) / (H · Vm)
 * @returns {number|null} metros de filamento por ml
 */
export function longitudFilamentos({ intersecciones, campos, ladoMm, volUl, diamUm }) {
  if (!(intersecciones >= 0 && campos > 0 && ladoMm > 0 && volUl > 0 && diamUm > 0)) return null;
  const Ni = intersecciones / campos, lado = ladoMm / 1000, A = lado * lado, Vml = volUl / 1000;
  const H = Math.PI * diamUm * 1e-6 * (2 / Math.PI);
  return (Ni * A) / (H * Vml);
}
export function diagnosticoLongitud(L) {
  if (L == null) return null;
  if (L > 600) return ['bad', 'Muy alta (>600 m/ml): repite el recuento con dilución'];
  if (L > 200) return ['warn', 'Susceptible de bulking (>200 m/ml)'];
  if (L > 50) return ['info', 'Moderada. Vigila espumas si dominan nocardioformes (≥50 m/ml)'];
  return ['ok', 'Baja'];
}

/** Protocolo de recuento de ciliados (para la guía). */
export const RECUENTO_CILIADOS = [
  'Toma 200–300 ml en un frasco de 1 l y observa antes de 3 h (máximo 5 h, con aire si hace falta).',
  'Homogeneiza y pon 25 µl bajo un cubre de 20 × 20 mm.',
  'Recorre todo el cubre a 100x, en bandas sin solapar, anotando todos los ciliados y metazoos.',
  'Cuenta 2 gotas; si salen menos de 50 individuos por gota, amplía hasta 4.',
  'ind/ml = individuos contados / (nº de gotas × 0,025 ml).',
];
