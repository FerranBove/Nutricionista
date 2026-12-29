<script setup>
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Icono from './Icono.vue';

defineProps({ secciones: { type: Array, required: true } });
const { t } = useI18n();
const ruta = useRoute();
</script>

<template>
  <nav :aria-label="t('nav.etiqueta')">
    <RouterLink v-for="s in secciones" :key="s" :to="{ name: s }" :class="{ 'router-link-active': ruta.meta.seccion === s }">
      <Icono :nombre="s" />
      <span>{{ t(`nav.${s}`) }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
nav {
  position: sticky;
  z-index: 5;
  bottom: 0;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  padding-bottom: env(safe-area-inset-bottom);
  border-top: 1px solid var(--linea);
  background: var(--superficie);
}
a {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: var(--alto-nav);
  color: var(--tinta-suave);
  /* Con el texto muy ampliado, las cuatro secciones siguen cabiendo */
  font-size: min(0.875rem, 4.4vw);
  line-height: 1.2;
  text-decoration: none;
}
a:focus-visible { outline-offset: -3px; }
a.router-link-active {
  box-shadow: inset 0 3px var(--berenjena);
  color: var(--berenjena);
  font-weight: 700;
}

@media (min-width: 900px) {
  nav {
    position: static;
    grid-area: 1 / 1;
    display: flex;
    gap: 8px;
    padding: 0 0 0 calc(var(--lateral) - 16px);
    border: 0;
    background: none;
  }
  a { flex-direction: row; gap: 8px; padding: 0 16px; font-size: 1rem; }
}
</style>
