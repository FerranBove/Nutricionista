// Pauta del paciente (PLAN.md, 2.3 y 2.4): raciones de proteína, cantidades,
// desayuno, merienda y consejos. Una pauta entera tiene la misma forma que
// recibe guardar_pauta: { verdura_min_g, …, proteinas, cantidades, tomas, consejos }.
import { MOMENTOS } from './tablero.js';

export const MAX_RACIONES = 14;

const RACIONES = {
  huevo: 4, carne_blanca: 3, pescado_blanco: 2, legumbre: 2, pescado_azul: 1, carne_roja: 1, queso: 1
};
export const PROTEINAS = Object.keys(RACIONES);

const de = (momento, clave, cantidad, cantidad_cocido = null, unidad = 'g') => ({
  momento, categoria_id: null, alimento_id: null, ...clave, cantidad, cantidad_cocido, unidad
});
const cat = (categoria_id) => ({ categoria_id });
const ali = (alimento_id) => ({ alimento_id });
const toma = (nombre) => ([grupo_ca, grupo_es, texto_ca, texto_es]) =>
  ({ toma: nombre, grupo_ca, grupo_es, texto_ca, texto_es });

// Valores de ejemplo del nutricionista. Lo que no está aquí está «sin definir».
export const PLANTILLA_PAUTA = {
  verdura_min_g: 150,
  verdura_max_g: null, // la verdura es un mínimo y el aceite, un máximo
  aceite_min_g: null,
  aceite_max_g: 15,
  proteinas: PROTEINAS.map((categoria_id) => ({ categoria_id, raciones: RACIONES[categoria_id] })),
  cantidades: [
    de('comida', ali('pasta'), 80, 200), de('cena', ali('pasta'), 60, 150),
    de('comida', ali('arroz'), 80, 240), de('cena', ali('arroz'), 60, 180),
    de('comida', cat('legumbre'), 80, 200),
    de('comida', ali('patata'), 350), de('cena', ali('patata'), 250),
    de('cena', ali('boniato'), 250),
    de('comida', ali('cuscus'), 80),
    de('cena', ali('pan'), 90),
    de('comida', cat('carne_blanca'), 200),
    de('comida', cat('carne_roja'), 160),
    de('comida', cat('pescado_blanco'), 240), de('cena', cat('pescado_blanco'), 240),
    de('cena', cat('pescado_azul'), 200),
    de('cena', cat('huevo'), 2, null, 'unidad'),
    de('cena', ali('queso_curado'), 40), de('cena', ali('queso_semicurado'), 80),
    de('cena', ali('queso_tierno'), 120), de('cena', ali('queso_fresco'), 160)
  ],
  tomas: [
    ...[
      ['Pa i cereals', 'Pan y cereales',
        '60 g de pa, o 40 g de cereals no ensucrats, civada, muesli, biscotes o coquetes d\'arròs o blat de moro',
        '60 g de pan, o 40 g de cereales no azucarados, avena, muesli, biscotes o tortitas de arroz o maíz'],
      ['Proteic', 'Proteico',
        'Alternar: 40 g de pernil cuit, gall dindi o pernil salat; 80 g de salmó fumat; 40 g de formatge semi, 60 g de tendre o 80 g de fresc',
        'Alternar: 40 g de jamón cocido, pavo o jamón serrano; 80 g de salmón ahumado; 40 g de queso semi, 60 g de tierno u 80 g de fresco'],
      ['Greixos', 'Grasas', '5 g d\'oli d\'oliva, o 35 g d\'alvocat o hummus', '5 g de aceite de oliva, o 35 g de aguacate o hummus'],
      ['Fruita', 'Fruta', 'Qualsevol fruita, 120-200 g', 'Cualquier fruta, 120-200 g'],
      ['Làctic', 'Lácteo', '200 ml de llet semi o 1 iogurt no ensucrat', '200 ml de leche semi o 1 yogur no azucarado'],
      ['Altres', 'Otros', 'Cafè, te o infusió sense sucre', 'Café, té o infusión sin azúcar']
    ].map(toma('desayuno')),
    ...[
      ['Fruita', 'Fruta', 'Qualsevol fruita, 120-200 g', 'Cualquier fruta, 120-200 g'],
      ['Greixos', 'Grasas', '10 g de fruits secs crus o torrats', '10 g de frutos secos crudos o tostados']
    ].map(toma('merienda'))
  ],
  consejos: [
    ['Tria les versions integrals de pa, arròs i pasta abans que les refinades.',
      'Elige las versiones integrales de pan, arroz y pasta antes que las refinadas.'],
    ['Quan afegeixis formatge semi o curat, redueix la proteïna i el greix d\'aquell àpat.',
      'Cuando añadas queso semi o curado, reduce la proteína y la grasa de esa comida.'],
    ['Pots menjar hidrats per sopar; evita combinar-los amb salses pesades o embotits.',
      'Puedes comer hidratos para cenar; evita combinarlos con salsas pesadas o embutidos.'],
    ['Postres: en un àpat fruita i en l\'altre iogurt no ensucrat ni grec.',
      'Postres: en una comida fruta y en la otra yogur no azucarado ni griego.']
  ].map(([texto_ca, texto_es]) => ({ texto_ca, texto_es }))
};

// La versión que vale en una semana: la última que empieza ese lunes o antes
export const pautaVigente = (pautas, lunes) =>
  pautas.filter((p) => p.vigente_desde <= lunes)
    .reduce((ultima, p) => (!ultima || p.vigente_desde > ultima.vigente_desde ? p : ultima), null);

// { [proteina]: raciones }, como la usa el tablero
export const raciones = (pauta) =>
  Object.fromEntries((pauta?.proteinas ?? []).map((p) => [p.categoria_id, p.raciones]));

export const sumaRaciones = (pauta) => pauta.proteinas.reduce((s, p) => s + (Number(p.raciones) || 0), 0);

// Primero la del alimento concreto; si no hay, la de su categoría. Sin ninguna,
// null («sin definir»): nunca se usa la de la otra comida.
export function cantidadDe(pauta, momento, { alimento, categoria }) {
  const de = (pauta?.cantidades ?? []).filter((c) => c.momento === momento);
  return de.find((c) => alimento && c.alimento_id === alimento) ?? de.find((c) => categoria && c.categoria_id === categoria) ?? null;
}

// ------------------------------------------------ La tabla de cantidades

// Una fila por alimento o categoría, con lo de la comida y lo de la cena
const claveDe = (c) => (c.categoria_id ? `c:${c.categoria_id}` : `a:${c.alimento_id}`);
const vacia = () => ({ cantidad: null, cocido: null });

export function filaVacia({ categoria_id = null, alimento_id = null }) {
  return { categoria_id, alimento_id, unidad: categoria_id === 'huevo' ? 'unidad' : 'g', comida: vacia(), cena: vacia() };
}

// Las siete proteínas salen siempre, aunque no tengan nada definido
export function filasDeCantidades(cantidades) {
  const filas = new Map(PROTEINAS.map((id) => [`c:${id}`, filaVacia({ categoria_id: id })]));
  for (const c of cantidades) {
    const clave = claveDe(c);
    if (!filas.has(clave)) filas.set(clave, filaVacia(c));
    const fila = filas.get(clave);
    fila.unidad = c.unidad;
    fila[c.momento] = { cantidad: c.cantidad, cocido: c.cantidad_cocido ?? null };
  }
  return [...filas.values()];
}

const numero = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export const cantidadesDeFilas = (filas) =>
  filas.flatMap((f) =>
    MOMENTOS.filter((m) => numero(f[m].cantidad) !== null).map((momento) => ({
      momento,
      categoria_id: f.categoria_id,
      alimento_id: f.alimento_id,
      cantidad: numero(f[momento].cantidad),
      cantidad_cocido: f.unidad === 'g' ? numero(f[momento].cocido) : null,
      unidad: f.unidad
    }))
  );
