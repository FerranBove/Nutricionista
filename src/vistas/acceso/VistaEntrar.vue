<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import CampoContrasena from '../../componentes/CampoContrasena.vue';
import { invitacion } from '../../composables/useEnlace.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useSesion } from '../../composables/useSesion.js';

const { t } = useI18n();
const router = useRouter();
const { entrar } = useSesion();
const { enviando, error, enviar } = useEnvio();
const correo = ref('');
const contrasena = ref('');

async function alEnviar() {
  if (await enviar(() => entrar(correo.value.trim(), contrasena.value))) router.replace('/');
}
</script>

<template>
  <form class="formulario" @submit.prevent="alEnviar">
    <h1>{{ t('acceso.entrar') }}</h1>
    <p v-if="invitacion">{{ t('invitacion.pendiente') }}</p>
    <label class="campo">
      <span>{{ t('acceso.correo') }}</span>
      <input v-model="correo" type="email" required autocomplete="username">
    </label>
    <CampoContrasena v-model="contrasena" />
    <AvisoError :clave="error" />
    <button class="boton boton-principal" :disabled="enviando">{{ t(enviando ? 'comun.enviando' : 'acceso.entrar') }}</button>
    <p><RouterLink class="enlace" :to="{ name: 'recuperar' }">{{ t('acceso.olvidada') }}</RouterLink></p>
    <p><RouterLink class="enlace" :to="{ name: 'registro' }">{{ t('acceso.sin_cuenta') }}</RouterLink></p>
  </form>
</template>
