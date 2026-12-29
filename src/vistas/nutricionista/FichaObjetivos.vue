<script setup>
import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import EditorVersiones from '../../componentes/EditorVersiones.vue';
import { guardarObjetivos, leerObjetivos, quitarObjetivos } from '../../datos/objetivos.js';
import { PLANTILLA_OBJETIVOS, TIPOS } from '../../dominio/objetivos.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t } = useI18n();
const f = reactive({ filas: [] });

// Cada guardado escribe los nueve objetivos con la misma fecha
async function leer() {
  const porFecha = {};
  for (const o of await leerObjetivos(fila.id)) (porFecha[o.vigente_desde] ??= []).push(o);
  return Object.entries(porFecha).map(([vigente_desde, objetivos]) => ({ vigente_desde, objetivos }));
}
// En el orden de la hoja
function rellenar(version) {
  const origen = version?.objetivos ?? PLANTILLA_OBJETIVOS;
  f.filas = TIPOS.map(({ id }) => {
    const { vigente_desde, ...o } = origen.find((x) => x.tipo_id === id) ?? PLANTILLA_OBJETIVOS.find((x) => x.tipo_id === id);
    return { ...o };
  });
}
// Un objetivo desactivado no enseña sus campos: si quedó a medias, se usa la plantilla
const completar = (o) =>
  o.activo ? o : { ...PLANTILLA_OBJETIVOS.find((x) => x.tipo_id === o.tipo_id), activo: false };
const guardar = (desde, { filas }) => guardarObjetivos(fila.id, desde, filas.map(completar));
const quitar = (desde) => quitarObjetivos(fila.id, desde);
const unidad = (o) => TIPOS.find((x) => x.id === o.tipo_id).unidad;
</script>

<template>
  <EditorVersiones :formulario="f" :leer="leer" :guardar="guardar" :quitar="quitar" :rellenar="rellenar"
    :aviso-plantilla="t('objetivos.plantilla_aviso')">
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
  </EditorVersiones>
</template>

<style scoped>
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
