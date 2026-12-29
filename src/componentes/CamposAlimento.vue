<script setup>
import { useI18n } from 'vue-i18n';
import { useDetalle } from '../composables/useDetalle.js';
import { useFormato } from '../composables/useFormato.js';

// Los datos de un alimento propio: { nombre_ca, nombre_es, categoria_id, alergenos }
const f = defineModel({ type: Object, required: true });
const { t } = useI18n();
const { nombreDe } = useFormato();
const { categorias, alergenos } = useDetalle();
</script>

<template>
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
</template>

<style scoped>
.opciones { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr)); }
</style>
