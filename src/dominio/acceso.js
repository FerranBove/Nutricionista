// Qué pantalla toca según la sesión. Es comodidad: quien protege los datos es RLS.

export function estadoSesion({ usuario, perfil, tieneFicha }) {
  if (!usuario) return 'anonimo';
  if (perfil?.rol === 'nutricionista') return 'nutricionista';
  return perfil && tieneFicha ? 'paciente' : 'sin_ficha';
}

const INICIO = { anonimo: 'entrar', nutricionista: 'pacientes', paciente: 'hoy', sin_ficha: 'sin_invitacion' };

// `para`: 'todos', 'con_cuenta' o un estado. Sin `para`, la ruta solo reparte.
// Devuelve el nombre de la ruta a la que hay que ir, o null si puede quedarse.
export function redirigir({ name, para }, { estado, recuperando, invitacion }) {
  if (recuperando) return name === 'contrasena' ? null : 'contrasena';
  if (para === 'todos' || para === estado) return null;
  if (para === 'con_cuenta' && estado !== 'anonimo') return null;
  return invitacion ? 'invitacion' : INICIO[estado];
}
