// Lanza el error de una respuesta de Supabase o devuelve sus datos.
export function comprobar({ data, error }) {
  if (error) throw error;
  return data;
}

// Para escrituras que RLS puede dejar en nada sin dar error
export function comprobarUna(respuesta) {
  const filas = comprobar(respuesta);
  if (!filas.length) throw new Error('sin_cambios');
  return filas[0];
}

const POR_CODIGO = {
  invalid_credentials: 'credenciales',
  email_not_confirmed: 'sin_confirmar',
  user_already_exists: 'ya_registrado',
  email_exists: 'ya_registrado',
  weak_password: 'contrasena_debil',
  same_password: 'misma_contrasena',
  over_email_send_rate_limit: 'demasiados_correos',
  over_request_rate_limit: 'demasiados_intentos',
  email_address_invalid: 'correo',
  validation_failed: 'correo',
  signup_disabled: 'registro_cerrado',
  email_address_not_authorized: 'correo_no_autorizado',
  42501: 'permiso',
  23503: 'en_uso',
  PGRST301: 'sesion',
  PGRST303: 'sesion'
};
const POR_MENSAJE = {
  invitacion_no_valida: 'invitacion',
  paciente_no_invitable: 'no_invitable',
  paciente_no_encontrado: 'no_encontrado',
  sin_cambios: 'no_encontrado',
  sin_guardar: 'sin_guardar',
  semana_pasada: 'semana_pasada',
  tablero_cambiado: 'tablero_cambiado',
  tablero_sin_guardar: 'tablero_sin_guardar',
  medicion_repetida: 'medicion_repetida',
  tablero_no_valido: 'generico',
  demasiadas_raciones: 'demasiadas_raciones',
  faltan_datos: 'faltan_datos',
  menu_no_borrador: 'menu_no_borrador',
  menu_no_publicado: 'menu_no_publicado',
  menu_incompleto: 'faltan_datos',
  menu_con_alergenos: 'menu_con_alergenos',
  plato_incompleto: 'plato_incompleto',
  falta_revision: 'falta_revision',
  revision_anticuada: 'revision_anticuada',
  faltan_ingredientes: 'faltan_ingredientes',
  alimento_repetido: 'alimento_repetido'
};

export const esDeRed = (e) =>
  e?.name === 'AuthRetryableFetchError' ||
  /failed to fetch|networkerror|load failed|fetch failed/i.test(e?.message ?? '');

// Clave de i18n con una explicación comprensible
export function claveError(e) {
  const mensaje = e?.message ?? '';
  if (esDeRed(e)) return 'error.conexion';
  if (e?.name === 'AuthSessionMissingError') return 'error.sesion';
  return `error.${POR_MENSAJE[mensaje] ?? POR_CODIGO[e?.code] ?? 'generico'}`;
}
