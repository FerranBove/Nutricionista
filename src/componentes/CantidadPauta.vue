<script setup>
import { useI18n } from 'vue-i18n';
import ConTope from './ConTope.vue';

defineProps({ partes: { type: Array, required: true } }); // de partes() o gramos(), en useFormato
const { t } = useI18n();
</script>

<template>
  <span v-if="partes.length"><template v-for="(p, i) in partes" :key="i">{{ i ? ', ' : '' }}<ConTope v-bind="p" /></template></span>
  <span v-else>{{ t('cantidad.sin_definir') }}</span>
</template>
