<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import DialogoConfirmar from './DialogoConfirmar.vue';

const { t } = useI18n();
const dialogo = ref(null);
defineExpose({ preguntar: () => dialogo.value.preguntar() });
</script>

<template>
  <DialogoConfirmar ref="dialogo" :titulo="t('ficha.salir_titulo')" :texto="t('ficha.salir_texto')"
    :accion="t('ficha.salir')" />
</template>
