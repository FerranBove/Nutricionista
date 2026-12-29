// Recoge lo que llega detrás de # y lo borra de la dirección. main.js lo importa
// el primero, para que ni Supabase ni el router lleguen a ver el token.
import { ref } from 'vue';
import { leerFragmento } from '../dominio/enlaces.js';

const CLAVE = 'invitacion';

// sessionStorage: sobrevive a recargar y a registrarse, pero no a cerrar la pestaña
function leer() {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}
function escribir(token) {
  try {
    if (token) sessionStorage.setItem(CLAVE, token);
    else sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento, la invitación dura lo que dure la página
  }
}

export const invitacion = ref(leer());
export const errorEnlace = ref(false);

export function olvidarInvitacion() {
  invitacion.value = null;
  escribir(null);
}

// Indica si había algo que recoger
export function recoger(hash) {
  const f = leerFragmento(hash);
  if (f?.tipo === 'invitacion') {
    invitacion.value = f.token;
    escribir(f.token);
  } else if (f?.tipo === 'error') {
    errorEnlace.value = true;
  } else {
    return false;
  }
  return true;
}

if (recoger(location.hash)) history.replaceState(history.state, '', location.pathname + location.search);
