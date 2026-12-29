<script setup>
import { useI18n } from 'vue-i18n';

defineProps({ seccion: { type: String, required: true } });
const { t } = useI18n();
</script>

<template>
  <h1>{{ t(`nav.${seccion}`) }}</h1>
  <p class="texto">{{ t(`proximamente.${seccion}`) }} {{ t('proximamente.estado') }}</p>
  <RouterLink class="boton" :to="{ name: 'semana' }">{{ t('proximamente.ir') }}</RouterLink>
</template>

<style scoped>
.texto { max-width: 34rem; margin: 12px 0 24px; }
.boton { display: inline-flex; align-items: center; text-decoration: none; }
</style>
