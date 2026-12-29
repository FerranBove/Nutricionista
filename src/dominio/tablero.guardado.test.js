import { expect, it } from 'vitest';
import {
  DETALLE_VACIO, borrarRegistro, buscarHueco, claveHueco, comidaParaGuardar, crearTablero, detallar,
  detalleTrasCorregir, huecosGuardados, huecosParaGuardar, racionesDeVerdura, registrar, tieneDetalle, totalVerdura
} from './tablero.js';

const LUNES = '2026-12-28';
const PAUTA = { huevo: 1, pescado_azul: 1 };
const MENU = ['pescado_azul', null, null, 'huevo'];
const lunes = claveHueco(LUNES, 'comida');

// Lo que hace la función de la base de datos con lo que recibe
const leer = (t, comidas) => huecosGuardados(LUNES, huecosParaGuardar(t), comidas.map((c) => comidaParaGuardar(t, c)));

it('el ejemplo del lunes se guarda, se lee igual y se puede deshacer', () => {
  let t = registrar(crearTablero(LUNES, PAUTA, MENU), lunes, 'huevo', LUNES).tablero;
  t = detallar(t, lunes, { ...DETALLE_VACIO, raciones_verdura: 2, nota: 'Truita' });
  const leido = { pauta: PAUTA, huecos: leer(t, [lunes]) };
  expect(leido).toEqual(t);
  expect(leido.huecos.filter((h) => h.sugerida).map((h) => h.sugerida)).toEqual(['pescado_azul']);
  const deshecho = borrarRegistro(leido, lunes);
  expect(buscarHueco(deshecho, lunes).prevista).toBe('pescado_azul');
  expect(comidaParaGuardar(deshecho, lunes)).toEqual({ fecha: LUNES, momento: 'comida', borrar: true });
});
it('corregir la proteína borra solo su parte del detalle', () => {
  const detalle = { ...DETALLE_VACIO, alimento_proteina_id: 'huevo', cantidad_proteina: 2, unidad_proteina: 'unidad', nota: 'x' };
  expect(detalleTrasCorregir({ proteina: 'huevo', detalle }, 'queso')).toEqual({ ...DETALLE_VACIO, nota: 'x' });
  expect(detalleTrasCorregir({ proteina: 'huevo', detalle }, 'huevo')).toBe(detalle);
  expect(detalleTrasCorregir(null, 'huevo')).toEqual(DETALLE_VACIO);
});
it('no se detalla una comida sin registrar', () => {
  const t = crearTablero(LUNES, PAUTA, MENU);
  expect(detallar(t, lunes, DETALLE_VACIO)).toBe(t);
  expect(tieneDetalle({ detalle: DETALLE_VACIO })).toBe(false);
  expect(tieneDetalle({ detalle: { ...DETALLE_VACIO, raciones_verdura: 0 } })).toBe(true);
});
it('la verdura suma la manual y la detallada; «Lo he comido» no suma', () => {
  const t = registrar(crearTablero(LUNES, PAUTA, MENU), lunes, 'huevo', LUNES).tablero;
  expect(racionesDeVerdura(t.huecos)).toBe(0);
  expect(racionesDeVerdura(detallar(t, lunes, { ...DETALLE_VACIO, raciones_verdura: 1 }).huecos)).toBe(1);
  expect([totalVerdura(null, 0), totalVerdura(0, 0), totalVerdura(null, 1), totalVerdura(2, 1)]).toEqual([null, 0, 1, 3]);
});
