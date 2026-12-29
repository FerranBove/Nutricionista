import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';

const direccion = (ruta) => location.origin + ruta;

export const entrar = async (email, password) =>
  comprobar(await supabase.auth.signInWithPassword({ email, password })).session;

// Sin sesión en la respuesta: Supabase pide confirmar el correo antes de entrar
export const registrar = async (email, password) =>
  comprobar(await supabase.auth.signUp({ email, password, options: { emailRedirectTo: direccion('/') } })).session;

export const pedirRecuperacion = async (email) =>
  comprobar(await supabase.auth.resetPasswordForEmail(email, { redirectTo: direccion('/contrasena') }));

export const cambiarContrasena = async (password) => comprobar(await supabase.auth.updateUser({ password }));

// Solo en este dispositivo
export const salir = async () => comprobar({ data: null, ...(await supabase.auth.signOut({ scope: 'local' })) });

export const leerPerfil = async (id) =>
  comprobar(await supabase.from('perfiles').select('id, rol, nombre, idioma').eq('id', id).maybeSingle());

export const cambiarPerfil = async (id, cambios) =>
  comprobarUna(await supabase.from('perfiles').update(cambios).eq('id', id).select('id, rol, nombre, idioma'));

// Identificador de la ficha enlazada con esta cuenta, o null
export const leerFichaId = async (id) =>
  comprobar(await supabase.from('pacientes').select('id').eq('usuario_id', id).maybeSingle())?.id ?? null;

export const aceptarInvitacion = async (token) =>
  comprobar(await supabase.rpc('aceptar_invitacion', { p_token: token }));
