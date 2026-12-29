// Fechas de calendario como texto AAAA-MM-DD, siempre en hora local.

const dos = (n) => String(n).padStart(2, '0');

export function aTexto(date) {
  return `${date.getFullYear()}-${dos(date.getMonth() + 1)}-${dos(date.getDate())}`;
}

// A mediodía, para que el cambio de hora no pueda mover el día.
export function aDate(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

// Con «de» o «a» y artículo: «del 5…», «al 5…». En catalán, el 1 y el 11 se apostrofan.
export function conArticulo(idioma, preposicion, fecha, texto) {
  const apostrofo = idioma === 'ca' && ['01', '11'].includes(fecha.slice(8));
  return apostrofo ? `${preposicion} l'${texto}` : `${preposicion === 'de' ? 'del' : 'al'} ${texto}`;
}

export function sumarDias(fecha, dias) {
  const date = aDate(fecha);
  date.setDate(date.getDate() + dias);
  return aTexto(date);
}

// 1 = lunes … 7 = domingo
export function diaSemana(fecha) {
  return aDate(fecha).getDay() || 7;
}

export function lunesDe(fecha) {
  return sumarDias(fecha, 1 - diaSemana(fecha));
}

export function diasDeSemana(lunes) {
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}
