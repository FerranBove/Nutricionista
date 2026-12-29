import { expect, it } from 'vitest';
import ca from '../i18n/ca.json';
import { claveError, comprobar, comprobarUna } from './errores.js';

it('traduce los errores conocidos y deja un texto general para el resto', () => {
  expect(claveError({ code: 'invalid_credentials', message: 'x' })).toBe('error.credenciales');
  expect(claveError({ code: 'P0001', message: 'invitacion_no_valida' })).toBe('error.invitacion');
  expect(claveError({ code: '', message: 'TypeError: Failed to fetch' })).toBe('error.conexion');
  expect(claveError({ name: 'AuthRetryableFetchError', message: '{}' })).toBe('error.conexion');
  expect(claveError(new Error('sin_cambios'))).toBe('error.no_encontrado');
  expect(claveError(undefined)).toBe('error.generico');
  expect(ca.error.generico).toBeTruthy();
});

it('ningún error pasa en silencio', () => {
  expect(() => comprobar({ data: null, error: new Error('x') })).toThrow('x');
  expect(comprobar({ data: [], error: null })).toEqual([]);
  expect(() => comprobarUna({ data: [], error: null })).toThrow('sin_cambios');
});
