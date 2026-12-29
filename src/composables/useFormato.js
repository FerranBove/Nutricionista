import { useI18n } from 'vue-i18n';
import { aDate, diaSemana } from '../dominio/fechas.js';

const ANO = { year: 'numeric' };
const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function useFormato() {
  const { t, locale } = useI18n();
  const formato = (fecha, opciones) =>
    new Intl.DateTimeFormat(`${locale.value}-ES`, opciones).format(aDate(fecha));

  const nombreProteina = (id) => t(`proteina.${id ?? 'ninguna'}`);
  const diaLargo = (fecha) => formato(fecha, { weekday: 'long' });
  const cortos = { ca: ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'], es: ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'] };

  return {
    nombreProteina,
    // Datos bilingües: si falta el castellano, se enseña el catalán
    nombreDe: (fila) => (locale.value === 'es' && fila.nombre_es) || fila.nombre_ca,
    diaLargo,
    diaCorto: (fecha) => cortos[locale.value][diaSemana(fecha) - 1],
    fechaLarga: (fecha, conAno = false) =>
      mayuscula(formato(fecha, { weekday: 'long', day: 'numeric', month: 'long', ...(conAno && ANO) }).replace(',', '')),
    fechaMedia: (fecha, conAno = false) => formato(fecha, { day: 'numeric', month: 'long', ...(conAno && ANO) }),
    fechaCorta: (fecha) => formato(fecha, { day: 'numeric', month: 'numeric' }),
    mesLargo: (fecha) => mayuscula(formato(fecha, { month: 'long', year: 'numeric' })),
    nombreHueco: (hueco) =>
      `${diaLargo(hueco.fecha)}, ${t(`momento.${hueco.momento}`).toLowerCase()}`
  };
}
