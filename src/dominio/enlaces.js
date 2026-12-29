// Lo que puede venir detrás de # en la dirección. La invitación usa un nombre
// propio para no confundirse con los enlaces de Supabase (access_token, error).

export function leerFragmento(hash) {
  const p = new URLSearchParams((hash ?? '').replace(/^#/, ''));
  if (p.get('invitacion')) return { tipo: 'invitacion', token: p.get('invitacion') };
  if (p.has('access_token')) return { tipo: 'sesion' };
  if (p.has('error') || p.has('error_code')) return { tipo: 'error' };
  return null;
}

export const crearEnlace = (origen, token) => `${origen}/invitacion#invitacion=${token}`;

// 32 bytes aleatorios en base64url: 43 caracteres sin símbolos que haya que escapar
export function crearToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

// Igual que en aceptar_invitacion: SHA-256 del texto, en hexadecimal
export async function hashToken(token) {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
