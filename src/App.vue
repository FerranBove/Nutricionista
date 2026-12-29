<script setup>
import { watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoVersion from './componentes/AvisoVersion.vue';
import BarraNavegacion from './componentes/BarraNavegacion.vue';
import SelectorIdioma from './componentes/SelectorIdioma.vue';
import { mensaje } from './composables/useAnuncio.js';

const { t } = useI18n();
const ruta = useRoute();

watchEffect(() => {
  const seccion = ruta.name ? `${t(`nav.${ruta.name}`)} - ` : '';
  document.title = seccion + t('app.nombre');
});
</script>

<template>
  <a class="saltar" href="#contenido">{{ t('app.saltar') }}</a>
  <div class="app">
    <header class="cabecera">
      <p class="secundario">{{ t('app.muestra') }}</p>
      <SelectorIdioma />
    </header>
    <main id="contenido" tabindex="-1">
      <RouterView />
    </main>
    <BarraNavegacion />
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
  justify-content: space-between;
  gap: 0 12px;
  padding: env(safe-area-inset-top) max(var(--margen), env(safe-area-inset-right)) 0
    max(var(--margen), env(safe-area-inset-left));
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
  .cabecera { grid-area: 1 / 2; justify-content: flex-end; gap: 24px; padding-right: calc(var(--lateral) - 8px); }
  main { grid-area: 2 / 1 / 3 / 3; padding-top: 24px; }
}
</style>
