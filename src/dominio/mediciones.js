// Peso y medidas (PLAN.md, pantalla Evolución). Los decimales llegan como número.
import { lunesDe, sumarDias } from './fechas.js';
import { cumplimiento } from './historial.js';

export const MEDIDAS = [
  { id: 'peso_kg', unidad: 'kg' },
  { id: 'cintura_max_cm', unidad: 'cm' },
  { id: 'cintura_min_cm', unidad: 'cm' },
  { id: 'cadera_cm', unidad: 'cm' }
];

// Sin restos de coma flotante: 70.3 − 70.1 = 0.2
const resta = (a, b) => Math.round((a - b) * 100) / 100;

// De la más reciente a la más antigua, cada valor con su diferencia respecto al
// anterior y al primero que haya de esa misma medida. null = sin dato o sin comparación.
export function conDiferencias(mediciones) {
  const orden = mediciones.toSorted((a, b) => a.fecha.localeCompare(b.fecha));
  const primero = {};
  const anterior = {};
  return orden.map((m) => {
    const valores = {};
    for (const { id } of MEDIDAS) {
      const v = m[id];
      const hay = v !== null && v !== undefined;
      valores[id] = {
        valor: hay ? v : null,
        anterior: hay && id in anterior ? resta(v, anterior[id]) : null,
        primero: hay && id in primero ? resta(v, primero[id]) : null
      };
      if (!hay) continue;
      primero[id] ??= v;
      anterior[id] = v;
    }
    return { id: m.id, fecha: m.fecha, valores };
  }).reverse();
}

export const puntos = (mediciones, medida) =>
  mediciones.filter((m) => m[medida] !== null && m[medida] !== undefined)
    .map((m) => ({ fecha: m.fecha, valor: m[medida] }))
    .toSorted((a, b) => a.fecha.localeCompare(b.fecha));

// Qué fechas se escriben bajo una gráfica de `ancho` píxeles: la primera, la última y las
// que queden al menos a `minimo` píxeles de sus vecinas. `dias`: números, en orden.
export function etiquetasEje(dias, ancho, minimo) {
  const ultimo = dias.at(-1);
  const escala = ancho / (ultimo - dias[0]);
  const elegidos = [dias[0]];
  for (const d of dias.slice(1, -1)) {
    if ((d - elegidos.at(-1)) * escala >= minimo && (ultimo - d) * escala >= minimo) elegidos.push(d);
  }
  return [...elegidos, ultimo];
}

// La medición desde la que se resume: la última con alguna semana entera ya terminada.
// Así, en plena visita, la que se acaba de apuntar no deja el resumen vacío.
export const medicionDeResumen = (fechas, hoy) => {
  const orden = fechas.toSorted();
  return orden.findLast((f) => semanasDesde(f, hoy, 1).length) ?? orden.at(-1) ?? null;
};

// Las semanas enteras ya terminadas desde un día: la que lo contiene no cuenta,
// salvo que sea lunes. Como mucho, las últimas `maximo`.
export function semanasDesde(fecha, hoy, maximo = 26) {
  const primera = lunesDe(fecha) === fecha ? fecha : sumarDias(lunesDe(fecha), 7);
  const semanas = [];
  for (let l = sumarDias(lunesDe(hoy), -7); l >= primera && semanas.length < maximo; l = sumarDias(l, -7)) semanas.unshift(l);
  return semanas;
}

// Cuántas semanas se cumplió un objetivo: { cumplidas, falladas, incompletas, total }.
// Las semanas sin objetivo no cuentan.
export function cumplimientoDesde(semanas, hoy, objetivoDe, valorDe) {
  const r = { cumplidas: 0, falladas: 0, incompletas: 0, total: 0 };
  for (const lunes of semanas) {
    const { estado } = cumplimiento(objetivoDe(lunes), lunes, hoy, valorDe);
    if (estado === 'sin_objetivo') continue;
    r.total++;
    if (estado === 'cumplido') r.cumplidas++;
    else if (estado === 'no_cumplido') r.falladas++;
    else r.incompletas++;
  }
  return r;
}
