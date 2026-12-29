<script setup>
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { anunciar } from '../composables/useAnuncio.js';
import { useEnvio } from '../composables/useEnvio.js';
import { useFormato } from '../composables/useFormato.js';
import { claveError } from '../datos/errores.js';
import { leerNotas, marcarNota } from '../datos/notas.js';
import { aTexto } from '../dominio/fechas.js';
import AvisoError from './AvisoError.vue';

// Las notas del paciente, dentro del Resumen del nutricionista
const { pacienteId } = defineProps({ pacienteId: { type: String, required: true } });
const { t } = useI18n();
const { fechaMedia } = useFormato();
const notas = ref(null);
const errorLectura = ref('');
const { enviando, error, enviar } = useEnvio();

let peticion = 0;
async function leer() {
  const mia = ++peticion;
  errorLectura.value = '';
  try {
    const leidas = await leerNotas(pacienteId);
    if (mia === peticion) notas.value = leidas;
  } catch (e) {
    console.error(e);
    if (mia === peticion) errorLectura.value = claveError(e);
  }
}
leer();
const grupos = computed(() => [false, true].map((tratada) => ({ tratada, notas: notas.value.filter((n) => n.tratada === tratada) })));
const fecha = (n) => fechaMedia(aTexto(new Date(n.created_at)), true);

const seccion = ref(null);
async function marcar(n) {
  const pos = grupos.value[0].notas.indexOf(n);
  if (!(await enviar(() => marcarNota(n.id, !n.tratada)))) return;
  anunciar(t(n.tratada ? 'notas.vuelta_pendiente' : 'notas.marcada'));
  await leer();
  await nextTick();
  // La nota cambia de grupo: el foco va a la pendiente que ocupa su sitio, o al título
  const pendientes = seccion.value?.querySelectorAll('div > ul .boton') ?? [];
  (pendientes[Math.min(Math.max(pos, 0), pendientes.length - 1)] ?? seccion.value?.querySelector('h2'))?.focus();
}
</script>

<template>
  <section ref="seccion" aria-labelledby="titulo-notas">
    <h2 id="titulo-notas" tabindex="-1">{{ t('notas.del_paciente') }}</h2>
    <AvisoError :clave="errorLectura || error" />
    <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!notas" class="secundario">{{ t('comun.cargando') }}</p>
    <template v-if="notas">
      <p v-if="!grupos[0].notas.length" class="secundario">{{ t('notas.nada_pendiente') }}</p>
      <component :is="g.tratada ? 'details' : 'div'" v-for="g in grupos" v-show="g.notas.length" :key="String(g.tratada)">
        <summary v-if="g.tratada">{{ t('notas.tratadas', { n: g.notas.length }, g.notas.length) }}</summary>
        <ul>
          <li v-for="n in g.notas" :key="n.id">
            <div>
              <p class="texto">{{ n.texto }}</p>
              <p class="secundario">{{ fecha(n) }}</p>
            </div>
            <button type="button" class="boton" :disabled="enviando"
              :aria-label="`${t(n.tratada ? 'notas.pendiente' : 'notas.tratar')}: ${n.texto.slice(0, 60)}`" @click="marcar(n)">{{ t(n.tratada ? 'notas.pendiente' : 'notas.tratar') }}</button>
          </li>
        </ul>
      </component>
    </template>
  </section>
</template>

<style scoped>
li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 10px 0; border-bottom: 1px solid var(--linea); }
li > div { flex: 1 1 14rem; min-width: 0; }
.texto { overflow-wrap: anywhere; white-space: pre-line; }
summary { display: flex; align-items: center; min-height: var(--tactil); color: var(--berenjena); text-decoration: underline; cursor: pointer; }
</style>
