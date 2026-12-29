<script setup>
import { useI18n } from 'vue-i18n';
import Icono from './Icono.vue';

// Clave de i18n; vacía si no hay error
defineProps({ clave: { type: String, default: '' } });
const { t } = useI18n();
</script>

<template>
  <div role="alert">
    <p v-if="clave" class="error"><Icono nombre="aviso" />{{ t(clave) }}</p>
  </div>
</template>

<style scoped>
/* Vacío no ocupa sitio, pero sigue ahí para que el lector de pantalla lo anuncie */
div { display: contents; }
.error { display: flex; gap: 8px; color: var(--superado); font-weight: 700; }
svg { flex: none; }
</style>
