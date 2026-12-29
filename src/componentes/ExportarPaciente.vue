<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEnvio } from '../composables/useEnvio.js';
import { hoy } from '../composables/useHoy.js';
import { leerTodo } from '../datos/exportar.js';
import { exportacion, nombreArchivo } from '../dominio/exportacion.js';
import { nombreCompleto } from '../dominio/pacientes.js';
import AvisoError from './AvisoError.vue';

// sucio: hay cambios en la ficha sin guardar, que no saldrían en el archivo
const { fila, sucio } = defineProps({ fila: { type: Object, required: true }, sucio: Boolean });
const { t } = useI18n();
const { enviando, error, enviar } = useEnvio();
const conPrivadas = ref(false);
const hecho = ref(false);
watch(conPrivadas, () => { hecho.value = false; });

function descargar(texto, nombre) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const enlace = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Safari necesita que la dirección siga viva un momento
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
async function exportar() {
  hecho.value = false;
  hecho.value = await enviar(async () => {
    const datos = exportacion(await leerTodo(fila.id), { hoy: hoy.value, notasPrivadas: conPrivadas.value });
    descargar(JSON.stringify(datos, null, 2), nombreArchivo(nombreCompleto(fila), hoy.value));
  });
}
</script>

<template>
  <section class="exportar" aria-labelledby="titulo-exportar">
    <h2 id="titulo-exportar">{{ t('exportar.titulo') }}</h2>
    <p class="secundario">{{ t('exportar.texto') }}</p>
    <label class="marca"><input v-model="conPrivadas" type="checkbox">{{ t('exportar.privadas') }}</label>
    <p v-if="sucio">{{ t('exportar.sin_guardar') }}</p>
    <AvisoError :clave="error" />
    <div class="botones">
      <button type="button" class="boton" :disabled="enviando || sucio" @click="exportar">{{ t(enviando ? 'exportar.preparando' : 'exportar.accion') }}</button>
      <p role="status"><span v-if="hecho" class="bien">{{ t('exportar.hecho') }}</span></p>
    </div>
  </section>
</template>

<style scoped>
.exportar { display: grid; gap: 8px; max-width: 46rem; margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--linea); }
</style>
