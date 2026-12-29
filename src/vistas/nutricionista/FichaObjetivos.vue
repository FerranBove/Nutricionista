<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy, ponerAlDia } from '../../composables/useHoy.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { guardarObjetivos, leerObjetivos, quitarObjetivos } from '../../datos/objetivos.js';
import { lunesDe, sumarDias } from '../../dominio/fechas.js';
import { PLANTILLA_OBJETIVOS, TIPOS } from '../../dominio/objetivos.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t } = useI18n();
const { fechaMedia } = useFormato();

const esteLunes = computed(() => lunesDe(hoy.value));
const siguiente = computed(() => sumarDias(esteLunes.value, 7));
const versiones = ref(null);
const f = reactive({ filas: [] });
// La opción y no la fecha: si llega el lunes con la ficha abierta, sigue siendo «esta semana»
const opcion = ref('esta');
const desde = computed(() => (opcion.value === 'esta' ? esteLunes.value : siguiente.value));
const dialogo = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogo);
const guardado = ref(false);
const lectura = useEnvio();
const envio = useEnvio();

const fechas = computed(() => [...new Set((versiones.value ?? []).map((o) => o.vigente_desde))].sort().reverse());
const hayFutura = computed(() => fechas.value.includes(siguiente.value));
const sinObjetivos = computed(() => versiones.value && !versiones.value.length);

// La última versión hasta ese lunes, o la plantilla; en el orden de la hoja
function rellenar(origen) {
  f.filas = TIPOS.map(({ id }) => {
    const { vigente_desde, ...o } = origen.find((x) => x.tipo_id === id) ?? PLANTILLA_OBJETIVOS.find((x) => x.tipo_id === id);
    return { ...o };
  });
}
function cargarVersion() {
  const fecha = fechas.value.find((d) => d <= desde.value);
  rellenar(fecha ? versiones.value.filter((o) => o.vigente_desde === fecha) : PLANTILLA_OBJETIVOS);
  marcar();
}
const leer = () =>
  lectura.enviar(async () => {
    versiones.value = await leerObjetivos(fila.id);
    if (hayFutura.value) opcion.value = 'siguiente';
    cargarVersion();
  });
leer();
// Cambiar la fecha solo cambia desde cuándo valdrá lo que se está viendo,
// salvo que no haya nada tocado: entonces enseña la versión de esa semana.
watch(desde, () => { guardado.value = false; if (!sucio.value) cargarVersion(); });

// Un objetivo desactivado no enseña sus campos: si quedó a medias, se usa la plantilla
const completar = (o) =>
  o.activo ? o : { ...PLANTILLA_OBJETIVOS.find((x) => x.tipo_id === o.tipo_id), activo: false };

async function guardar() {
  guardado.value = false;
  ponerAlDia();
  const copia = copiar();
  guardado.value = await envio.enviar(() =>
    guardarObjetivos(fila.id, desde.value, JSON.parse(copia).filas.map(completar))
  );
  if (!guardado.value) return;
  marcar(copia);
  await lectura.enviar(async () => { versiones.value = await leerObjetivos(fila.id); });
}
const dialogoQuitar = ref(null);
async function quitarFutura() {
  if (!(await dialogoQuitar.value.preguntar())) return;
  await envio.enviar(async () => {
    await quitarObjetivos(fila.id, siguiente.value);
    versiones.value = await leerObjetivos(fila.id);
    marcar();
    opcion.value = 'esta';
    cargarVersion();
  });
}
const unidad = (o) => TIPOS.find((x) => x.id === o.tipo_id).unidad;
</script>

<template>
  <div v-if="!versiones">
    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else class="secundario">{{ t('comun.cargando') }}</p>
  </div>
  <form v-else class="objetivos" @submit.prevent="guardar" @input="guardado = false">
    <p v-if="sinObjetivos" class="aviso">{{ t('objetivos.plantilla_aviso') }}</p>
    <fieldset class="desde">
      <legend>{{ t('objetivos.desde') }}</legend>
      <label class="marca"><input v-model="opcion" type="radio" value="esta">
        {{ t('objetivos.esta_semana', { fecha: fechaMedia(esteLunes) }) }}</label>
      <label class="marca"><input v-model="opcion" type="radio" value="siguiente">
        {{ t('objetivos.semana_que_viene', { fecha: fechaMedia(siguiente) }) }}</label>
      <p class="secundario">{{ t('objetivos.desde_ayuda') }}</p>
    </fieldset>

    <fieldset v-for="o in f.filas" :key="o.tipo_id" class="objetivo">
      <legend class="solo-lector">{{ t(`tipo.${o.tipo_id}`) }}</legend>
      <label class="marca nombre"><input v-model="o.activo" type="checkbox">{{ t(`tipo.${o.tipo_id}`) }}</label>
      <div v-if="o.activo" class="mandos">
        <select v-model="o.sentido" :aria-label="t('objetivos.sentido')">
          <option value="min">{{ t('objetivos.min') }}</option>
          <option value="max">{{ t('objetivos.max') }}</option>
        </select>
        <input v-model.number="o.valor" type="number" inputmode="numeric" step="1" required
          :min="o.sentido === 'min' ? 1 : 0" :max="o.metrica === 'dias' ? 7 : 10000" :aria-label="t('objetivos.valor')">
        <template v-if="o.metrica === 'dias'">
          <span>{{ t('objetivos.dias_semana') }}</span>
          <label v-if="unidad(o) === 'minutos'" class="umbral">
            <span>{{ t('objetivos.umbral') }}</span>
            <input v-model.number="o.umbral_diario" type="number" inputmode="numeric" step="1" min="1" max="1440" required>
            <span>{{ t('contador.min') }}</span>
          </label>
        </template>
        <select v-else v-model="o.periodo" :aria-label="t('objetivos.periodo')">
          <option value="dia">{{ t('objetivos.dia') }}</option>
          <option value="semana">{{ t('objetivos.semana') }}</option>
        </select>
      </div>
      <p v-else class="secundario">{{ t('objetivo.ninguno') }}</p>
    </fieldset>

    <BarraGuardar :error="envio.error.value" :enviando="envio.enviando.value" :sucio="sucio" :guardado="guardado">
      <button type="button" class="boton" @click="rellenar(PLANTILLA_OBJETIVOS)">{{ t('objetivos.usar_plantilla') }}</button>
      <button v-if="hayFutura" type="button" class="boton" :disabled="envio.enviando.value" @click="quitarFutura">
        {{ t('objetivos.quitar_futura', { fecha: fechaMedia(siguiente) }) }}
      </button>
    </BarraGuardar>
    <p v-if="fechas.length" class="secundario">
      {{ t('objetivos.versiones', { fechas: fechas.map((d) => `${fechaMedia(d)} ${d.slice(0, 4)}`).join(' · ') }) }}
    </p>
    <DialogoConfirmar ref="dialogoQuitar" :titulo="t('objetivos.quitar_titulo', { fecha: fechaMedia(siguiente) })"
      :texto="t('objetivos.quitar_texto')" :accion="t('objetivos.quitar_accion')" />
    <DialogoSinGuardar ref="dialogo" />
  </form>
</template>

<style scoped>
.objetivos { display: grid; gap: 16px; max-width: 46rem; }
.aviso { padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }
.objetivo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  padding: 8px 0;
  border-top: 1px solid var(--linea);
}
.nombre { flex: 1 1 14rem; font-weight: 700; }
.mandos { display: flex; flex: 1 1 18rem; flex-wrap: wrap; align-items: center; gap: 8px; }
.umbral { display: flex; align-items: center; gap: 8px; }
input[type='number'] { width: 5rem; text-align: right; }
</style>
