<script setup>
import Historial from '../../componentes/Historial.vue';

defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
</script>

<template>
  <Historial :paciente-id="fila.id" />
</template>
