<script setup>
import { computed, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import AvisoError from './componentes/AvisoError.vue';
import AvisoGuardado from './componentes/AvisoGuardado.vue';
import AvisoVersion from './componentes/AvisoVersion.vue';
import BarraNavegacion from './componentes/BarraNavegacion.vue';
import Icono from './componentes/Icono.vue';
import SelectorIdioma from './componentes/SelectorIdioma.vue';
import { mensaje } from './composables/useAnuncio.js';
import { useSesion } from './composables/useSesion.js';

const { t } = useI18n();
const ruta = useRoute();
const router = useRouter();
const { usuario, estado, recuperando, errorCarga, errorIdioma } = useSesion();
const recargar = () => location.reload();

const SECCIONES = { paciente: ['hoy', 'semana', 'menu', 'evolucion'], nutricionista: ['pacientes'] };
const secciones = computed(() => (errorCarga.value ? [] : (SECCIONES[estado.value] ?? [])));

// Llegan sin navegar: el enlace de recuperar la contraseña y entrar desde otra pestaña
watch(recuperando, (si) => { if (si) router.push({ name: 'contrasena' }); });
watch(usuario, (hay) => { if (hay && ruta.meta.para === 'anonimo') router.replace('/'); });

watchEffect(() => {
  const seccion = ruta.meta.titulo ? `${t(ruta.meta.titulo)} - ` : '';
  document.title = seccion + t('app.nombre');
});
</script>

<template>
  <a class="saltar" href="#contenido">{{ t('app.saltar') }}</a>
  <div class="app">
    <header class="cabecera">
      <p v-if="ruta.meta.muestra" class="secundario muestra">{{ t('app.muestra') }}</p>
      <SelectorIdioma />
      <RouterLink v-if="usuario" class="perfil" :to="{ name: 'perfil' }"><Icono nombre="perfil" />{{ t('nav.perfil') }}</RouterLink>
    </header>
    <main id="contenido" tabindex="-1">
      <AvisoError :clave="errorIdioma ? 'error.idioma' : ''" />
      <div v-if="errorCarga" class="formulario">
        <AvisoError clave="error.carga" />
        <button type="button" class="boton" @click="recargar">{{ t('comun.reintentar') }}</button>
      </div>
      <p v-else-if="!ruta.name" class="secundario">{{ t('comun.cargando') }}</p>
      <RouterView v-else />
      <AvisoGuardado v-if="estado === 'paciente'" />
    </main>
    <BarraNavegacion v-if="secciones.length" :secciones="secciones" />
  </div>
  <AvisoVersion />
  <p class="solo-lector" role="status">{{ mensaje }}</p>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}
.cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0 12px;
  padding: env(safe-area-inset-top) max(var(--margen), env(safe-area-inset-right)) 0
    max(var(--margen), env(safe-area-inset-left));
}
.muestra { margin-right: auto; }
.perfil {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: var(--tactil);
  color: var(--berenjena);
  font-size: 0.875rem;
  text-decoration: none;
}
main {
  flex: 1;
  width: 100%;
  max-width: 75rem;
  margin: 0 auto;
  padding: 4px max(var(--margen), env(safe-area-inset-right)) 24px
    max(var(--margen), env(safe-area-inset-left));
}
main:focus { outline: none; }
.saltar {
  position: absolute;
  z-index: 20;
  left: 8px;
  top: -100px;
  padding: 12px 16px;
  background: var(--superficie);
  color: var(--berenjena);
}
.saltar:focus { top: 8px; }

/* En ordenador la navegación sube a la cabecera */
@media (min-width: 900px) {
  .app { display: grid; grid-template: auto 1fr / auto 1fr; }
  .muestra { margin-right: 0; }
  .cabecera { grid-area: 1 / 2; justify-content: flex-end; gap: 24px; padding-right: calc(var(--lateral) - 8px); }
  main { grid-area: 2 / 1 / 3 / 3; padding-top: 24px; }
}
</style>
