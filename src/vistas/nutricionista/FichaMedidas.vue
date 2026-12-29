<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import Evolucion from '../../componentes/Evolucion.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { hoy } from '../../composables/useHoy.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { claveError } from '../../datos/errores.js';
import { borrarMedicion, guardarMedicion, leerMediciones } from '../../datos/mediciones.js';
import { MEDIDAS } from '../../dominio/mediciones.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t } = useI18n();

const mediciones = ref(null);
const errorLectura = ref('');
// Tras escribir se vuelve a leer siempre; si había otra lectura a medias, ya no vale
let peticion = 0;
async function leer() {
  const mia = ++peticion;
  errorLectura.value = '';
  try {
    const leidas = await leerMediciones(fila.id);
    if (mia === peticion) mediciones.value = leidas;
  } catch (e) {
    console.error(e);
    if (mia === peticion) errorLectura.value = claveError(e);
  }
}
leer();

// Un campo numérico vacío vale '', también al borrar lo escrito
const VACIA = { peso_kg: '', cintura_max_cm: '', cintura_min_cm: '', cadera_cm: '' };
const editando = ref(null); // id de la medición que se corrige
const f = reactive({ fecha: hoy.value, ...VACIA });
const dialogo = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogo);
const guardado = ref(false);
const envio = useEnvio();
const borrado = useEnvio();
// Mientras se guarda o se borra no se puede tocar nada: se perdería al acabar
const ocupado = computed(() => envio.enviando.value || borrado.enviando.value);
const formulario = ref(null);

function rellenar(m) {
  editando.value = m?.id ?? null;
  envio.error.value = '';
  Object.assign(f, { fecha: m?.fecha ?? hoy.value }, VACIA, m && Object.fromEntries(MEDIDAS.map(({ id }) => [id, m[id] ?? ''])));
  marcar();
}
// La pantalla puede quedarse abierta de un día para otro
watch(hoy, () => { if (!sucio.value && !editando.value) rellenar(null); });
const oNulo = (v) => (v === '' ? null : v);
const hayAlgo = computed(() => MEDIDAS.some(({ id }) => oNulo(f[id]) !== null));

async function guardar() {
  guardado.value = false;
  const copia = JSON.parse(copiar());
  const datos = { fecha: copia.fecha, ...Object.fromEntries(MEDIDAS.map(({ id }) => [id, oNulo(copia[id])])) };
  if (!(await envio.enviar(() => guardarMedicion(fila.id, editando.value, datos)))) return;
  rellenar(null);
  guardado.value = true;
  await leer();
}
async function editar(id) {
  if (sucio.value && !(await dialogo.value.preguntar())) return;
  guardado.value = false;
  rellenar(mediciones.value.find((m) => m.id === id));
  enfocar();
}
async function enfocar() {
  await nextTick();
  formulario.value.querySelector('input').focus();
}
function cancelar() {
  rellenar(null);
  enfocar();
}
const dialogoBorrar = ref(null);
const lista = ref(null);
const fechaBorrar = ref('');
async function borrar(id, fecha) {
  fechaBorrar.value = fecha;
  await nextTick();
  if (!(await dialogoBorrar.value.preguntar())) return;
  guardado.value = false;
  if (!(await borrado.enviar(() => borrarMedicion(id)))) {
    // La fila puede estar muy abajo: que se vea el error
    await nextTick();
    lista.value.scrollIntoView({ block: 'start' });
    return;
  }
  if (editando.value === id) rellenar(null);
  await leer();
  // El botón pulsado ya no existe
  await nextTick();
  lista.value.focus({ preventScroll: true });
}
</script>

<template>
  <form ref="formulario" class="medicion" @submit.prevent="guardar" @input="guardado = false">
    <h2>{{ t(editando ? 'medidas.corregir' : 'medidas.nueva') }}</h2>
    <fieldset class="campos" :disabled="ocupado">
      <label class="campo fecha"><span>{{ t('medidas.fecha') }}</span>
        <input v-model="f.fecha" type="date" min="2000-01-01" :max="hoy" required></label>
      <label v-for="m in MEDIDAS" :key="m.id" class="campo"><span>{{ t(`medida.${m.id}`) }} ({{ m.unidad }})</span>
        <input v-model.number="f[m.id]" type="number" inputmode="decimal" :step="m.id === 'peso_kg' ? 0.01 : 0.1"
          :min="m.id === 'peso_kg' ? 1 : 10" :max="m.id === 'peso_kg' ? 500 : (m.id === 'cintura_min_cm' && f.cintura_max_cm) || 400"></label>
    </fieldset>
    <BarraGuardar :error="envio.error.value" :enviando="envio.enviando.value" :sucio="sucio" :guardado="guardado" :bloqueado="!hayAlgo || ocupado">
      <button v-if="editando" type="button" class="boton" :disabled="ocupado" @click="cancelar">{{ t('comun.cancelar') }}</button>
    </BarraGuardar>
  </form>

  <section ref="lista" tabindex="-1" :aria-label="t('medidas.lista')">
  <AvisoError :clave="borrado.error.value" />
  <AvisoError :clave="errorLectura" />
  <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
  <p v-else-if="!mediciones" class="secundario">{{ t('comun.cargando') }}</p>
  <Evolucion v-if="mediciones" :mediciones="mediciones">
    <template #acciones="{ id, fecha }">
      <button type="button" class="boton boton-texto" :disabled="ocupado" :aria-label="t('medidas.corregir_de', { fecha })" @click="editar(id)">{{ t('comida.corregir') }}</button>
      <button type="button" class="boton boton-texto" :disabled="ocupado" :aria-label="t('medidas.borrar_de', { fecha })" @click="borrar(id, fecha)">{{ t('medidas.borrar') }}</button>
    </template>
  </Evolucion>
  </section>
  <DialogoConfirmar ref="dialogoBorrar" :titulo="t('medidas.borrar_titulo', { fecha: fechaBorrar })"
    :texto="t('medidas.borrar_texto')" :accion="t('medidas.borrar')" />
  <DialogoSinGuardar ref="dialogo" />
</template>

<style scoped>
.medicion { display: grid; gap: 16px; max-width: 46rem; margin-bottom: 32px; }
.campos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fecha { grid-column: 1 / -1; }
@media (min-width: 900px) {
  .campos { grid-template-columns: 11rem repeat(4, minmax(0, 1fr)); align-items: end; }
  .fecha { grid-column: auto; }
}
</style>
