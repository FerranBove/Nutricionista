import { aDate, aTexto, diasDeSemana, lunesDe, sumarDias } from './fechas.js';
import { evaluarSemana, sinDato } from './objetivos.js';

export const PRIMER_DIA = '2020-01-06'; // el mismo límite que en la base de datos

export const primeroDeMes = (fecha) => `${fecha.slice(0, 7)}-01`;

// El día 1 de otro mes
export function sumarMeses(fecha, meses) {
  const d = aDate(primeroDeMes(fecha));
  d.setMonth(d.getMonth() + meses);
  return aTexto(d);
}

// Los lunes de las semanas que tocan ese mes. Una semana a caballo sale en los dos.
export function semanasDelMes(fecha) {
  const ultimo = sumarDias(sumarMeses(fecha, 1), -1);
  const lunes = [];
  for (let l = lunesDe(primeroDeMes(fecha)); l <= ultimo; l = sumarDias(l, 7)) lunes.push(l);
  return lunes;
}

// Los días que hay que leer para cada vista
export function rango(vista, fecha) {
  if (vista === 'mes') {
    const semanas = semanasDelMes(fecha);
    return [semanas[0], sumarDias(semanas.at(-1), 6)];
  }
  // Un objetivo semanal necesita la semana entera, también al mirar un solo día
  return [lunesDe(fecha), sumarDias(lunesDe(fecha), 6)];
}

// Lleva una fecha de la dirección a algo válido: una real, ni futura ni anterior al límite
export function fechaValida(texto, hoy) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto ?? '') || aTexto(aDate(texto)) !== texto) return hoy;
  if (texto > hoy) return hoy;
  return texto < PRIMER_DIA ? PRIMER_DIA : texto;
}

const inicio = (vista, f) => (vista === 'mes' ? primeroDeMes(f) : vista === 'semana' ? lunesDe(f) : f);
export const haySiguiente = (vista, fecha, hoy) => inicio(vista, fecha) < inicio(vista, hoy);
export const hayAnterior = (vista, fecha) => inicio(vista, fecha) > PRIMER_DIA;

export function mover(vista, fecha, pasos, hoy) {
  const nueva = vista === 'mes' ? sumarMeses(fecha, pasos) : sumarDias(fecha, pasos * (vista === 'dia' ? 1 : 7));
  // En el mes o la semana en curso, la fecha es hoy
  return fechaValida(inicio(vista, nueva) === inicio(vista, hoy) ? hoy : nueva, hoy);
}

// Cómo acabó (o va) un objetivo en una semana, para el resumen del mes:
// cumplido, no_cumplido, en_curso, incompleto, sin_datos, sin_objetivo o futura.
export function cumplimiento(o, lunes, hoy, valorDe) {
  if (lunes > hoy) return { estado: 'futura' };
  if (!o) return { estado: 'sin_objetivo' };
  if (diasDeSemana(lunes).every((d) => sinDato(valorDe(d)))) return { estado: 'sin_datos' };

  const r = evaluarSemana(o, lunes, hoy, valorDe);
  if (o.periodo === 'dia') {
    let estado = 'en_curso';
    if (r.cumplidos === 7) estado = 'cumplido';
    // Si algún día apuntado no se cumplió, los que faltan ya no lo cambian
    else if (r.terminado) estado = r.cumplidos + r.faltan === 7 ? 'incompleto' : 'no_cumplido';
    return { estado, n: r.cumplidos, v: 7 };
  }
  let estado = 'en_curso';
  if (r.estado === 'conseguido') estado = 'cumplido';
  else if (r.estado === 'superado') estado = 'no_cumplido';
  else if (r.terminado) {
    // Un máximo justo en el límite, con días sin apuntar, puede haberse superado
    if (r.incompleto || (r.estado === 'al_limite' && r.faltan > 0)) estado = 'incompleto';
    else estado = r.estado === 'no_conseguido' ? 'no_cumplido' : 'cumplido';
  }
  return { estado, n: r.total, v: o.valor };
}
