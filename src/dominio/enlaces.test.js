import { expect, it } from 'vitest';
import { crearEnlace, crearToken, hashToken, leerFragmento } from './enlaces.js';

it('distingue la invitación de los enlaces de Supabase', () => {
  expect(leerFragmento('#invitacion=abc-_1')).toEqual({ tipo: 'invitacion', token: 'abc-_1' });
  expect(leerFragmento('#access_token=x&type=recovery')).toEqual({ tipo: 'sesion' });
  expect(leerFragmento('#error=access_denied&error_code=otp_expired')).toEqual({ tipo: 'error' });
  for (const nada of ['', undefined, '#', '#contenido', '#invitacion=']) expect(leerFragmento(nada)).toBeNull();
});

it('el token sobrevive al viaje por el enlace', () => {
  for (let i = 0; i < 200; i++) {
    const token = crearToken();
    expect(token).toMatch(/^[\w-]{43}$/);
    const { hash, pathname } = new URL(crearEnlace('https://ejemplo.dev', token));
    expect(pathname).toBe('/invitacion');
    expect(leerFragmento(hash)).toEqual({ tipo: 'invitacion', token });
  }
});

it('calcula SHA-256 en hexadecimal', async () => {
  expect(await hashToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
