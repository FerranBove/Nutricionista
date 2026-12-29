<script setup>
import { useI18n } from 'vue-i18n';

// Un peso con «máx» o «mín» en pequeño delante
defineProps({ tope: { type: String, required: true }, texto: { type: String, required: true } });
const { t } = useI18n();
</script>

<template><span><abbr :title="t(`cantidad.${tope}_largo`)">{{ t(`cantidad.${tope}`) }}</abbr>&nbsp;{{ texto }}</span></template>

<style scoped>
abbr { font-size: 0.75em; font-weight: 400; text-decoration: none; }
</style>
