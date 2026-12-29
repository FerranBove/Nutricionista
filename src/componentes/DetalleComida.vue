<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { cargarNombres, useDetalle } from '../composables/useDetalle.js';
import { useEnvio } from '../composables/useEnvio.js';
import { useFormato } from '../composables/useFormato.js';
import { usePlatos } from '../composables/usePlatos.js';
import { useTablero } from '../composables/useTablero.js';
import { cantidadDe } from '../dominio/pauta.js';
import { DETALLE_VACIO, tieneDetalle } from '../dominio/tablero.js';
import AvisoError from './AvisoError.vue';
import CantidadPauta from './CantidadPauta.vue';

// Detalle opcional de una comida ya registrada
const { pauta } = defineProps({ pauta: { type: Object, default: null } });
const emit = defineEmits(['guardar']);
const { t } = useI18n();
const { nombreDe, nombreProteina, nombreHueco, partes } = useFormato();
const { alimentos } = useDetalle();
const { borrador, platoPrevisto } = useTablero();
const { platos } = usePlatos();
const lectura = useEnvio();

const dialogo = ref(null);
const hueco = ref(null);
const f = reactive({ ...DETALLE_VACIO });
const proteina = computed(() => hueco.value?.comida?.proteina ?? null);

function abrir(h) {
  hueco.value = h;
  Object.assign(f, DETALLE_VACIO, borrador(h.clave) ?? h.comida.detalle);
  // Una comida detallada lleva una ración de verdura y el plato del menú si no se dice otra cosa
  if (!tieneDetalle(h.comida) && !borrador(h.clave)) Object.assign(f, { raciones_verdura: 1, plato_id: platoPrevisto(h) });
  f.unidad_proteina ??= dePauta.value?.unidad ?? (proteina.value === 'huevo' ? 'unidad' : 'g');
  f.estado_hidrato ??= 'crudo';
  dialogo.value.showModal();
  if (!alimentos.value.length) lectura.enviar(cargarNombres);
}
defineExpose({ abrir });

const deCategoria = (id) =>
  alimentos.value.filter((a) => a.categoria_id === id).toSorted((a, b) => nombreDe(a).localeCompare(nombreDe(b)));
const dePauta = computed(() =>
  proteina.value && cantidadDe(pauta, hueco.value.momento, { alimento: f.alimento_proteina_id, categoria: proteina.value }));
const hidratoDePauta = computed(() =>
  f.alimento_hidrato_id && cantidadDe(pauta, hueco.value.momento, { alimento: f.alimento_hidrato_id, categoria: 'hidrato' }));

const platosPosibles = computed(() =>
  (platos.value ?? []).filter((p) => p.proteina_id === proteina.value || p.id === f.plato_id)
    .toSorted((a, b) => nombreDe(a).localeCompare(nombreDe(b))));

const oNulo = (v) => (v === '' || v === undefined ? null : v);
function guardar() {
  const d = Object.fromEntries(Object.keys(DETALLE_VACIO).map((k) => [k, oNulo(f[k])]));
  d.nota = f.nota.trim();
  if (d.cantidad_proteina === null) d.unidad_proteina = null;
  if (d.cantidad_hidrato === null) d.estado_hidrato = null;
  dialogo.value.close();
  emit('guardar', hueco.value, d);
}
</script>

<template>
  <dialog ref="dialogo" aria-labelledby="titulo-detalle">
    <form v-if="hueco" class="contenido" @submit.prevent="guardar">
      <div>
        <h2 id="titulo-detalle">{{ t('detalle.titulo') }}</h2>
        <p class="secundario">{{ nombreHueco(hueco) }}: {{ nombreProteina(proteina) }}</p>
      </div>
      <AvisoError :clave="lectura.error.value" />

      <label v-if="platosPosibles.length" class="campo"><span>{{ t('detalle.plato') }}</span>
        <select v-model="f.plato_id">
          <option :value="null">{{ t('detalle.otro_plato') }}</option>
          <option v-for="p in platosPosibles" :key="p.id" :value="p.id">{{ nombreDe(p) }}</option>
        </select></label>

      <fieldset v-if="proteina">
        <legend>{{ nombreProteina(proteina) }}</legend>
        <select v-model="f.alimento_proteina_id" :aria-label="t('detalle.alimento')">
          <option :value="null">{{ t('detalle.sin_concretar') }}</option>
          <option v-for="a in deCategoria(proteina)" :key="a.id" :value="a.id">{{ nombreDe(a) }}</option>
        </select>
        <div class="cantidad">
          <input v-model.number="f.cantidad_proteina" type="number" inputmode="decimal" min="0.5" max="5000" step="0.5" :aria-label="t('detalle.cantidad')">
          <select v-model="f.unidad_proteina" :aria-label="t('pauta.unidad')">
            <option v-for="u in ['g', 'ml', 'unidad']" :key="u" :value="u">{{ t(`unidad.${u}`) }}</option>
          </select>
        </div>
        <p class="secundario"><i18n-t keypath="detalle.segun_pauta" scope="global"><template #cantidad><CantidadPauta :partes="partes(dePauta)" /></template></i18n-t></p>
      </fieldset>

      <fieldset>
        <legend>{{ t('detalle.hidrato') }}</legend>
        <p v-if="proteina === 'legumbre'" class="secundario">{{ t('detalle.legumbre') }}</p>
        <select v-model="f.alimento_hidrato_id" :aria-label="t('detalle.hidrato')">
          <option :value="null">{{ t('detalle.ninguno') }}</option>
          <option v-for="a in deCategoria('hidrato')" :key="a.id" :value="a.id">{{ nombreDe(a) }}</option>
        </select>
        <div class="cantidad">
          <input v-model.number="f.cantidad_hidrato" type="number" inputmode="decimal" min="0.5" max="5000" step="0.5" :aria-label="t('detalle.gramos')">
          <span aria-hidden="true">g</span>
          <select v-model="f.estado_hidrato" :aria-label="t('detalle.pesado')">
            <option v-for="e in ['crudo', 'cocido']" :key="e" :value="e">{{ t(`cantidad.${e}`) }}</option>
          </select>
        </div>
        <p v-if="f.alimento_hidrato_id" class="secundario"><i18n-t keypath="detalle.segun_pauta" scope="global"><template #cantidad><CantidadPauta :partes="partes(hidratoDePauta)" /></template></i18n-t></p>
      </fieldset>

      <fieldset>
        <legend>{{ t('tipo.verdura') }}</legend>
        <div class="cantidad">
          <label><input v-model.number="f.raciones_verdura" type="number" inputmode="numeric" min="0" max="20" step="1"> {{ t('detalle.raciones') }}</label>
          <label><input v-model.number="f.verdura_g" type="number" inputmode="numeric" min="0" max="5000" step="1" :aria-label="t('detalle.gramos')"> g</label>
        </div>
        <p class="secundario">{{ t('detalle.verdura_ayuda') }}</p>
      </fieldset>

      <label class="campo"><span>{{ t('detalle.nota') }}</span><textarea v-model="f.nota" rows="2" maxlength="2000" /></label>
      <div class="botones">
        <button class="boton boton-principal">{{ t('comun.guardar') }}</button>
        <button type="button" class="boton" @click="dialogo.close()">{{ t('comun.cancelar') }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(28rem, 100%);
  max-width: none;
  max-height: 90dvh;
  margin: auto auto 0;
  padding: 0;
  border: 0;
  background: var(--superficie);
  color: var(--tinta);
}
dialog::backdrop { background: rgb(42 27 51 / 0.55); }
.contenido { display: grid; gap: 16px; padding: 16px var(--margen) max(16px, env(safe-area-inset-bottom)); }
fieldset { display: grid; gap: 8px; }
.cantidad { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
.cantidad label { display: flex; align-items: center; gap: 8px; }
input[type='number'] { width: 6rem; text-align: right; }
@media (min-width: 900px) {
  dialog { margin: auto; }
  .contenido { padding: 24px; }
}
</style>
