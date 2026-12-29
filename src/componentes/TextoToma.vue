<script setup>
import { computed } from 'vue';
import { useFormato } from '../composables/useFormato.js';
import { conTopes } from '../dominio/topes.js';
import ConTope from './ConTope.vue';

// El texto de un grupo de desayuno o merienda, con «máx» o «mín» en cada peso
const { grupo } = defineProps({ grupo: { type: Object, required: true } });
const { enIdioma } = useFormato();
const trozos = computed(() => conTopes(enIdioma(grupo, 'texto') ?? '', enIdioma(grupo, 'grupo') ?? ''));
</script>

<template>
  <span><template v-for="(x, i) in trozos" :key="i"><ConTope v-if="x.tope" v-bind="x" /><template v-else>{{ x.texto }}</template></template></span>
</template>
