<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import AvisoAfectados from '../../componentes/AvisoAfectados.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import ExportarPaciente from '../../componentes/ExportarPaciente.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import SelectorAlimentos from '../../componentes/SelectorAlimentos.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { usePacientes } from '../../composables/usePacientes.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { leerDiccionarios } from '../../datos/diccionarios.js';
import { archivarPaciente, borrarPaciente, guardarFicha } from '../../datos/pacientes.js';
import { aTexto, diasDeSemana, lunesDe } from '../../dominio/fechas.js';
import { aFormulario, formularioVacio, nombreCompleto } from '../../dominio/pacientes.js';

// Sin fila, es un alta
const { fila } = defineProps({ fila: { type: Object, default: null } });
const emit = defineEmits(['cambio']);
const { t } = useI18n();
const { nombreDe, diaLargo } = useFormato();
const router = useRouter();
const lista = usePacientes();

const hoy = aTexto(new Date());
const semana = diasDeSemana(lunesDe(hoy));
const f = reactive(fila ? aFormulario(fila) : formularioVacio());
const dialogoSalir = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogoSalir);
const guardado = ref(false);

const diccionarios = ref(null);
const lectura = useEnvio();
const leer = () => lectura.enviar(async () => { diccionarios.value = await leerDiccionarios(); });
leer();

const guardar = useEnvio();
const afectados = ref(null);
async function alGuardar() {
  let id;
  const enviado = copiar();
  guardado.value = false;
  if (!(await guardar.enviar(async () => { id = await guardarFicha(fila?.id ?? null, JSON.parse(enviado)); }))) return;
  marcar(enviado);
  guardado.value = true;
  if (fila) {
    emit('cambio');
    afectados.value?.comprobar();
  } else {
    lista.cargar();
    anunciar(t('comun.guardado'));
    router.replace({ name: 'ficha', params: { id } });
  }
}

const gestion = useEnvio();
const archivar = () =>
  gestion.enviar(async () => {
    await archivarPaciente(fila.id, !fila.archivado);
    emit('cambio');
  });

const dialogoBorrar = ref(null);
async function borrar() {
  if (!(await dialogoBorrar.value.preguntar())) return;
  if (!(await gestion.enviar(() => borrarPaciente(fila.id)))) return;
  marcar();
  lista.cargar();
  router.replace({ name: 'pacientes' });
}
</script>

<template>
  <h1 v-if="!fila" class="alta">{{ t('pacientes.nuevo') }}</h1>

  <div v-if="!diccionarios">
    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else class="secundario">{{ t('comun.cargando') }}</p>
  </div>

  <form v-else class="ficha" @submit.prevent="alGuardar" @input="guardado = false">
    <div class="columnas">
      <label class="campo"><span>{{ t('ficha.nombre') }}</span>
        <input v-model="f.nombre" required pattern=".*\S.*" maxlength="100" autocomplete="off"></label>
      <label class="campo"><span>{{ t('ficha.apellidos') }}</span>
        <input v-model="f.apellidos" maxlength="150" autocomplete="off"></label>
      <label class="campo"><span>{{ t('ficha.nacimiento') }}</span>
        <input v-model="f.fecha_nacimiento" type="date" min="1900-01-01" :max="hoy"></label>
      <label class="campo"><span>{{ t('ficha.altura') }}</span>
        <input v-model="f.altura_cm" type="number" min="30" max="260" step="0.1" inputmode="decimal"></label>
      <label class="campo"><span>{{ t('ficha.telefono') }}</span>
        <input v-model="f.telefono" type="tel" maxlength="30" autocomplete="off"></label>
      <label class="campo"><span>{{ t('ficha.trabajo') }}</span>
        <input v-model="f.trabajo" maxlength="200" autocomplete="off"></label>
      <label class="campo"><span>{{ t('ficha.deporte') }}</span>
        <input v-model="f.deporte" maxlength="200" autocomplete="off"></label>
    </div>

    <section class="alergias">
      <h2>{{ t('ficha.alergias') }}</h2>
      <fieldset>
        <legend>{{ t('ficha.alergenos') }}</legend>
        <label v-for="a in diccionarios.alergenos" :key="a.id" class="marca">
          <input v-model="f.alergenos" type="checkbox" :value="a.id">{{ nombreDe(a) }}
        </label>
      </fieldset>
      <SelectorAlimentos v-model="f.alimentos_alergia" :etiqueta="t('ficha.alimentos_alergia')"
        :alimentos="diccionarios.alimentos" :excluidos="f.alimentos_no_gusta" />
      <label class="campo otras"><span>{{ t('ficha.otras_alergias') }}</span>
        <textarea v-model="f.otras_alergias" rows="2" maxlength="1000" aria-describedby="ayuda-otras" />
        <span id="ayuda-otras" class="secundario">{{ t('ficha.otras_ayuda') }}</span></label>
    </section>

    <SelectorAlimentos v-model="f.alimentos_no_gusta" :etiqueta="t('ficha.no_gusta')"
      :alimentos="diccionarios.alimentos" :excluidos="f.alimentos_alergia" />

    <fieldset>
      <legend>{{ t('ficha.taper') }}</legend>
      <label v-for="(dia, i) in semana" :key="i" class="marca">
        <input v-model="f.dias_taper" type="checkbox" :value="i + 1">{{ diaLargo(dia) }}
      </label>
    </fieldset>

    <label class="campo"><span>{{ t('ficha.notas') }}</span>
      <textarea v-model="f.notas_privadas" rows="4" maxlength="10000" aria-describedby="ayuda-notas" />
      <span id="ayuda-notas" class="secundario">{{ t('ficha.notas_ayuda') }}</span></label>

    <BarraGuardar :error="guardar.error.value" :enviando="guardar.enviando.value" :sucio="sucio" :guardado="guardado" />
    <AvisoAfectados v-if="fila" ref="afectados" />
  </form>

  <ExportarPaciente v-if="fila" :fila="fila" :sucio="sucio" />
  <section v-if="fila" class="gestion" aria-labelledby="titulo-gestion">
    <h2 id="titulo-gestion">{{ t('ficha.gestion') }}</h2>
    <p class="secundario">{{ t('ficha.archivar_ayuda') }}</p>
    <AvisoError :clave="gestion.error.value" />
    <div class="botones">
      <button type="button" class="boton" :disabled="gestion.enviando.value" @click="archivar">
        {{ t(fila.archivado ? 'ficha.desarchivar' : 'ficha.archivar') }}
      </button>
      <button type="button" class="boton boton-peligro" :disabled="gestion.enviando.value" @click="borrar">
        {{ t('ficha.borrar') }}
      </button>
    </div>
    <DialogoConfirmar ref="dialogoBorrar" :titulo="t('ficha.borrar_titulo', { nombre: nombreCompleto(fila) })"
      :texto="t('ficha.borrar_texto')" :accion="t('ficha.borrar')" />
  </section>
  <DialogoSinGuardar ref="dialogoSalir" />
</template>

<style scoped>
.alta { margin-bottom: 24px; }
.ficha { display: grid; gap: 24px; max-width: 46rem; }
.columnas { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 16px 24px; }
.alergias { display: grid; gap: 16px; padding: 16px; border-left: 4px solid var(--limite); background: var(--superficie); }
fieldset { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); }
.gestion { max-width: 46rem; margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--linea); }
.gestion > * + * { margin-top: 12px; }
</style>
