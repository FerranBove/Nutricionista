<script setup>
import { useI18n } from 'vue-i18n';
import { IDIOMAS } from '../i18n/index.js';

const NOMBRES = { ca: 'Català', es: 'Castellano' };
const { t, locale } = useI18n();
</script>

<template>
  <div class="idioma" role="group" :aria-label="t('app.idioma')">
    <button v-for="i in IDIOMAS" :key="i" type="button" :lang="i" :aria-pressed="locale === i" @click="locale = i">
      {{ NOMBRES[i] }}
    </button>
  </div>
</template>

<style scoped>
.idioma { display: flex; }
button {
  min-height: var(--tactil);
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--tinta-suave);
  font-size: 0.875rem;
}
button[aria-pressed='true'] {
  color: var(--berenjena);
  font-weight: 700;
  text-decoration: underline 2px;
  text-underline-offset: 6px;
}
</style>
