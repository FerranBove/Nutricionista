import { useI18n } from 'vue-i18n';
import { aDate, conArticulo, diaSemana, sumarDias } from '../dominio/fechas.js';

const ANO = { year: 'numeric' };
const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function useFormato() {
  const { t, locale } = useI18n();
  const formato = (fecha, opciones) =>
    new Intl.DateTimeFormat(`${locale.value}-ES`, opciones).format(aDate(fecha));

  const enIdioma = (fila, campo) => (locale.value === 'es' && fila[`${campo}_es`]) || fila[`${campo}_ca`];
  const numero = (n) => new Intl.NumberFormat(`${locale.value}-ES`).format(n);
  const conUnidad = (n, unidad) =>
    unidad === 'unidad' ? t('cantidad.unidades', { n: numero(n) }, n) : `${numero(n)}\u00a0${unidad}`;
  const nombreProteina = (id) => t(`proteina.${id ?? 'ninguna'}`);
  const diaLargo = (fecha) => formato(fecha, { weekday: 'long' });
  const cortos = { ca: ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'], es: ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'] };

  const fechaMedia = (fecha, conAno = false) => formato(fecha, { day: 'numeric', month: 'long', ...(conAno && ANO) });
  const articulo = (preposicion) => (fecha, conAno) => conArticulo(locale.value, preposicion, fecha, fechaMedia(fecha, conAno));

  return {
    nombreProteina,
    // Datos bilingües: si falta el castellano, se enseña el catalán
    nombreDe: (fila) => enIdioma(fila, 'nombre'),
    enIdioma,
    conUnidad,
    // Con signo: +0,5 o −0,5. Sin nada con qué comparar, un guion.
    diferencia: (n) => (n === null ? '–' : new Intl.NumberFormat(`${locale.value}-ES`, { signDisplay: 'exceptZero' }).format(n)),
    // Para CantidadPauta: [{ tope, texto }]. Vacío es «sin definir»: nunca se inventa.
    // Las cantidades de la pauta son máximos; la verdura, un mínimo.
    partes(c) {
      if (!c) return [];
      const texto = conUnidad(c.cantidad, c.unidad);
      if (!c.cantidad_cocido) return [{ tope: 'max', texto }];
      return [{ tope: 'max', texto: `${texto} ${t('cantidad.crudo')}` },
        { tope: 'max', texto: `${conUnidad(c.cantidad_cocido, c.unidad)} ${t('cantidad.cocido')}` }];
    },
    gramos: (tope, n) => (n ? [{ tope, texto: conUnidad(n, 'g') }] : []),
    diaLargo,
    // 1 = lunes. El 5/1/2026 lo fue.
    nombreDia: (n) => mayuscula(diaLargo(sumarDias('2026-01-05', n - 1))),
    diaCorto: (fecha) => cortos[locale.value][diaSemana(fecha) - 1],
    fechaLarga: (fecha, conAno = false) =>
      mayuscula(formato(fecha, { weekday: 'long', day: 'numeric', month: 'long', ...(conAno && ANO) }).replace(',', '')),
    fechaMedia,
    // «del 5 de gener» o «de l'11 de gener», y lo mismo con «al»
    delDia: articulo('de'),
    alDia: articulo('a'),
    mayuscula,
    fechaCorta: (fecha, conAno = false) => formato(fecha, { day: 'numeric', month: 'numeric', ...(conAno && { year: '2-digit' }) }),
    mesLargo: (fecha) => mayuscula(formato(fecha, { month: 'long', year: 'numeric' })),
    nombreHueco: (hueco) =>
      `${diaLargo(hueco.fecha)}, ${t(`momento.${hueco.momento}`).toLowerCase()}`
  };
}
