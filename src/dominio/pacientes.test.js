import { expect, it } from 'vitest';
import { aFormulario, aParametros, edad, estadoInvitacion, filtrarPacientes, formularioVacio } from './pacientes.js';

const P = [
  { nombre: 'Zoe', apellidos: '', archivado: false },
  { nombre: 'Àlex', apellidos: 'Martí Puig', archivado: false },
  { nombre: 'Berta', apellidos: 'Puig', archivado: true }
];

it('busca sin tildes ni mayúsculas, por palabras sueltas, y ordena', () => {
  expect(filtrarPacientes(P, '', false).map((p) => p.nombre)).toEqual(['Àlex', 'Zoe']);
  expect(filtrarPacientes(P, 'puig alex', false).map((p) => p.nombre)).toEqual(['Àlex']);
  expect(filtrarPacientes(P, 'MARTI ', false)).toHaveLength(1);
  expect(filtrarPacientes(P, 'puig', true).map((p) => p.nombre)).toEqual(['Berta']);
  expect(filtrarPacientes(P, 'xyz', false)).toEqual([]);
});

it('calcula la edad en la víspera, el día y tras el cumpleaños', () => {
  expect(edad('1990-05-10', '2026-05-09')).toBe(35);
  expect(edad('1990-05-10', '2026-05-10')).toBe(36);
  expect(edad('2000-02-29', '2026-02-28')).toBe(25);
  expect(edad('2000-02-29', '2026-03-01')).toBe(26);
});

it('estado de la invitación', () => {
  const ahora = new Date('2026-12-29T12:00:00Z');
  const i = { usada_at: null, anulada_at: null, caduca_at: '2026-12-30T00:00:00+00:00' };
  expect(estadoInvitacion([], ahora).estado).toBe('ninguna');
  expect(estadoInvitacion([{ ...i, anulada_at: 'x' }, { ...i, usada_at: 'x' }], ahora).estado).toBe('ninguna');
  expect(estadoInvitacion([i], ahora).estado).toBe('pendiente');
  expect(estadoInvitacion([{ ...i, caduca_at: '2026-12-29T11:59:59+00:00' }], ahora).estado).toBe('caducada');
});

it('una fila pasa por el formulario sin perder nada', () => {
  const fila = {
    nombre: 'Prova', apellidos: '', fecha_nacimiento: null, altura_cm: 170.5, telefono: '', trabajo: '', deporte: '',
    dias_taper: [3, 1], otras_alergias: 'Níquel', notas_privadas: null,
    paciente_alergenos: [{ alergeno_id: 'gluten' }],
    paciente_alimentos: [{ alimento_id: 'kiwi', motivo: 'alergia' }, { alimento_id: 'pollo', motivo: 'no_gusta' }]
  };
  expect(aParametros('id', aFormulario(fila))).toEqual({
    p_id: 'id', p_nombre: 'Prova', p_apellidos: '', p_fecha_nacimiento: null, p_altura_cm: 170.5, p_telefono: '',
    p_trabajo: '', p_deporte: '', p_dias_taper: [1, 3], p_otras_alergias: 'Níquel', p_alergenos: ['gluten'],
    p_alimentos_alergia: ['kiwi'], p_alimentos_no_gusta: ['pollo'], p_notas_privadas: ''
  });
  // Supabase omite los undefined y guardar_ficha no tiene valores por defecto
  expect(Object.values(aParametros(null, formularioVacio()))).not.toContain(undefined);
});
