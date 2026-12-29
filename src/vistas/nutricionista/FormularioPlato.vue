<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoAfectados from '../../componentes/AvisoAfectados.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import DialogoAlimento from '../../componentes/DialogoAlimento.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import Icono from '../../componentes/Icono.vue';
import SelectorAlimentos from '../../componentes/SelectorAlimentos.vue';
import { cargarAlimentos, mapaAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { cargarPlatos, usePlatos } from '../../composables/usePlatos.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { archivarPlato, borrarPlato, guardarPlato } from '../../datos/platos.js';
import { alergenosDe, papelDe } from '../../dominio/menus.js';
import { PROTEINAS } from '../../dominio/pauta.js';

const { id } = defineProps({ id: { type: String, default: null } });
const { t } = useI18n();
const router = useRouter();
const { nombreDe, nombreProteina } = useFormato();
const { alimentos, nombreAlimento, nombreAlergeno } = useDetalle();
const { platos, platoDe } = usePlatos();
const PAPELES = ['proteina', 'hidrato', 'verdura', 'otro'];

const f = reactive({
  nombre_ca: '', nombre_es: '', preparacion_ca: '', preparacion_es: '', proteina_id: null,
  apto_comida: true, apto_cena: true, apto_taper: false, ingredientes_completos: false, alimentos: []
});
const dialogo = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogo);
const { enviando, error, enviar } = useEnvio();
const guardado = ref(false);
// Si se sigue escribiendo mientras se crea, el siguiente guardado debe cambiar ese mismo
const actual = ref(id);
const afectados = ref(null);
const fila = computed(() => (actual.value ? platoDe(actual.value) : null));
const falta = computed(() => Boolean(id) && platos.value !== null && !fila.value);
if (!alimentos.value.length) enviar(cargarAlimentos);

watch(fila, (p) => {
  if (!p || sucio.value) return;
  for (const k of Object.keys(f)) f[k] = k === 'alimentos' ? p.alimentos.map((a) => ({ ...a })) : (p[k] ?? (k === 'proteina_id' ? null : ''));
  marcar();
}, { immediate: true });

// El selector trabaja con identificadores; aquí cada ingrediente lleva también su papel
const elegidos = computed({
  get: () => f.alimentos.map((a) => a.alimento_id),
  set: (ids) => {
    guardado.value = false;
    f.alimentos = ids.map((alimento_id) => f.alimentos.find((a) => a.alimento_id === alimento_id) ?? {
      alimento_id, papel: papelDe(mapaAlimentos.value.get(alimento_id)?.categoria_id, f.proteina_id), opcional: false
    });
    // Si cambia la lista, hay que volver a decir que está completa
    f.ingredientes_completos = false;
  }
});
// Un ingrediente que no existe se crea aquí mismo, sin perder el plato
const selector = ref(null);
const dialogoAlimento = ref(null);
const ingrediente = (alimento) => f.alimentos.find((a) => a.alimento_id === alimento);
const lleva = computed(() => alergenosDe(f.alimentos, mapaAlimentos.value).map(nombreAlergeno).join(', ') || t('platos.sin_alergenos'));
const sinMomento = computed(() => !f.apto_comida && !f.apto_cena);

async function guardar() {
  guardado.value = false;
  const copia = copiar();
  let nuevo;
  if (!(await enviar(async () => { nuevo = await guardarPlato(actual.value, JSON.parse(copia)); }))) return;
  actual.value = nuevo;
  marcar(copia);
  guardado.value = true;
  await enviar(cargarPlatos);
  await afectados.value?.comprobar();
  if (!id && !sucio.value) router.replace({ name: 'plato', params: { id: nuevo } });
}
const archivar = () => enviar(async () => { await archivarPlato(actual.value, !fila.value.archivado); await cargarPlatos(); });
const dialogoBorrar = ref(null);
async function borrar() {
  if (!(await dialogoBorrar.value.preguntar())) return;
  if (!(await enviar(() => borrarPlato(actual.value)))) return;
  marcar();
  await enviar(cargarPlatos);
  router.push({ name: 'platos' });
}
</script>

<template>
  <RouterLink class="enlace volver" :to="{ name: 'platos' }"><Icono nombre="anterior" />{{ t('nav.platos') }}</RouterLink>
  <p v-if="falta">{{ t('platos.no_existe') }}</p>
  <p v-else-if="id && !fila" class="secundario">{{ t('comun.cargando') }}</p>
  <form v-else class="plato" @submit.prevent="guardar" @input="guardado = false">
    <div>
      <h1>{{ fila ? nombreDe(fila) : t('platos.titulo_nuevo') }}</h1>
      <p v-if="fila" class="secundario">{{ fila.archivado ? t('platos.archivado') : t('platos.en_menus') }}</p>
    </div>
    <div class="dos">
      <label class="campo"><span>{{ t('alimentos.nombre_ca') }}</span><input v-model.trim="f.nombre_ca" required maxlength="150" autocomplete="off"></label>
      <label class="campo"><span>{{ t('alimentos.nombre_es') }}</span><input v-model.trim="f.nombre_es" maxlength="150" autocomplete="off"></label>
    </div>
    <label class="campo"><span>{{ t('platos.proteina') }}</span>
      <select v-model="f.proteina_id">
        <option :value="null">{{ t('platos.sin_proteina') }}</option>
        <option v-for="p in PROTEINAS" :key="p" :value="p">{{ nombreProteina(p) }}</option>
      </select></label>
    <fieldset>
      <legend>{{ t('platos.sirve') }}</legend>
      <div class="marcas">
        <label class="marca"><input v-model="f.apto_comida" type="checkbox">{{ t('momento.comida') }}</label>
        <label class="marca"><input v-model="f.apto_cena" type="checkbox">{{ t('momento.cena') }}</label>
        <label class="marca"><input v-model="f.apto_taper" type="checkbox">{{ t('platos.taper') }}</label>
      </div>
      <p v-if="sinMomento" class="falta" role="alert">{{ t('platos.falta_momento') }}</p>
    </fieldset>

    <SelectorAlimentos ref="selector" v-model="elegidos" :etiqueta="t('platos.ingredientes')" :alimentos="alimentos" :excluidos="[]"
      :crear="alimentos.length > 0" @crear="dialogoAlimento.abrir($event)">
      <template #default="{ id: alimento }">
        <select v-model="ingrediente(alimento).papel" :aria-label="t('platos.papel', { nombre: nombreAlimento(alimento) })">
          <option v-for="p in PAPELES" :key="p" :value="p">{{ t(`platos.papel_${p}`) }}</option>
        </select>
        <label class="marca"><input v-model="ingrediente(alimento).opcional" type="checkbox">{{ t('platos.opcional') }}</label>
      </template>
    </SelectorAlimentos>
    <div>
      <p>{{ t('platos.lleva', { lista: lleva }) }}</p>
      <label class="marca"><input v-model="f.ingredientes_completos" type="checkbox" :disabled="!f.alimentos.length">{{ t('platos.completos') }}</label>
      <p class="secundario">{{ t('platos.completos_ayuda') }}</p>
    </div>

    <div class="dos">
      <label class="campo"><span>{{ t('platos.preparacion_ca') }}</span><textarea v-model.trim="f.preparacion_ca" rows="4" maxlength="4000" /></label>
      <label class="campo"><span>{{ t('platos.preparacion_es') }}</span><textarea v-model.trim="f.preparacion_es" rows="4" maxlength="4000" /></label>
    </div>
    <BarraGuardar :error="error" :enviando="enviando" :sucio="sucio" :guardado="guardado" :bloqueado="sinMomento">
      <template v-if="fila">
        <button type="button" class="boton" :disabled="enviando" @click="archivar">{{ t(fila.archivado ? 'platos.recuperar' : 'platos.archivar') }}</button>
        <button type="button" class="boton boton-peligro" :disabled="enviando" @click="borrar">{{ t('platos.borrar') }}</button>
      </template>
    </BarraGuardar>
    <AvisoAfectados ref="afectados" />
  </form>
  <DialogoAlimento ref="dialogoAlimento" @creado="selector.anadir($event)" />
  <DialogoConfirmar ref="dialogoBorrar" :titulo="t('platos.borrar')" :texto="t('platos.borrar_texto')" :accion="t('platos.borrar')" />
  <DialogoSinGuardar ref="dialogo" />
</template>

<style scoped>
.plato { display: grid; gap: 16px; max-width: 46rem; }
.marcas { display: flex; flex-wrap: wrap; gap: 0 24px; }
.falta { color: var(--superado); font-weight: 700; }
.dos { display: grid; gap: 16px; }
@media (min-width: 900px) { .dos { grid-template-columns: 1fr 1fr; } }
</style>
