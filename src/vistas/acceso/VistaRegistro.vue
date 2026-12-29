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
const { registrar } = useSesion();
const { enviando, error, enviar } = useEnvio();
const correo = ref('');
const contrasena = ref('');
const faltaConfirmar = ref(false);

async function alEnviar() {
  let dentro = false;
  if (!(await enviar(async () => { dentro = await registrar(correo.value.trim(), contrasena.value); }))) return;
  if (dentro) router.replace('/');
  else faltaConfirmar.value = true;
}
</script>

<template>
  <div v-if="faltaConfirmar" class="formulario" role="status">
    <h1>{{ t('acceso.confirma') }}</h1>
    <p>{{ t('acceso.confirma_texto', { correo }) }}</p>
    <p v-if="invitacion">{{ t('acceso.confirma_invitacion') }}</p>
    <RouterLink class="boton" :to="{ name: 'entrar' }">{{ t('acceso.entrar') }}</RouterLink>
  </div>
  <form v-else class="formulario" @submit.prevent="alEnviar">
    <h1>{{ t('acceso.registro') }}</h1>
    <p>{{ t(invitacion ? 'invitacion.pendiente' : 'acceso.registro_sin_invitacion') }}</p>
    <label class="campo">
      <span>{{ t('acceso.correo') }}</span>
      <input v-model="correo" type="email" required autocomplete="username">
    </label>
    <CampoContrasena v-model="contrasena" nueva />
    <AvisoError :clave="error" />
    <button class="boton boton-principal" :disabled="enviando">{{ t(enviando ? 'comun.enviando' : 'acceso.registro') }}</button>
    <p><RouterLink class="enlace" :to="{ name: 'entrar' }">{{ t('acceso.con_cuenta') }}</RouterLink></p>
  </form>
</template>
