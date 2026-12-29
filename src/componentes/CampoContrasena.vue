<script setup>
import { ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

const { nueva } = defineProps({ nueva: Boolean });
const valor = defineModel({ type: String, required: true });
const { t } = useI18n();
const id = useId();
const visible = ref(false);
const MINIMO = 8;
</script>

<template>
  <div class="campo">
    <label :for="id">{{ t(nueva ? 'acceso.contrasena_nueva' : 'acceso.contrasena') }}</label>
    <div class="linea">
      <input :id="id" v-model="valor" :type="visible ? 'text' : 'password'" required
        :minlength="nueva ? MINIMO : undefined" :autocomplete="nueva ? 'new-password' : 'current-password'"
        :aria-describedby="nueva ? `${id}-ayuda` : undefined" autocapitalize="none" spellcheck="false">
      <button type="button" class="boton" :aria-pressed="visible" :aria-label="t('acceso.ver_contrasena')"
        @click="visible = !visible">{{ t(visible ? 'acceso.ocultar' : 'acceso.ver') }}</button>
    </div>
    <p v-if="nueva" :id="`${id}-ayuda`" class="secundario">{{ t('acceso.minimo', { n: MINIMO }) }}</p>
  </div>
</template>

<style scoped>
.linea { display: flex; gap: 8px; }
input { flex: 1; min-width: 0; }
</style>
