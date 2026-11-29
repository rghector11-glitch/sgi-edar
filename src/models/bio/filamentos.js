/**
 * Catálogo de microorganismos filamentosos del fango activo.
 * Fuente: temario «Microbiología de los sistemas de depuración: bioindicación
 * microscópica» (tema 3 y Anexo I) + láminas identificativas.
 * Formato de cada rasgo: "típicos|posibles" (valores separados por comas).
 */

export const LBL = {
  g: { '+': 'Gram +', '-': 'Gram −', v: 'Variable' },
  nt: { '+': 'Neisser +', '-': 'Neisser −' },
  ng: { '+': 'Gránulos Neisser +', '-': 'Gránulos Neisser −' },
  si: { si: 'Sí (esféricos)', sq: 'Sí (cuadrados/rectang.)', no: 'No' },
  st: { pos: 'Positivo', neg: 'Negativo' },
  inc: { phb: 'PHB', pig: 'Pigmentos (verde-azulado)', sub: 'Gránulos/orgánulos subcelulares', none: 'Ninguna' },
  fo: { rec: 'Recto', cur: 'Ligeramente curvo', tor: 'Torcido', irr: 'Irregular (cadena de células)', enr: 'Enrollado', mic: 'Micelial' },
  lo: { int: 'Intraflocular', ext: 'Se extiende desde el flóculo', lib: 'Libre' },
  se: { si: 'Sí', no: 'No' }, co: { si: 'Sí', no: 'No' }, va: { si: 'Sí', no: 'No' },
  ra: { no: 'No', ver: 'Verdaderas', fal: 'Falsas' },
  ep: { aus: 'Ausente', inc: 'Incidental', abu: 'Abundante' },
  cf: { cua: 'Cuadradas', rec: 'Rectangulares', dis: 'Discoidales', ova: 'Ovales', coc: 'Cocos (redondas)', ton: 'En tonel', bac: 'Bacilares (extr. redondeados)' },
  mo: { no: 'No', des: 'Sí, deslizamiento', fle: 'Sí, flexión' },
  ot: { ros: 'Rosetas', gon: 'Gonidios apicales', hac: 'Haces / madejas', tra: 'Transparente (contraste fases)', api: 'Base gruesa → ápice fino', pue: 'Puentes interfloculares', par: 'Unido a partículas', bul: 'Bucles/marañas', osc: 'Gránulos oscuros en septos' },
};

export const CAUSES = { od: 'OD bajo', sep: 'Septicidad (sulfuros)', nut: 'Déficit nutrientes (N, P)', fm: 'Carga másica (F/M) baja', gra: 'Aceites y grasas', ph: 'pH bajo (<6,5)' };
export const PROBLEMAS = { bulking: 'Bulking', espumas: 'Espumas', turbidez: 'Turbidez / disperso' };

export const ORG = [
  { id: 'noc', n: 'Actinomicetos nocardioformes', a: 'Nocardia, Gordonia', g: '+', nt: '-', ng: '+|-', si: 'no', st: 'neg', inc: 'phb', d: [0.8, 1.2], l: [10, 100], fo: 'mic', lo: 'int,lib', se: 'no', ra: 'ver', co: 'no', va: 'no', ep: 'aus', cw: [1, 1], cl: [1, 2], cf: '|bac,rec', mo: 'no', ot: [],
    c: ['od', 'fm', 'gra'], p: ['espumas'], ivf: '100–200 ml/g',
    nota: 'Filamentos cortos (10–30 µm, siempre <100 µm) con ramificaciones verdaderas y aspecto micelial. Sin septos visibles al óptico. Tienen una cubierta cérea que atrapa burbujas y forma gruesas capas de espuma marrón y grasienta. En alta densidad disgregan el flóculo.',
    conf: 'Hongos (mucho más gruesos, 3–8 µm, Gram −).' },
  { id: 'bac', n: 'Bacillus spp.', g: '+,-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.8, 1.0], l: [20, 50], fo: 'irr', lo: 'lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [0.8, 1], cl: [2, 4], cf: 'bac', mo: 'no', ot: [],
    c: [], p: ['turbidez'],
    nota: 'Cadenas irregulares de células bacilares o cocobacilares con extremos redondeados. Suelen estar libres, cerca del contorno de los flóculos. Hay descripciones tanto Gram + como Gram −.',
    conf: 'Tipo 1863 (Gram −, gránulos Neisser +) y Streptococcus (células cocoides, Gram +).' },
  { id: 'beg', n: 'Beggiatoa spp.', g: '-|+', nt: '-', ng: '-|+', si: 'si', st: 'pos', inc: 'none', d: [1, 3], l: [100, 500], fo: 'rec,cur', lo: 'lib', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cw: [1, 3], cl: [4, 8], cf: 'rec', mo: 'des|fle', ot: [],
    c: ['sep'], p: ['bulking'],
    nota: 'Filamentos largos y libres. Su rasgo más llamativo es que se mueven, sobre todo por deslizamiento. Acumulan abundantes gránulos de azufre esféricos in situ, que pueden tapar los septos. Con mucho azufre pueden aparecer como Gram +.',
    conf: 'Cianobacterias (también móviles, pero con pigmento y sin azufre).' },
  { id: 'cya', n: 'Cyanophyceae', a: 'Cianobacterias', g: '-|+', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'pig', d: [2, 5], l: [100, 1000], fo: 'rec', lo: 'lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [2, 5], cl: [5, 15], cf: 'cua,rec,ton', mo: 'des|no', ot: [],
    c: [], p: [],
    nota: 'Algas azules, poco frecuentes en fangos activos. Filamentos largos y gruesos, con septos y constricciones. En campo claro se ve un ligero tono verde-azulado. A menudo son móviles por deslizamiento.',
    conf: 'Beggiatoa (con gránulos de azufre y sin pigmento).' },
  { id: 'fle', n: 'Flexibacter spp.', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'phb', d: [0.8, 1.2], l: [20, 100], fo: 'rec,cur', lo: 'lib', se: 'no', ra: 'no', co: 'no|si', va: 'no', ep: 'aus', mo: 'fle', ot: [],
    c: [], p: [],
    nota: 'Filamentos cortos y libres que se mueven por flexión. Normalmente no se ven septos, pero suele haber una única constricción en la mitad del filamento.',
    conf: 'Filamentos cortos inmóviles. No confundir con el movimiento que provoca la evaporación de la preparación.' },
  { id: 'hal', n: 'Haliscomenobacter hydrossis', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.3, 0.5], l: [20, 100], fo: 'rec,tor', lo: 'ext,lib', se: 'no', ra: 'no', co: 'no', va: 'si', ep: 'aus,inc|abu', mo: 'no', ot: ['hac', 'pue'],
    c: ['od', 'nut', 'fm'], p: ['bulking'],
    nota: 'Filamentos muy finos (0,3–0,5 µm) que salen radiando del flóculo o están libres, a veces en haces. Tienen vaina y huecos sin células. Pueden formar puentes interfloculares. Obsérvalos a 1.000x: a menos aumento pasan desapercibidos.',
    conf: 'Tipo 1702 (0,6–0,8 µm) y Tipo 0211 (con septos y constricciones, sin vaina).' },
  { id: 'hon', n: 'Hongos filamentosos', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'sub', d: [3, 8], l: [300, 1000], fo: 'mic', lo: 'int,ext,lib', se: 'si', ra: 'ver', co: 'si', va: 'no', ep: 'aus', cw: [3, 8], cl: [5, 15], cf: 'rec', mo: 'no', ot: ['pue'],
    c: ['ph'], p: ['bulking'],
    nota: 'Filamentos muy largos y gruesos (3–8 µm) con ramificaciones verdaderas y pared celular gruesa. Tienen orgánulos, y a veces se ven corrientes citoplasmáticas. Forman mallas densas entre flóculos. Son indicadores de pH bajo.',
    conf: 'Nocardioformes (≈1 µm, Gram +).' },
  { id: 'mic', n: 'Microthrix parvicella', g: '+', nt: '-', ng: '+', si: 'no', st: 'neg', inc: 'phb', d: [0.6, 0.8], l: [100, 400], fo: 'enr', lo: 'int,lib', se: 'no', ra: 'no', co: 'no', va: 'no', ep: 'aus', mo: 'no', ot: ['bul'],
    c: ['od', 'fm', 'gra'], p: ['bulking', 'espumas'], ivf: '200–400 ml/g (o más)',
    nota: 'Filamentos finos enrollados de forma irregular, que en alta densidad forman marañas con bucles característicos. Sin septos visibles. Con Neisser se ven abundantes gránulos de polifosfato marrón oscuro sobre un tricoma amarillento. Dan fango marrón claro y ligero, con decantación lenta.',
    conf: 'Tipo 0581 (Gram −, algo más fino) y N. limicola I (Neisser + en todo el tricoma, sin PHB).' },
  { id: 'nl1', n: 'Nostocoida limicola I', g: '+', nt: '+', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.6, 0.8], l: [100, 300], fo: 'tor,enr|cur', lo: 'int|ext,lib', se: 'no|si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cf: 'ova', mo: 'no', ot: [],
    c: ['od', 'nut', 'fm'], p: ['bulking'],
    nota: 'Curvado y enrollado de forma irregular, normalmente dentro del flóculo. Los septos cuestan de ver y, cuando se ven, las células son ovales. Es Gram + y Neisser + en todo el tricoma.',
    conf: 'Microthrix parvicella (Neisser − con gránulos +).' },
  { id: 'nl2', n: 'Nostocoida limicola II', g: '-|+', nt: '+|-', ng: '-', si: 'no', st: 'neg', inc: 'phb', d: [1.0, 1.4], l: [100, 200], fo: 'tor,enr', lo: 'int', se: 'si', ra: 'no|ver', co: 'si', va: 'no', ep: 'aus', cw: [1, 1.4], cl: [1, 1], cf: 'ova,dis', mo: 'no', ot: [],
    c: ['od', 'sep', 'nut', 'fm'], p: ['bulking'],
    nota: 'Parecido a N. limicola I pero más grueso (1,0–1,4 µm), con septos claros, constricciones y células ovales o discoidales. Muy de vez en cuando se ven ramificaciones verdaderas. La reacción a Gram y Neisser puede variar.',
    conf: 'N. limicola I y III (por el diámetro).' },
  { id: 'nl3', n: 'Nostocoida limicola III', g: '+|-', nt: '+|-', ng: '-', si: 'no', st: 'neg', inc: 'phb', d: [1.6, 2.0], l: [200, 300], fo: 'tor,enr', lo: 'int,ext', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cf: 'coc,ova,dis', mo: 'no', ot: [],
    c: ['od', 'nut', 'fm'], p: ['bulking'],
    nota: 'El más grueso de las Nostocoida (1,6–2,0 µm). Tiene septos muy marcados con constricciones pronunciadas y células esféricas, ovales o discoidales. Suele ser Gram + y Neisser +.',
    conf: 'N. limicola II (más fino).' },
  { id: 'sph', n: 'Sphaerotilus natans', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'phb', d: [1.0, 1.8], l: [100, 1000], fo: 'rec,cur', lo: 'ext', se: 'si', ra: 'fal', co: 'si', va: 'si', ep: 'aus|inc', cw: [1, 1.8], cl: [1.5, 3], cf: 'bac|rec', mo: 'no', ot: ['pue'],
    c: ['od'], p: ['bulking'], ivf: '> 300 ml/g (clarificado muy limpio)',
    nota: 'Filamento largo que sale del flóculo y forma puentes. Tiene falsas ramificaciones con aspecto de «ramas de árbol», y es el único en fango activo que las presenta. La vaina se ve clara donde faltan células, y las células son bacilares. Si aparece crecimiento epifítico, el filamento está en regresión.',
    conf: 'Tipo 1701 (más fino, enrollado en el flóculo; la falsa ramificación es rarísima).' },
  { id: 'str', n: 'Streptococcus', g: '+', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.7, 0.8], l: [5, 100], fo: 'irr', lo: 'lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [0.7, 0.8], cl: [0.7, 0.8], cf: 'coc', mo: 'no', ot: [],
    c: [], p: ['turbidez'],
    nota: 'Cadenas cortas e irregulares de cocos de 0,7–0,8 µm, libres en el licor mezcla. Son Gram + y sin gránulos.',
    conf: 'Tipo 1863 (Gram −, gránulos Neisser +).' },
  { id: 'th1', n: 'Thiothrix I', g: '-|+', nt: '-', ng: '-|+', si: 'si|no', st: 'pos', inc: 'phb', d: [1.4, 2.5], l: [100, 500], fo: 'rec,cur', lo: 'ext', se: 'si', ra: 'no', co: 'no', va: 'si', ep: 'aus', cw: [1.4, 2.5], cl: [3, 5], cf: 'rec', mo: 'no', ot: ['ros', 'gon', 'pue'],
    c: ['sep', 'nut'], p: ['bulking'],
    nota: 'Grueso (1,4–2,5 µm), recto, sale del flóculo. Tiene septos sin constricción, células rectangulares y una vaina difícil de ver. Puede formar rosetas y gonidios apicales. Acumula azufre, y la prueba de azufre da positiva. Por la vaina gruesa puede no decolorarse y salir Gram +.',
    conf: 'Thiothrix II (0,8–1,4 µm) y Tipo 021N (sin vaina, células en tonel).' },
  { id: 'th2', n: 'Thiothrix II', g: '-', nt: '-', ng: '-|+', si: 'si|no', st: 'pos', inc: 'phb', d: [0.8, 1.4], l: [50, 800], fo: 'rec,cur', lo: 'ext', se: 'si', ra: 'no', co: 'no', va: 'si', ep: 'aus|inc', cw: [0.8, 1.4], cl: [1, 2], cf: 'rec', mo: 'no', ot: ['ros', 'gon'],
    c: ['sep', 'nut'], p: ['bulking'],
    nota: 'Más fino que Thiothrix I y puede ser más largo. Forma gonidios y rosetas con frecuencia. Después de la prueba de azufre siempre aparecen gránulos.',
    conf: 'Thiothrix I (más grueso) y Tipo 021N.' },
  { id: '041', n: 'Tipo 0041', g: '+,-', nt: '-', ng: '-|+', si: 'no', st: 'neg', inc: 'none', d: [1.2, 1.6], l: [100, 500], fo: 'rec,cur', lo: 'int,ext|lib', se: 'si', ra: 'no', co: 'no', va: 'si', ep: 'abu,inc|aus', cw: [1.2, 1.6], cl: [1.5, 2.5], cf: 'cua,rec', mo: 'no', ot: [],
    c: ['nut', 'fm'], p: ['bulking'],
    nota: 'En agua urbana suele estar dentro del flóculo, cubierto de abundante crecimiento epifítico y Gram +. En agua industrial aparece libre o saliendo del flóculo, sin epifitos y Gram −. Tiene una vaina difícil de ver, más clara en el ápice o donde faltan células.',
    conf: 'Tipo 0675 (idéntico pero más pequeño: 0,5–1,0 µm).' },
  { id: '092', n: 'Tipo 0092', g: '-', nt: '+', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.8, 1.0], l: [10, 100], fo: 'rec,tor,cur', lo: 'int|lib', se: 'no|si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cw: [0.8, 0.8], cl: [1.5, 1.5], cf: 'rec', mo: 'no', ot: [],
    c: ['fm'], p: ['bulking'],
    nota: 'Corto y dentro del flóculo, donde pasa desapercibido. Solo se ve bien con la tinción de Neisser: el tricoma sale Neisser + y destaca en violeta. Su abundancia disgrega el flóculo.',
    conf: 'N. limicola I (Gram +, más largo y enrollado).' },
  { id: '211', n: 'Tipo 0211', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.3, 0.5], l: [10, 100], fo: 'tor,enr', lo: 'lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [0.3, 0.5], cl: [0.5, 0.7], cf: 'bac', mo: 'no', ot: [],
    c: [], p: ['turbidez'],
    nota: 'Corto, muy fino y libre, con septos y constricciones claras. No suele afectar a la decantación, pero da crecimiento disperso y efluente turbio, sobre todo con agua industrial.',
    conf: 'H. hydrossis (con vaina, sin septos visibles).' },
  { id: '21N', n: 'Tipo 021N', g: '-|+', nt: '-', ng: '-|+', si: 'no|si', st: 'pos', inc: 'phb', d: [1.0, 2.0], l: [100, 1000], fo: 'rec,cur|enr', lo: 'ext', se: 'si', ra: 'no', co: 'si|no', va: 'no', ep: 'aus', cw: [0.6, 2.0], cl: [0.4, 3.0], cf: 'ton,dis,ova|cua,rec', mo: 'no', ot: ['gon', 'api', 'pue', 'ros'],
    c: ['sep', 'nut', 'fm'], p: ['bulking'], ivf: '> 500 ml/g',
    nota: 'Largo y robusto. Crece desde una base gruesa unida al flóculo hasta un ápice más fino con gonidios. Predominan las células en tonel, aunque la forma varía incluso dentro del mismo filamento. No tiene vaina: la pared gruesa que queda tras la lisis conserva las marcas de los septos. La prueba de azufre suele dar positiva. Provoca bulking severo en pocos días.',
    conf: 'Thiothrix I/II (con vaina verdadera y células rectangulares).' },
  { id: '411', n: 'Tipo 0411', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.7, 0.9], l: [50, 150], fo: 'rec,cur,tor', lo: 'ext|lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [0.8, 0.8], cl: [2, 4], cf: 'bac', mo: 'no', ot: [],
    c: [], p: ['turbidez'],
    nota: 'Aspecto de «cadena de células»: células bacilares alargadas con septos y constricciones, en el borde de los flóculos. Contribuye a la turbidez del efluente.',
    conf: 'Bacillus spp. (cadena irregular, libre).' },
  { id: '581', n: 'Tipo 0581', g: '-', nt: '-|+', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.4, 0.7], l: [100, 300], fo: 'cur,tor,enr', lo: 'lib', se: 'no', ra: 'no', co: 'no', va: 'no', ep: 'aus', mo: 'no', ot: ['hac'],
    c: [], p: ['bulking'],
    nota: 'Fino, curvado o enrollado, libre y solo o en haces. Sin septos visibles. A veces da una ligera reacción Neisser +.',
    conf: 'Microthrix parvicella (Gram +, gránulos Neisser +, algo más grueso).' },
  { id: '675', n: 'Tipo 0675', g: '+,-', nt: '-', ng: '-|+', si: 'no', st: 'neg', inc: 'none', d: [0.5, 1.0], l: [50, 150], fo: 'rec,cur', lo: 'int|ext,lib', se: 'si', ra: 'no', co: 'no', va: 'si', ep: 'abu|inc,aus', cw: [0.5, 1], cl: [0.5, 1], cf: 'cua', mo: 'no', ot: [],
    c: ['nut', 'fm'], p: ['bulking'],
    nota: 'Prácticamente idéntico al Tipo 0041, pero más corto y fino, con células cuadradas. Muy común en agua urbana, dentro del flóculo y cubierto de epifitos.',
    conf: 'Tipo 0041 (1,2–1,6 µm, 100–500 µm).' },
  { id: '803', n: 'Tipo 0803', g: '-', nt: '-', ng: '-|+', si: 'no', st: 'neg', inc: 'none', d: [0.7, 0.9], l: [50, 300], fo: 'rec,tor,cur', lo: 'lib|ext', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cw: [0.8, 0.8], cl: [1.5, 2], cf: 'cua,rec', mo: 'no', ot: ['par', 'osc'],
    c: ['fm'], p: ['bulking'],
    nota: 'Libre en la fase acuosa, sobre todo con agua industrial. A veces se unen 3 o 4 filamentos a una partícula inorgánica refringente. Unos gránulos oscuros pequeños (probablemente polifosfatos) enmascaran los septos.',
    conf: 'Tipo 0961 (transparente, saliendo del flóculo) y 0914 (con azufre cuadrado).' },
  { id: '914', n: 'Tipo 0914', g: '-|+', nt: '-', ng: '-|+', si: 'sq|no', st: 'neg', inc: 'phb', d: [0.7, 1.0], l: [50, 200], fo: 'rec,cur', lo: 'lib|ext', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus|inc', cw: [0.7, 1], cl: [0.7, 1], cf: 'cua', mo: 'no', ot: [],
    c: ['sep'], p: ['bulking'],
    nota: 'Lo que lo define son los gránulos de azufre cuadrados o rectangulares, siempre in situ. La prueba de azufre no cambia su aspecto, así que se considera negativa. Las células son cuadradas.',
    conf: 'Tipo 0803 (sin azufre) y Thiothrix (azufre esférico).' },
  { id: '961', n: 'Tipo 0961', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.8, 1.4], l: [40, 500], fo: 'rec', lo: 'ext', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cw: [0.8, 1.4], cl: [1.5, 4], cf: 'rec', mo: 'no', ot: ['tra', 'hac', 'pue'],
    c: ['fm'], p: ['bulking'],
    nota: 'Recto y casi transparente en contraste de fases, sin estructuras internas. Tiene septos claros sin constricción. Sale del flóculo y a veces forma madejas, lo que dificulta la compactación.',
    conf: 'Tipo 1852 (también transparente, pero más corto y fino).' },
  { id: '1701', n: 'Tipo 1701', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'phb', d: [0.7, 1.0], l: [10, 200], fo: 'tor,cur', lo: 'int|ext', se: 'si', ra: 'no|fal', co: 'si', va: 'si', ep: 'abu,inc,aus', cw: [0.7, 1], cl: [1, 3.5], cf: 'bac', mo: 'no', ot: [],
    c: ['od'], p: ['bulking'],
    nota: 'Enrollado dentro del flóculo, con una porción que sobresale. Tiene vaina, células bacilares y constricciones que se ven más claras en el ápice. El crecimiento epifítico varía de nulo a muy abundante; si no hay epifitos, el filamento está creciendo rápido. Es indicador de OD bajo.',
    conf: 'Sphaerotilus natans (más grueso y largo, con falsas ramificaciones frecuentes).' },
  { id: '1702', n: 'Tipo 1702', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.6, 0.8], l: [20, 150], fo: 'rec,tor', lo: 'ext', se: 'no', ra: 'no', co: 'no', va: 'si', ep: 'aus|inc', cf: 'rec', mo: 'no', ot: [],
    c: [], p: ['bulking'],
    nota: 'Corto y fino, sale del flóculo. Tiene vaina y casi nunca se ven ni septos ni células.',
    conf: 'H. hydrossis (más fino, 0,3–0,5 µm).' },
  { id: '1851', n: 'Tipo 1851', g: '-|+', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.5, 0.8], l: [200, 400], fo: 'rec,cur', lo: 'ext', se: 'si|no', ra: 'no', co: 'no', va: 'si', ep: 'inc,aus', cw: [0.8, 0.8], cl: [1.5, 2.5], cf: 'rec', mo: 'no', ot: ['hac', 'pue'],
    c: ['fm'], p: ['bulking'],
    nota: 'Largo y fino, a menudo en haces de filamentos entrelazados que salen del flóculo. Tiene vaina, y el poco crecimiento epifítico que tiene es claramente perpendicular. A veces da Gram ligeramente +.',
    conf: 'Tipo 0961 (más grueso, transparente, sin vaina).' },
  { id: '1852', n: 'Tipo 1852', g: '-', nt: '-', ng: '-', si: 'no', st: 'neg', inc: 'none', d: [0.6, 0.8], l: [20, 80], fo: 'rec,tor', lo: 'ext', se: 'si', ra: 'no', co: 'no', va: 'no', ep: 'aus', cw: [0.6, 0.8], cl: [1, 2], cf: 'rec', mo: 'no', ot: ['tra'],
    c: [], p: ['turbidez'],
    nota: 'Corto, fino y transparente, con septos sin constricción. Parece un Tipo 0961 pequeño y poco robusto.',
    conf: 'Tipo 0961 (más robusto, con células más largas).' },
  { id: '1863', n: 'Tipo 1863', g: '-', nt: '-', ng: '+|-', si: 'no', st: 'neg', inc: 'none', d: [0.8, 1.5], l: [10, 150], fo: 'irr', lo: 'lib', se: 'si', ra: 'no', co: 'si', va: 'no', ep: 'aus', cw: [0.8, 1.5], cl: [0.8, 1.5], cf: 'coc,bac', mo: 'no', ot: [],
    c: ['od', 'gra'], p: ['turbidez', 'espumas'],
    nota: 'Cadena irregular de células esféricas o cocobacilares, sin tricoma rígido. El eje de las células cambia a lo largo del filamento. Está libre y no afecta a la decantación, pero en masa da clarificados turbios y espumas leves.',
    conf: 'Streptococcus (Gram +) y Bacillus.' },
];

export const OBYID = Object.fromEntries(ORG.map((o) => [o.id, o]));

/** Equivalencias con los géneros de los registros antiguos del M-BIO. */
export const OLD_GEN = { 'Microthrix parvicella': 'mic', 'Type 0041': '041', 'Type 0675': '675', 'Sphaerotilus natans': 'sph', 'Thiothrix sp.': 'th1', 'Type 021N': '21N', 'Nostocoida limicola': 'nl1', 'Beggiatoa sp.': 'beg', 'Haliscomenobacter hydrossis': 'hal', 'Type 1701': '1701' };

/** Parámetros de la plantilla de identificación (columnas por filamento). */
export const FIELDS = [
  { k: 'g', lab: 'Gram', opts: ['+', '-', 'v'] },
  { k: 'nt', lab: 'Neisser (tricoma)', opts: ['+', '-'] },
  { k: 'ng', lab: 'Neisser (gránulos)', opts: ['+', '-'] },
  { k: 'si', lab: 'Gránulos de S (in situ)', opts: ['si', 'sq', 'no'] },
  { k: 'st', lab: 'Gránulos de S (test S)', opts: ['pos', 'neg'] },
  { k: 'inc', lab: 'Otras inclusiones celulares', opts: ['phb', 'pig', 'sub', 'none'] },
  { k: 'd', lab: 'Diámetro del filamento (µm)', num: 1 },
  { k: 'l', lab: 'Longitud del filamento (µm)', num: 1 },
  { k: 'fo', lab: 'Forma del filamento', opts: ['rec', 'cur', 'tor', 'irr', 'enr', 'mic'] },
  { k: 'lo', lab: 'Localización', opts: ['int', 'ext', 'lib'] },
  { k: 'se', lab: 'Septos celulares visibles', opts: ['si', 'no'] },
  { k: 'ra', lab: 'Ramificaciones', opts: ['no', 'ver', 'fal'] },
  { k: 'co', lab: 'Constricciones (identaciones)', opts: ['si', 'no'] },
  { k: 'va', lab: 'Vaina', opts: ['si', 'no'] },
  { k: 'ep', lab: 'Crecimiento epifítico', opts: ['aus', 'inc', 'abu'] },
  { k: 'cs', lab: 'Tamaño celular (anch × long, µm)', pair: 1 },
  { k: 'cf', lab: 'Forma de las células', opts: ['cua', 'rec', 'dis', 'ova', 'coc', 'ton', 'bac'] },
  { k: 'mo', lab: 'Móviles', opts: ['no', 'des', 'fle'] },
  { k: 'ot', lab: 'Otras características', multi: 1 },
];

/** Índice de filamentosas (Jenkins 0–5) y morfología del flóculo. */
export const IDX_DESC = ['Ausentes', 'Muy escasas', 'Escasas', 'Moderadas', 'Abundantes', 'Muy abundantes'];
export const IDX_CLASE = ['ok', 'ok', 'warn', 'warn', 'bad', 'bad'];
export const FLOCS = ['compacto', 'irregular', 'abierto', 'pin-floc'];
export const PUNTOS = ['Reactor biológico', 'Recirculación', 'Espumas superficie', 'Otro'];

/* ── utilidades de los rasgos ───────────────────────────── */
export function spec(v) {
  if (v == null || v === '') return null;
  const [t, p] = String(v).split('|');
  return { t: t ? t.split(',') : [], p: p ? p.split(',') : [] };
}
export function fmtR(r) {
  return r ? (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`).replace(/\./g, ',') : '—';
}
/** Texto legible de un rasgo: "Recto / Ligeramente curvo (a veces: Enrollado)". */
export function specTxt(k, v) {
  const s = spec(v);
  if (!s) return '—';
  const f = (a) => a.map((x) => LBL[k]?.[x] || x).join(' / ');
  return f(s.t) + (s.p.length ? ` (a veces: ${f(s.p)})` : '');
}
