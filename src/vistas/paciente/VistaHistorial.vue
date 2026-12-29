<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Historial from '../../componentes/Historial.vue';
import { useRegistros } from '../../composables/useRegistros.js';
import { fichaId } from '../../composables/useSesion.js';

const { t } = useI18n();
const { guardado, reintentar } = useRegistros();
const historial = ref(null);
// Lo que se guarda con el historial abierto también debe verse
watch(() => guardado.pendientes, (n) => { if (!n) historial.value?.leer(); });
</script>

<template>
  <h1>{{ t('nav.historial') }}</h1>
  <Historial ref="historial" class="historial" :paciente-id="fichaId" :antes="reintentar">
    <template #dia="{ fecha }">
      <RouterLink class="boton" :to="{ name: 'hoy', query: { dia: fecha } }">{{ t('historial.cambiar') }}</RouterLink>
    </template>
  </Historial>
</template>

<style scoped>
.historial { margin-top: 12px; }
.boton { margin-top: 16px; }
</style>
