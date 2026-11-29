/**
 * Microfauna del fango activo (protozoos y metazoos) y diagnóstico de
 * bioindicación (tema 4 del temario).
 * q = posición en la sucesión de calidad (1 peor … 5 mejor)
 * fm = carga másica que indica (a alta, m media, b baja) · od: bajo | medio | alto
 */
export const MF_GROUPS = [
  { id: 'flag', n: 'Flagelados', ic: 'flag', d: 'Protozoos con uno o varios flagelos. Los pequeños (<20 µm) se cuentan a 400x.', bio: 'Los pequeños dominan en el arranque, con falta de oxígeno, carga másica muy alta o choque orgánico. Los grandes (>20 µm) aparecen con carga baja y edad de fango alta.' },
  { id: 'ameb', n: 'Amebas', ic: 'ameba', d: 'Gimnamebas (desnudas, con pseudópodos) y tecamebas (con concha o teca).', bio: 'Gimnamebas pequeñas: carga másica alta o poco biodegradable. Tecamebas: carga baja, tiempo de residencia celular alto y posible nitrificación.' },
  { id: 'nad', n: 'Ciliados nadadores', ic: 'swim', d: 'Ciliados bacteriófagos libre-nadadores, sobre todo himenostomados y escuticociliados.', bio: 'Indican calidad moderada o mala: hay muchas bacterias dispersas. Aparecen con poca oxigenación, edad baja o carga alta. Los reptantes y sésiles los desplazan.' },
  { id: 'rep', n: 'Ciliados reptantes', ic: 'crawl', d: 'Ciliados bacteriófagos que se desplazan sobre el flóculo sin fijarse a él (hipotricos y cirtofóridos).', bio: 'Es el grupo con mayor capacidad indicadora: su aumento indica mejor calidad del efluente. Proceso con buen rendimiento y flóculos bien formados.' },
  { id: 'dep', n: 'Ciliados depredadores', ic: 'suct', d: 'Se alimentan de otros ciliados (suctores y pleurostomados).', bio: 'Poca capacidad indicadora: su alimentación no contribuye directamente a clarificar el efluente.' },
  { id: 'ses', n: 'Ciliados sésiles (peritricos)', ic: 'vort', d: 'Ciliados fijados al flóculo por un pedúnculo; solitarios o coloniales.', bio: 'Suelen ser el grupo más numeroso en efluentes de buena calidad. Vorticelas y Opercularias grandes indican mejor calidad que las pequeñas. Carchesium y Zoothamnium indican las DBO₅ más bajas.' },
  { id: 'met', n: 'Metazoos', ic: 'rot', d: 'Organismos pluricelulares: rotíferos, nematodos, oligoquetos, gastrotricos y tardígrados.', bio: 'Indican edad de fango alta y carga másica baja. Si dominan, la edad puede ser excesiva: la respiración endógena consume mucho oxígeno.' },
  { id: 'otr', n: 'Otros indicadores', ic: 'cyst', d: 'Señales de estrés o toxicidad en la comunidad.', bio: 'Un enquistamiento masivo o rotíferos muertos (loricas vacías) indican la entrada de un tóxico.' },
];

export const MF = [
  { id: 'flp', g: 'flag', n: 'Flagelados pequeños (<20 µm)', s: 'Bodo, Rhynchomonas, Trepomonas', q: 1, fm: 'a', od: 'bajo', edad: 'baja' },
  { id: 'flg', g: 'flag', n: 'Flagelados grandes (>20 µm)', s: 'Entosiphon, Peranema', q: 4, fm: 'b', edad: 'alta' },
  { id: 'amp', g: 'ameb', n: 'Gimnamebas pequeñas (<20 µm)', q: 1, fm: 'a', od: 'bajo', edad: 'baja' },
  { id: 'amg', g: 'ameb', n: 'Gimnamebas grandes (>50 µm)', s: 'Thecamoeba, Mayorella', q: 4, fm: 'b' },
  { id: 'arc', g: 'ameb', n: 'Arcella', q: 4, fm: 'm', edad: 'alta' },
  { id: 'egl', g: 'ameb', n: 'Euglypha', q: 4.5, fm: 'b', edad: 'alta' },
  { id: 'cen', g: 'ameb', n: 'Centropyxis', q: 4.5, fm: 'b', edad: 'alta' },
  { id: 'tep', g: 'ameb', n: 'Otras tecamebas', s: 'Trinema, Cryptodifflugia', q: 4, edad: 'alta' },
  { id: 'col', g: 'nad', n: 'Colpidium', q: 2, fm: 'a' },
  { id: 'tet', g: 'nad', n: 'Tetrahymena', q: 2, fm: 'a' },
  { id: 'dex', g: 'nad', n: 'Dexiostoma / Glaucoma', q: 2, fm: 'a' },
  { id: 'par', g: 'nad', n: 'Paramecium', q: 2.5, fm: 'm' },
  { id: 'uro', g: 'nad', n: 'Uronema nigricans', q: 1.5 },
  { id: 'cyc', g: 'nad', n: 'Cyclidium glaucoma', q: 2 },
  { id: 'cin', g: 'nad', n: 'Cinetochilum margaritaceum', q: 2.5 },
  { id: 'cle', g: 'nad', n: 'Coleps hirtus', q: 4, fm: 'b' },
  { id: 'spi', g: 'nad', n: 'Spirostomum / Stentor / Metopus' },
  { id: 'asc', g: 'rep', n: 'Aspidisca cicada', q: 3, fm: 'm', od: 'medio' },
  { id: 'asl', g: 'rep', n: 'Aspidisca (lynceus, turrita)', q: 3.5, od: 'medio' },
  { id: 'eup', g: 'rep', n: 'Euplotes', q: 4, fm: 'm', od: 'medio' },
  { id: 'oxy', g: 'rep', n: 'Oxytricha / Gastrostyla', q: 3.5, fm: 'm' },
  { id: 'aci', g: 'rep', n: 'Acineria uncinata', q: 3.5, fm: 'm', od: 'alto' },
  { id: 'chi', g: 'rep', n: 'Chilodonella / Trithigmostoma', q: 3.5 },
  { id: 'tro', g: 'rep', n: 'Trochilia minuta', q: 4 },
  { id: 'nas', g: 'rep', n: 'Drepanomonas / Leptopharynx', q: 3.5 },
  { id: 'lit', g: 'dep', n: 'Litonotus', fm: 'm' },
  { id: 'amh', g: 'dep', n: 'Amphileptus' },
  { id: 'spa', g: 'dep', n: 'Spathidium / Trachelophyllum' },
  { id: 'suc', g: 'dep', n: 'Podophrya / Tokophrya', fm: 'm' },
  { id: 'act', g: 'dep', n: 'Acineta', fm: 'b' },
  { id: 'vcv', g: 'ses', n: 'Vorticella convallaria', q: 4, fm: 'm', od: 'alto' },
  { id: 'vca', g: 'ses', n: 'Vorticella campanula', q: 5, fm: 'b' },
  { id: 'vmi', g: 'ses', n: 'Vorticelas pequeñas', s: 'V. microstoma, infusionum, octava, aquadulcis', q: 2.5, od: 'medio' },
  { id: 'ops', g: 'ses', n: 'Opercularia pequeñas', s: 'O. coarctata, O. asymetrica', q: 2, fm: 'a', od: 'medio', tox: 1 },
  { id: 'opa', g: 'ses', n: 'Opercularia articulata', q: 4.5 },
  { id: 'epi', g: 'ses', n: 'Epistylis', q: 3.5, od: 'medio' },
  { id: 'car', g: 'ses', n: 'Carchesium polypinum', q: 5, fm: 'b' },
  { id: 'zoo', g: 'ses', n: 'Zoothamnium', q: 5, fm: 'b', od: 'alto' },
  { id: 'thu', g: 'ses', n: 'Thuricola / Vaginicola', q: 5, fm: 'b' },
  { id: 'rot', g: 'met', n: 'Rotíferos', s: 'lecánidos, filodínidos', q: 4, fm: 'm', edad: 'alta' },
  { id: 'nem', g: 'met', n: 'Nematodos', edad: 'alta' },
  { id: 'oli', g: 'met', n: 'Oligoquetos', s: 'Aeolosoma…', fm: 'b', edad: 'alta' },
  { id: 'gas', g: 'met', n: 'Gastrotricos', fm: 'b', edad: 'alta' },
  { id: 'tar', g: 'met', n: 'Tardígrados', fm: 'b', edad: 'alta' },
  { id: 'qui', g: 'otr', n: 'Quistes de protozoos (enquistamiento)', tox: 1 },
  { id: 'rmu', g: 'otr', n: 'Rotíferos muertos / loricas vacías', tox: 1 },
  { id: 'bli', g: 'otr', n: 'Bacterias libres dispersas' },
];
export const MFBY = Object.fromEntries(MF.map((t) => [t.id, t]));
export const AB_LBL = ['—', '+', '++', '+++', 'D'];
export const AB_TXT = ['Ausente', 'Escaso', 'Frecuente', 'Abundante', 'Dominante'];

export const SUCESION = ['Flagelados pequeños (<20 µm)', 'Gimnamebas pequeñas (<20 µm)', 'Vorticella microstoma', 'Uronema nigricans', 'Opercularia coarctata', 'Aspidisca cicada', 'Acineria uncinata', 'Vorticella convallaria', 'Epistylis plicatilis', 'Gimnamebas grandes (>50 µm)', 'Trochilia minuta', 'Euplotes aediculatus', 'Tecamebas grandes (>50 µm)', 'Carchesium polypinum', 'Zoothamnium / Opercularia articulata', 'Thuricola kellicottiana', 'Vorticella campanula'];

/** Densidad de ciliados: individuos / (nº gotas × 0,025 ml). */
export function ciliadosMl(cont) {
  return cont && cont.n != null && cont.gotas > 0 ? Math.round(cont.n / (cont.gotas * 0.025)) : null;
}

/**
 * Diagnóstico de bioindicación.
 * @param {{items:Object<string,number>, cont:{n,gotas}}} mf
 * @param {{fm?:number}} ctx  F/M anotada en la cabecera (para contrastar)
 * Los mensajes se devuelven como objetos { n: nivel, t: texto }: Firestore no
 * admite listas dentro de listas.
 * @returns {null | {cal, calLvl:'g'|'a'|'r', qi, riq, indml, fmInd, dom, msgs:{n,t}[], n}}
 */
export function diagnosticoMicrofauna(mf, ctx = {}) {
  const it = (mf && mf.items) || {};
  const pres = Object.entries(it).filter(([k, v]) => v > 0 && MFBY[k]);
  if (!pres.length) return null;
  const sum = (g) => pres.filter(([k]) => MFBY[k].g === g).reduce((a, [, v]) => a + v, 0);
  const S = {};
  MF_GROUPS.forEach((g) => (S[g.id] = sum(g.id)));
  const small = (it.flp || 0) + (it.amp || 0);
  const riq = pres.filter(([k]) => ['nad', 'rep', 'dep', 'ses'].includes(MFBY[k].g)).length;

  let qs = 0, qw = 0;
  pres.forEach(([k, v]) => { const q = MFBY[k].q; if (q) { qs += q * v; qw += v; } });
  const qi = qw ? qs / qw : null;
  let cal = qi == null ? null : qi < 2 ? ['Mala', 'r'] : qi < 3 ? ['Moderada', 'a'] : qi < 4 ? ['Buena', 'g'] : ['Muy buena', 'g'];
  const M = [];

  const pp = (it.vmi || 0) + (it.ops || 0);
  const cand = [['small', small], ['nad', S.nad], ['perpeq', pp], ['rep+ses', S.rep + S.ses - pp], ['met', S.met]];
  cand.sort((a, b) => b[1] - a[1]);
  const dom = cand[0][1] > 0 ? cand[0][0] : null;
  if (dom === 'small') M.push(['r', 'Dominan los pequeños protozoos (flagelados y gimnamebas): calidad mala. Causas probables: poca oxigenación, edad de fango baja, carga excesiva, arranque o choque orgánico.']);
  else if (dom === 'nad') M.push(['a', 'Dominan los ciliados nadadores: calidad moderada. Hay exceso de bacterias dispersas; revisa oxigenación, edad de fango y carga.']);
  else if (dom === 'perpeq') M.push(['a', 'Dominan los peritricos pequeños (vorticelas y opercularias pequeñas): calidad moderada. Toleran OD moderado y carga másica alta.']);
  else if (dom === 'rep+ses') M.push(['g', 'Dominan peritricos y ciliados reptantes: buena calidad del efluente y buena oxigenación.']);
  else if (dom === 'met') M.push(['a', 'Dominan los metazoos: edad de fango posiblemente excesiva; la respiración endógena consume oxígeno y puede faltar OD.']);

  const fmW = { a: 0, m: 0, b: 0 };
  pres.forEach(([k, v]) => { const f = MFBY[k].fm; if (f) fmW[f] += v; });
  let fmInd = null;
  if (fmW.a + fmW.m + fmW.b) {
    fmInd = Object.entries(fmW).sort((a, b) => b[1] - a[1])[0][0];
    const L = { a: 'ALTA (> 0,5 kgDBO₅/kgMLSS·d)', m: 'MEDIA (0,1–0,5)', b: 'BAJA (< 0,1)' };
    let t = `La microfauna apunta a carga másica ${L[fmInd]}.`;
    if (ctx.fm != null) {
      const real = ctx.fm > 0.5 ? 'a' : ctx.fm >= 0.1 ? 'm' : 'b';
      if (real !== fmInd) t += ` No coincide con la F/M anotada (${String(ctx.fm).replace('.', ',')}): la microfauna refleja la carga de los días anteriores, no la del día del análisis.`;
    }
    M.push(['i', t]);
  }

  const hi = ['vcv', 'zoo', 'aci'].filter((k) => (it[k] || 0) >= 3);
  const med = ['asc', 'asl', 'eup', 'ops', 'vmi', 'epi'].reduce((a, k) => a + (it[k] || 0), 0);
  if (dom === 'small') M.push(['a', 'Oxígeno: el predominio de pequeños protozoos sugiere un fango mal oxigenado.']);
  else if (hi.length) M.push(['g', `Oxígeno: la abundancia de ${hi.map((k) => MFBY[k].n).join(', ')} indica OD elevado.`]);
  else if (med >= 4) M.push(['i', 'Oxígeno: Aspidisca, Euplotes, Opercularia, Epistylis y las vorticelas pequeñas toleran OD moderado (1–1,5 mg/l), que puede ser suficiente.']);

  const alta = pres.filter(([k, v]) => MFBY[k].edad === 'alta' && v >= 2).map(([k]) => MFBY[k].n);
  if (alta.length) M.push(['i', `Edad de fango: ${alta.join(', ')} ${alta.length > 1 ? 'son propios' : 'es propio'} de edades de fango altas (tiempo de residencia celular alto; las tecamebas apuntan a posible nitrificación).`]);
  else if (dom === 'small' || dom === 'nad') M.push(['i', 'Edad de fango: la comunidad es típica de fango joven (primeras fases de colonización).']);

  if ((it.qui || 0) >= 2) M.push(['r', 'Toxicidad: hay enquistamiento de protozoos. Posible vertido tóxico (metales pesados u orgánicos).']);
  if ((it.rmu || 0) > 0) M.push(['r', 'Toxicidad: hay rotíferos muertos o loricas vacías. Posible entrada de un tóxico.']);
  if ((it.ops || 0) >= 3 && (it.ops || 0) >= Math.max(...pres.filter(([k]) => k !== 'ops').map(([, v]) => v), 0)) M.push(['r', 'Domina Opercularia pequeña (O. coarctata / O. asymetrica): se asocia a tóxicos en la planta.']);
  if ((it.bli || 0) >= 3) M.push(['a', 'Abundantes bacterias libres dispersas: efluente con turbidez; favorece a los ciliados nadadores.']);

  const indml = ciliadosMl(mf.cont);
  if (indml != null) {
    const ok = indml > 1000 && riq >= 5;
    M.push([ok ? 'g' : 'a', `Ciliados: ${indml.toLocaleString('es-ES')} ind/ml y ${riq} ${riq === 1 ? 'taxón' : 'taxones'}. ${ok ? 'Cumple el criterio de buena calidad (>1.000 ind/ml y ≥5 especies).' : 'No llega al criterio de buena calidad (>1.000 ind/ml y ≥5 especies).'}`]);
  } else if (riq) {
    M.push([riq >= 5 ? 'g' : 'a', `${riq} ${riq === 1 ? 'taxón' : 'taxones'} de ciliados. El criterio de buena calidad pide al menos 5 especies y más de 1.000 ind/ml.`]);
  }

  const tox = M.some((m) => (m[0] === 'r' && m[1].startsWith('Toxicidad')) || m[1].startsWith('Domina Opercularia'));
  if (cal && dom === 'met' && qi >= 3) cal = ['Moderada', 'a'];
  if (cal && dom === 'small') cal = ['Mala', 'r'];
  if (cal && tox) cal = ['Mala (posible tóxico)', 'r'];
  return { cal: cal ? cal[0] : null, calLvl: cal ? cal[1] : null, qi: qi != null ? +qi.toFixed(2) : null, riq, indml, fmInd, dom, msgs: M.map(([n, t]) => ({ n, t })), n: pres.length };
}

/** Mensajes del diagnóstico como pares [nivel, texto] (admite registros antiguos). */
export function mensajes(d) {
  return (d?.msgs || []).map((m) => (Array.isArray(m) ? m : [m.n, m.t]));
}
