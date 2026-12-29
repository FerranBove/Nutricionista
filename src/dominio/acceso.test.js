import { expect, it } from 'vitest';
import { estadoSesion, redirigir } from './acceso.js';

const usuario = { id: '1' };

it('deduce el estado de la sesión', () => {
  expect(estadoSesion({ usuario: null })).toBe('anonimo');
  expect(estadoSesion({ usuario, perfil: null })).toBe('sin_ficha');
  expect(estadoSesion({ usuario, perfil: { rol: 'paciente' }, tieneFicha: false })).toBe('sin_ficha');
  expect(estadoSesion({ usuario, perfil: { rol: 'paciente' }, tieneFicha: true })).toBe('paciente');
  expect(estadoSesion({ usuario, perfil: { rol: 'nutricionista' }, tieneFicha: false })).toBe('nutricionista');
});

const HOY = { name: 'hoy', para: 'paciente' };
const PACIENTES = { name: 'pacientes', para: 'nutricionista' };
const ENTRAR = { name: 'entrar', para: 'anonimo' };
const PERFIL = { name: 'perfil', para: 'con_cuenta' };
const RAIZ = { name: 'inicio' };

it('cada estado ve solo sus pantallas', () => {
  expect(redirigir(HOY, { estado: 'paciente' })).toBeNull();
  expect(redirigir(HOY, { estado: 'nutricionista' })).toBe('pacientes');
  expect(redirigir(HOY, { estado: 'anonimo' })).toBe('entrar');
  expect(redirigir(HOY, { estado: 'sin_ficha' })).toBe('sin_invitacion');
  expect(redirigir(PACIENTES, { estado: 'paciente' })).toBe('hoy');
  expect(redirigir(ENTRAR, { estado: 'anonimo' })).toBeNull();
  expect(redirigir(ENTRAR, { estado: 'paciente' })).toBe('hoy');
  expect(redirigir(PERFIL, { estado: 'sin_ficha' })).toBeNull();
  expect(redirigir(PERFIL, { estado: 'anonimo' })).toBe('entrar');
});

it('una invitación pendiente tiene preferencia al repartir, sin impedir entrar ni registrarse', () => {
  for (const estado of ['anonimo', 'sin_ficha', 'nutricionista', 'paciente']) {
    expect(redirigir(RAIZ, { estado, invitacion: true })).toBe('invitacion');
  }
  expect(redirigir(ENTRAR, { estado: 'anonimo', invitacion: true })).toBeNull();
});

it('al recuperar la contraseña no se sale de esa pantalla', () => {
  expect(redirigir(HOY, { estado: 'paciente', recuperando: true })).toBe('contrasena');
  expect(redirigir({ name: 'contrasena', para: 'todos' }, { estado: 'paciente', recuperando: true })).toBeNull();
});
