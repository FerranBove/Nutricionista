<script setup>
import { nextTick, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { fichaId } from '../../composables/useSesion.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { claveError } from '../../datos/errores.js';
import { borrarNota, crearNota, leerNotas } from '../../datos/notas.js';
import { aTexto } from '../../dominio/fechas.js';

const { t } = useI18n();
const { fechaMedia } = useFormato();
const notas = ref(null);
const errorLectura = ref('');
let peticion = 0;
async function leer() {
  const mia = ++peticion;
  errorLectura.value = '';
  try {
    const leidas = await leerNotas(fichaId.value);
    if (mia === peticion) notas.value = leidas;
  } catch (e) {
    console.error(e);
    if (mia === peticion) errorLectura.value = claveError(e);
  }
}
leer();

const f = reactive({ texto: '' });
const dialogo = ref(null);
const { marcar } = useSinGuardar(f, dialogo);
const envio = useEnvio();
const campo = ref(null);
async function guardar() {
  if (!f.texto.trim()) return;
  if (!(await envio.enviar(() => crearNota(fichaId.value, f.texto.trim())))) {
    // Puede haberse guardado aunque se perdiera la respuesta: que se vea antes de repetirla
    leerNotas(fichaId.value).then((leidas) => { notas.value = leidas; }, () => {});
    return;
  }
  f.texto = '';
  marcar();
  anunciar(t('notas.guardada'));
  campo.value?.focus();
  await leer();
}

const borrado = useEnvio();
const dialogoBorrar = ref(null);
const lista = ref(null);
async function borrar(n) {
  if (!(await dialogoBorrar.value.preguntar())) return;
  if (!(await borrado.enviar(() => borrarNota(n.id)))) return;
  const pos = notas.value.indexOf(n);
  anunciar(t('notas.borrada'));
  await leer();
  await nextTick();
  const botones = lista.value?.querySelectorAll('.boton') ?? [];
  (botones[Math.min(Math.max(pos, 0), botones.length - 1)] ?? campo.value)?.focus();
}
const fecha = (n) => fechaMedia(aTexto(new Date(n.created_at)), true);
</script>

<template>
  <div class="notas">
    <h1>{{ t('notas.titulo') }}</h1>
    <p class="secundario">{{ t('notas.ayuda') }}</p>
    <form class="nueva" @submit.prevent="guardar">
      <label class="campo"><span>{{ t('notas.nueva') }}</span>
        <textarea ref="campo" v-model="f.texto" rows="3" maxlength="1000" required :readonly="envio.enviando.value" /></label>
      <AvisoError :clave="envio.error.value" />
      <button class="boton boton-principal" :disabled="envio.enviando.value || !f.texto.trim()">{{ t(envio.enviando.value ? 'comun.enviando' : 'notas.anadir') }}</button>
    </form>

    <AvisoError :clave="errorLectura || borrado.error.value" />
    <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!notas" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!notas.length">{{ t('notas.ninguna') }}</p>
    <ul v-if="notas" ref="lista">
      <li v-for="n in notas" :key="n.id">
        <div>
          <p class="texto">{{ n.texto }}</p>
          <p class="secundario">{{ fecha(n) }}<template v-if="n.tratada"> · {{ t('notas.ya_tratada') }}</template></p>
        </div>
        <button type="button" class="boton boton-texto" :disabled="borrado.enviando.value"
          :aria-label="t('notas.borrar_una', { texto: n.texto.slice(0, 60) })" @click="borrar(n)">{{ t('notas.borrar') }}</button>
      </li>
    </ul>
    <DialogoConfirmar ref="dialogoBorrar" :titulo="t('notas.borrar_titulo')" :texto="t('notas.borrar_texto')" :accion="t('notas.borrar')" />
    <DialogoSinGuardar ref="dialogo" />
  </div>
</template>

<style scoped>
.notas { display: grid; gap: 16px; max-width: 34rem; }
.nueva { display: grid; gap: 8px; }
.nueva .boton { justify-self: start; }
li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--linea); }
li > div { flex: 1 1 12rem; min-width: 0; }
.texto { overflow-wrap: anywhere; white-space: pre-line; }
</style>
