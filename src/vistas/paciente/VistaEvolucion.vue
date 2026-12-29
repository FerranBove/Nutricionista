<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import Evolucion from '../../componentes/Evolucion.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { fichaId } from '../../composables/useSesion.js';
import { leerMediciones } from '../../datos/mediciones.js';

const { t } = useI18n();
const mediciones = ref(null);
const { error, enviar } = useEnvio();
const leer = () => enviar(async () => { mediciones.value = await leerMediciones(fichaId.value); });
leer();
</script>

<template>
  <h1>{{ t('nav.evolucion') }}</h1>
  <p class="secundario">{{ t('medidas.quien') }}</p>
  <RouterLink class="enlace notas" :to="{ name: 'notas' }">{{ t('notas.titulo') }}</RouterLink>
  <AvisoError :clave="error" />
  <button v-if="error" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
  <p v-else-if="!mediciones" class="secundario">{{ t('comun.cargando') }}</p>
  <Evolucion v-else :mediciones="mediciones" />
</template>

<style scoped>
.notas { display: inline-flex; align-items: center; min-height: var(--tactil); margin-bottom: 8px; }
</style>
