// Si un peso es lo máximo o lo mínimo (PLAN.md, 2.4): todo es máximo, menos la verdura y la fruta.
// En desayuno y merienda las cantidades van dentro de un texto libre: aquí se separan.

const MINIMO = /^(frui?ta|fruites|frutas|verdur|hortali)/i;
const NOMBRA_MINIMO = /(^|[^\p{L}])(frui?ta|fruites|frutas|verdur\p{L}*|hortali\p{L}*)(?!\p{L})/iu;
// «60 g», «120-200 g», «200 ml». No «70 %», «1 iogurt» ni «1/2 l».
const PESO = /(?<![\d/.,])(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(kg|g|ml|l)(?!\p{L})/giu;
// El texto ya lo dice: «mín. 120 g», «como máximo 60 g»
const YA_LO_DICE = /(m[ií]n|m[aàá]x)\p{L}*\.?\s*(de\s+)?$/iu;

// 'min', 'max' o null si no se puede saber, porque mezcla fruta o verdura con otras cosas
export function topeDeGrupo(grupo, texto = '') {
  const partes = grupo.split(/\s+[iyo]\s+|[,/+]/i).map((p) => p.trim()).filter(Boolean);
  const minimos = partes.filter((p) => MINIMO.test(p)).length;
  if (minimos) return minimos === partes.length ? 'min' : null;
  return NOMBRA_MINIMO.test(grupo) || NOMBRA_MINIMO.test(texto) ? null : 'max';
}

// Trozos en orden: [{ texto, tope }], con tope solo en los pesos. De un intervalo queda el
// número que manda: el menor si es un mínimo y el mayor si es un máximo.
export function conTopes(texto, grupo) {
  const tope = topeDeGrupo(grupo, texto);
  const trozos = [];
  let hasta = 0;
  for (const m of tope ? texto.matchAll(PESO) : []) {
    const antes = texto.slice(hasta, m.index);
    if (YA_LO_DICE.test(antes)) continue;
    if (antes) trozos.push({ texto: antes, tope: null });
    const [, uno, otro = uno, unidad] = m;
    trozos.push({ texto: `${tope === 'min' ? uno : otro}\u00a0${unidad}`, tope });
    hasta = m.index + m[0].length;
  }
  if (hasta < texto.length) trozos.push({ texto: texto.slice(hasta), tope: null });
  return trozos;
}

export const tienePesos = (texto) => texto.search(PESO) >= 0;
