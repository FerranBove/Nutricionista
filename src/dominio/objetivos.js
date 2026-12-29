// Objetivos (PLAN.md, 2.1). Un valor null o ausente es «sin apuntar», no cero.

export const sinDato = (valor) => valor === null || valor === undefined;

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
  else estado = total === objetivo.valor ? 'al_limite' : 'dentro';

  return {
    total,
    estado,
    sinApuntar,
    incompleto:
      terminado && sinApuntar > 0 && (estado === 'dentro' || estado === 'no_conseguido')
  };
}
