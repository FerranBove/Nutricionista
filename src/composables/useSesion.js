import { computed, ref, watch } from 'vue';
import * as datos from '../datos/acceso.js';
import { estadoSesion } from '../dominio/acceso.js';
import { i18n } from '../i18n/index.js';
import { supabase } from '../supabase.js';
import { invitacion, olvidarInvitacion } from './useEnlace.js';

const usuario = ref(null);
const perfil = ref(null);
// La ficha del paciente que ha iniciado sesión
export const fichaId = ref(null);
const recuperando = ref(false);
const errorCarga = ref(false);
const errorIdioma = ref(false);
const estado = computed(() =>
  estadoSesion({ usuario: usuario.value, perfil: perfil.value, tieneFicha: Boolean(fichaId.value) })
);

let carga = null;
let destinoSalida = '/entrar';
// Quien tenga algo a medio guardar lo termina antes de cerrar la sesión
const antesDeSalir = [];
export const alSalir = (accion) => antesDeSalir.push(accion);

function recibir(sesion) {
  const nuevo = sesion?.user ?? null;
  // Al salir o cambiar de cuenta, también desde otra pestaña, se recarga la
  // página: así no queda en memoria nada de la persona anterior.
  if (usuario.value && usuario.value.id !== nuevo?.id) {
    location.replace(destinoSalida);
    return;
  }
  usuario.value = nuevo;
}

// Aquí dentro no se puede llamar a Supabase: se quedaría esperándose a sí mismo
supabase.auth.onAuthStateChange((evento, sesion) => {
  if (evento === 'PASSWORD_RECOVERY') recuperando.value = true;
  recibir(sesion);
});

const inicial = supabase.auth.getSession().then(({ data, error }) => {
  if (error?.name === 'AuthRetryableFetchError') errorCarga.value = true;
  recibir(data.session);
});

async function cargar() {
  try {
    const leido = await datos.leerPerfil(usuario.value.id);
    fichaId.value = leido?.rol === 'paciente' ? await datos.leerFichaId(usuario.value.id) : null;
    perfil.value = leido;
    if (leido) i18n.global.locale.value = leido.idioma;
    errorCarga.value = false;
  } catch (error) {
    console.error(error);
    errorCarga.value = true;
    carga = null;
  }
}

// Espera a saber quién es y qué puede ver
export async function preparar() {
  await inicial;
  if (usuario.value) await (carga ??= cargar());
}

watch(i18n.global.locale, async (idioma) => {
  if (!perfil.value || perfil.value.idioma === idioma) return;
  try {
    perfil.value = await datos.cambiarPerfil(perfil.value.id, { idioma });
    errorIdioma.value = false;
  } catch (error) {
    console.error(error);
    errorIdioma.value = true;
  }
});

async function recargar() {
  carga = null;
  await preparar();
}

export function useSesion() {
  return {
    usuario, perfil, estado, recuperando, errorCarga, errorIdioma,
    async entrar(email, contrasena) {
      recibir(await datos.entrar(email, contrasena));
    },
    // Indica si ya ha entrado; si no, falta confirmar el correo
    async registrar(email, contrasena) {
      const sesion = await datos.registrar(email, contrasena);
      recibir(sesion);
      return Boolean(sesion);
    },
    async salir({ conservarInvitacion = false, sinGuardar = false } = {}) {
      for (const accion of antesDeSalir) await accion(sinGuardar);
      destinoSalida = conservarInvitacion ? '/invitacion' : '/entrar';
      await datos.salir();
      if (!conservarInvitacion) olvidarInvitacion();
      recibir(null);
    },
    async cambiarContrasena(contrasena) {
      await datos.cambiarContrasena(contrasena);
      recuperando.value = false;
    },
    async cambiarNombre(nombre) {
      perfil.value = await datos.cambiarPerfil(perfil.value.id, { nombre });
    },
    async aceptarInvitacion() {
      const esNuevo = !perfil.value;
      const idioma = i18n.global.locale.value;
      try {
        await datos.aceptarInvitacion(invitacion.value);
      } catch (error) {
        if (error.message !== 'invitacion_no_valida') throw error;
        // Puede que un intento anterior sí funcionara y se perdiera la respuesta
        await recargar();
        olvidarInvitacion();
        if (estado.value !== 'paciente') throw error;
        return;
      }
      olvidarInvitacion();
      // El perfil nace en catalán: se conserva el idioma que ya había elegido
      if (esNuevo && idioma !== 'ca') {
        await datos.cambiarPerfil(usuario.value.id, { idioma }).catch((error) => console.error(error));
      }
      await recargar();
    }
  };
}
