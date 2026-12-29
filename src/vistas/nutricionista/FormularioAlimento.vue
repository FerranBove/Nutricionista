<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoAfectados from '../../componentes/AvisoAfectados.vue';
import AvisoError from '../../componentes/AvisoError.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import Icono from '../../componentes/Icono.vue';
import { cargarAlimentos, mapaAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { borrarAlimento, guardarAlimento } from '../../datos/alimentos.js';

const { id } = defineProps({ id: { type: String, default: null } });
const { t } = useI18n();
const router = useRouter();
const { nombreDe } = useFormato();
const { alimentos, categorias, alergenos } = useDetalle();

const f = reactive({ categoria_id: '', nombre_ca: '', nombre_es: '', alergenos: [] });
const dialogo = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogo);
const { enviando, error, enviar } = useEnvio();
const guardado = ref(false);
// Si se sigue escribiendo mientras se crea, el siguiente guardado debe cambiar ese mismo
const actual = ref(id);
const afectados = ref(null);
const fila = computed(() => (actual.value ? mapaAlimentos.value.get(actual.value) : null));
const falta = computed(() => Boolean(id) && alimentos.value.length > 0 && !fila.value?.nutricionista_id);

watch(fila, (a) => {
  if (!a || sucio.value) return;
  Object.assign(f, { categoria_id: a.categoria_id, nombre_ca: a.nombre_ca, nombre_es: a.nombre_es ?? '', alergenos: [...a.alergenos] });
  marcar();
}, { immediate: true });

async function guardar() {
  guardado.value = false;
  const copia = copiar();
  let nuevo;
  if (!(await enviar(async () => { nuevo = await guardarAlimento({ id: actual.value, ...JSON.parse(copia) }); }))) return;
  actual.value = nuevo;
  marcar(copia);
  guardado.value = true;
  await enviar(cargarAlimentos);
  await afectados.value?.comprobar();
  if (!id && !sucio.value) router.replace({ name: 'alimento', params: { id: nuevo } });
}
const dialogoBorrar = ref(null);
async function borrar() {
  if (!(await dialogoBorrar.value.preguntar())) return;
  if (!(await enviar(() => borrarAlimento(actual.value)))) return;
  marcar();
  await enviar(cargarAlimentos);
  router.push({ name: 'alimentos' });
}
</script>

<template>
  <RouterLink class="enlace volver" :to="{ name: 'alimentos' }"><Icono nombre="anterior" />{{ t('nav.alimentos') }}</RouterLink>
  <p v-if="falta">{{ t('alimentos.no_existe') }}</p>
  <!-- Sin leerlo antes, se guardaría vacío encima de lo que hay, también los alérgenos -->
  <div v-else-if="id && !fila">
    <AvisoError :clave="error" />
    <button v-if="error" type="button" class="boton" @click="enviar(cargarAlimentos)">{{ t('comun.reintentar') }}</button>
    <p v-else class="secundario">{{ t('comun.cargando') }}</p>
  </div>
  <form v-else class="alimento" @submit.prevent="guardar" @input="guardado = false">
    <h2>{{ fila ? nombreDe(fila) : t('alimentos.titulo_nuevo') }}</h2>
    <label class="campo"><span>{{ t('alimentos.nombre_ca') }}</span><input v-model.trim="f.nombre_ca" required maxlength="100" autocomplete="off"></label>
    <label class="campo"><span>{{ t('alimentos.nombre_es') }}</span><input v-model.trim="f.nombre_es" maxlength="100" autocomplete="off"></label>
    <label class="campo"><span>{{ t('alimentos.categoria') }}</span>
      <select v-model="f.categoria_id" required>
        <option v-for="c in categorias" :key="c.id" :value="c.id">{{ nombreDe(c) }}</option>
      </select>
    </label>
    <fieldset>
      <legend>{{ t('alimentos.alergenos') }}</legend>
      <p class="secundario">{{ t('alimentos.alergenos_ayuda') }}</p>
      <div class="opciones">
        <label v-for="a in alergenos" :key="a.id" class="marca"><input v-model="f.alergenos" type="checkbox" :value="a.id">{{ nombreDe(a) }}</label>
      </div>
    </fieldset>
    <BarraGuardar :error="error" :enviando="enviando" :sucio="sucio" :guardado="guardado">
      <button v-if="fila" type="button" class="boton boton-peligro" :disabled="enviando" @click="borrar">{{ t('alimentos.borrar') }}</button>
    </BarraGuardar>
    <AvisoAfectados ref="afectados" />
  </form>
  <DialogoConfirmar ref="dialogoBorrar" :titulo="t('alimentos.borrar')" :texto="t('alimentos.borrar_texto')" :accion="t('alimentos.borrar')" />
  <DialogoSinGuardar ref="dialogo" />
</template>

<style scoped>
.alimento { display: grid; gap: 16px; max-width: 34rem; }
.opciones { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); }
</style>
