<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEnvio } from '../composables/useEnvio.js';
import { useFormato } from '../composables/useFormato.js';
import { hoy, ponerAlDia } from '../composables/useHoy.js';
import { useSinGuardar } from '../composables/useSinGuardar.js';
import { lunesDe, sumarDias } from '../dominio/fechas.js';
import { pautaVigente } from '../dominio/pauta.js';
import AvisoError from './AvisoError.vue';
import BarraGuardar from './BarraGuardar.vue';
import DialogoConfirmar from './DialogoConfirmar.vue';
import DialogoSinGuardar from './DialogoSinGuardar.vue';

// Formulario de algo que vale desde un lunes: objetivos y pauta.
const { formulario, leer, guardar, quitar, rellenar } = defineProps({
  formulario: { type: Object, required: true },
  leer: { type: Function, required: true }, // () → [{ vigente_desde, … }]
  guardar: { type: Function, required: true }, // (lunes, copia del formulario)
  quitar: { type: Function, required: true }, // (lunes)
  rellenar: { type: Function, required: true }, // (versión, o null para la plantilla)
  avisoPlantilla: { type: String, required: true }
});
const { t } = useI18n();
const { fechaMedia, delDia } = useFormato();

const esteLunes = computed(() => lunesDe(hoy.value));
const siguiente = computed(() => sumarDias(esteLunes.value, 7));
const versiones = ref(null);
// La opción y no la fecha: si llega el lunes con la ficha abierta, sigue siendo «esta semana»
const opcion = ref('esta');
const desde = computed(() => (opcion.value === 'esta' ? esteLunes.value : siguiente.value));
const dialogo = ref(null);
const dialogoQuitar = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(formulario, dialogo);
const guardado = ref(false);
const lectura = useEnvio();
const envio = useEnvio();

const fechas = computed(() => (versiones.value ?? []).map((v) => v.vigente_desde).sort().reverse());
const hayFutura = computed(() => fechas.value.includes(siguiente.value));

function cargarVersion() {
  rellenar(pautaVigente(versiones.value, desde.value));
  marcar();
}
const abrir = () =>
  lectura.enviar(async () => {
    versiones.value = await leer();
    if (hayFutura.value) opcion.value = 'siguiente';
    cargarVersion();
  });
abrir();
// Cambiar la fecha solo cambia desde cuándo valdrá lo que se está viendo,
// salvo que no haya nada tocado: entonces enseña la versión de esa semana.
watch(desde, () => { guardado.value = false; if (!sucio.value) cargarVersion(); });

async function alGuardar() {
  guardado.value = false;
  ponerAlDia();
  const copia = copiar();
  guardado.value = await envio.enviar(() => guardar(desde.value, JSON.parse(copia)));
  if (!guardado.value) return;
  marcar(copia);
  await lectura.enviar(async () => { versiones.value = await leer(); });
}
async function quitarFutura() {
  if (!(await dialogoQuitar.value.preguntar())) return;
  await envio.enviar(async () => {
    await quitar(siguiente.value);
    versiones.value = await leer();
    marcar();
    opcion.value = 'esta';
    cargarVersion();
  });
}
</script>

<template>
  <div v-if="!versiones">
    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="abrir">{{ t('comun.reintentar') }}</button>
    <p v-else class="secundario">{{ t('comun.cargando') }}</p>
  </div>
  <form v-else class="editor" @submit.prevent="alGuardar" @input="guardado = false">
    <p v-if="!versiones.length" class="aviso falta"><strong>{{ t('versiones.sin_guardar') }}</strong> {{ avisoPlantilla }}</p>
    <p v-else-if="!pautaVigente(versiones, esteLunes)" class="aviso falta">{{ t('versiones.empieza', { fecha: fechaMedia(fechas.at(-1), true) }) }}</p>
    <fieldset>
      <legend>{{ t('versiones.desde') }}</legend>
      <label class="marca"><input v-model="opcion" type="radio" value="esta">
        {{ t('versiones.esta_semana', { fecha: fechaMedia(esteLunes) }) }}</label>
      <label class="marca"><input v-model="opcion" type="radio" value="siguiente">
        {{ t('versiones.semana_que_viene', { fecha: fechaMedia(siguiente) }) }}</label>
      <p class="secundario">{{ t('versiones.desde_ayuda') }}</p>
    </fieldset>

    <slot />

    <BarraGuardar :error="envio.error.value" :enviando="envio.enviando.value" :sucio="sucio || !versiones.length" :guardado="guardado">
      <button type="button" class="boton" @click="rellenar(null)">{{ t('versiones.usar_plantilla') }}</button>
      <button v-if="hayFutura" type="button" class="boton" :disabled="envio.enviando.value" @click="quitarFutura">
        {{ t('versiones.quitar', { fecha: delDia(siguiente) }) }}
      </button>
    </BarraGuardar>
    <p v-if="fechas.length" class="secundario">
      {{ t('versiones.guardadas', { fechas: fechas.map((d) => `${fechaMedia(d)} ${d.slice(0, 4)}`).join(' · ') }) }}
    </p>
    <DialogoConfirmar ref="dialogoQuitar" :titulo="t('versiones.quitar_titulo', { fecha: delDia(siguiente) })"
      :texto="t('versiones.quitar_texto')" :accion="t('versiones.quitar_accion')" />
    <DialogoSinGuardar ref="dialogo" />
  </form>
</template>

<style scoped>
.editor { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; max-width: 46rem; }
.aviso { padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }
.falta { border-color: var(--limite); }
</style>
