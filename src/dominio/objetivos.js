// Objetivos (PLAN.md, 2.1). Un valor null o ausente es «sin apuntar», no cero.
import { diasDeSemana, lunesDe, sumarDias } from './fechas.js';

// Los nueve tipos, en el orden de la hoja, con su unidad
export const TIPOS = [
  { id: 'verdura', unidad: 'veces' },
  { id: 'fruta', unidad: 'veces' },
  { id: 'chocolate', unidad: 'veces' },
  { id: 'dulce', unidad: 'veces' },
  { id: 'salado', unidad: 'veces' },
  { id: 'cerveza_vino_refresco', unidad: 'veces' },
  { id: 'destilado', unidad: 'veces' },
  { id: 'cardio', unidad: 'minutos' },
  { id: 'fuerza', unidad: 'si_no' }
];

const objetivo = (tipo_id, sentido, periodo, valor, umbral_diario = null) => ({
  tipo_id, activo: true, sentido, periodo, metrica: umbral_diario ? 'dias' : 'suma', valor, umbral_diario
});
export const PLANTILLA_OBJETIVOS = [
  objetivo('verdura', 'min', 'semana', 11),
  objetivo('fruta', 'min', 'dia', 1),
  objetivo('chocolate', 'max', 'dia', 1),
  objetivo('dulce', 'max', 'semana', 1),
  objetivo('salado', 'max', 'semana', 2),
  objetivo('cerveza_vino_refresco', 'max', 'semana', 4),
  objetivo('destilado', 'max', 'semana', 1),
  objetivo('cardio', 'min', 'semana', 4, 60),
  objetivo('fuerza', 'min', 'semana', 2, 1)
];

export const sinDato = (valor) => valor === null || valor === undefined;

// La versión vigente un lunes: { [tipo_id]: objetivo }. Los desactivados no salen.
export function vigentes(versiones, lunes) {
  const porTipo = {};
  for (const o of versiones) {
    if (o.vigente_desde > lunes) continue;
    if (!porTipo[o.tipo_id] || porTipo[o.tipo_id].vigente_desde < o.vigente_desde) porTipo[o.tipo_id] = o;
  }
  return Object.fromEntries(Object.entries(porTipo).filter(([, o]) => o.activo));
}

// valores: uno por cada día transcurrido del periodo.
export function evaluar(objetivo, valores, terminado = false) {
  const apuntados = valores.filter((v) => !sinDato(v));
  const total =
    objetivo.metrica === 'dias'
      ? apuntados.filter((v) => v >= objetivo.umbral_diario).length
      : apuntados.reduce((suma, v) => suma + v, 0);
  const sinApuntar = valores.length - apuntados.length;

  let estado;
  if (objetivo.sentido === 'min') {
    if (total >= objetivo.valor) estado = 'conseguido';
    else estado = terminado ? 'no_conseguido' : 'en_curso';
  } else if (total > objetivo.valor) estado = 'superado';
  // Con un máximo de cero, no tener nada es estar dentro, no haber llegado al límite
  else estado = total === objetivo.valor && total > 0 ? 'al_limite' : 'dentro';

  return {
    total,
    estado,
    sinApuntar,
    incompleto:
      terminado && sinApuntar > 0 && (estado === 'dentro' || estado === 'no_conseguido')
  };
}

// Un día concreto. valorDe(fecha) da lo apuntado, o null.
export const evaluarDia = (o, dia, hoy, valorDe) => evaluar(o, [valorDe(dia)], dia < hoy);

// La semana entera. Hoy aún se puede apuntar: no cuenta en `faltan`.
export function evaluarSemana(o, lunes, hoy, valorDe) {
  const dias = diasDeSemana(lunes).filter((d) => d <= hoy);
  const terminado = sumarDias(lunes, 6) < hoy;
  const faltan = dias.filter((d) => d < hoy && sinDato(valorDe(d))).length;
  if (o.periodo === 'semana') return { ...evaluar(o, dias.map(valorDe), terminado), terminado, faltan };

  // Un objetivo diario se resume en los días cumplidos. Un día sin apuntar no se
  // da por cumplido, y un mínimo de hoy sin llegar todavía no es un fallo.
  const cumplidos = dias.filter(
    (d) => !sinDato(valorDe(d)) && ['conseguido', 'dentro', 'al_limite'].includes(evaluarDia(o, d, hoy, valorDe).estado)
  ).length;
  return { cumplidos, dias: 7, terminado, faltan, incompleto: terminado && faltan > 0 };
}

export const evaluarPeriodo = (o, dia, hoy, valorDe) =>
  o.periodo === 'dia'
    ? { ...evaluarDia(o, dia, hoy, valorDe), terminado: dia < hoy, faltan: 0 }
    : evaluarSemana(o, lunesDe(dia), hoy, valorDe);
