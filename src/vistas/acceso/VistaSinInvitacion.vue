<script setup>
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { useSesion } from '../../composables/useSesion.js';

const { t } = useI18n();
const { usuario, salir } = useSesion();
const { enviando, error, enviar } = useEnvio();
</script>

<template>
  <div class="formulario">
    <h1>{{ t('sin_invitacion.titulo') }}</h1>
    <p class="cuenta">{{ t('acceso.cuenta', { correo: usuario.email }) }}</p>
    <p>{{ t('sin_invitacion.texto') }}</p>
    <AvisoError :clave="error" />
    <button type="button" class="boton" :disabled="enviando" @click="enviar(() => salir())">{{ t('perfil.salir') }}</button>
  </div>
</template>
