import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import ca from './ca.json';
import es from './es.json';

const CLAVE = 'idioma';
export const IDIOMAS = ['ca', 'es'];

// El navegador puede tener bloqueado el almacenamiento: entonces no se recuerda.
function leer() {
  try {
    const guardado = localStorage.getItem(CLAVE);
    return IDIOMAS.includes(guardado) ? guardado : 'ca';
  } catch {
    return 'ca';
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: leer(),
  fallbackLocale: 'ca',
  messages: { ca, es }
});

watch(
  i18n.global.locale,
  (idioma) => {
    document.documentElement.lang = idioma;
    try {
      localStorage.setItem(CLAVE, idioma);
    } catch {
      // Sin almacenamiento, el idioma dura lo que dure la página
    }
  },
  { immediate: true }
);
