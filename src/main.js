// El primero: quita el token de la dirección antes de que nadie más la lea
import './composables/useEnlace.js';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './estilos/variables.css';
import './estilos/base.css';
import { createApp } from 'vue';
import App from './App.vue';
import { i18n } from './i18n/index.js';
import { rutas } from './rutas.js';

createApp(App).use(i18n).use(rutas).mount('#app');
