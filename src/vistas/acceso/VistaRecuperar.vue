<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { pedirRecuperacion } from '../../datos/acceso.js';

const { t } = useI18n();
const { enviando, error, enviar } = useEnvio();
const correo = ref('');
const enviado = ref(false);

async function alEnviar() {
  enviado.value = await enviar(() => pedirRecuperacion(correo.value.trim()));
}
</script>

<template>
  <form class="formulario" @submit.prevent="alEnviar">
    <h1>{{ t('acceso.recuperar') }}</h1>
    <p>{{ t('acceso.recuperar_texto') }}</p>
    <label class="campo">
      <span>{{ t('acceso.correo') }}</span>
      <input v-model="correo" type="email" required autocomplete="username">
    </label>
    <AvisoError :clave="error" />
    <button class="boton boton-principal" :disabled="enviando">{{ t(enviando ? 'comun.enviando' : 'acceso.enviar_enlace') }}</button>
    <!-- No dice si el correo existe, para no revelar quién tiene cuenta -->
    <div role="status"><p v-if="enviado">{{ t('acceso.enlace_enviado') }}</p></div>
    <p><RouterLink class="enlace" :to="{ name: 'entrar' }">{{ t('acceso.volver') }}</RouterLink></p>
  </form>
</template>
