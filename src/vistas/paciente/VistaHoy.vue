<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import Contador from '../../componentes/Contador.vue';
import Icono from '../../componentes/Icono.vue';
import SelectorDia from '../../componentes/SelectorDia.vue';
import SelectorProteina from '../../componentes/SelectorProteina.vue';
import TarjetaProteina from '../../componentes/TarjetaProteina.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useComidas } from '../../composables/useComidas.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useMuestra } from '../../composables/useMuestra.js';
import { useProgreso } from '../../composables/useProgreso.js';
import { useRegistros } from '../../composables/useRegistros.js';
import { lunesDe } from '../../dominio/fechas.js';
import { fechaValida } from '../../dominio/historial.js';
import { TIPOS, evaluarPeriodo, sinDato, vigentes } from '../../dominio/objetivos.js';

const { t } = useI18n();
const { nombreProteina, nombreHueco } = useFormato();
const { tablero } = useMuestra();
const registros = useRegistros();
const { valor, apuntar, errorLectura } = registros;
const progreso = useProgreso();
const { aviso, comer, deshacer } = useComidas();

// Desde el historial se puede venir a cambiar un día concreto
// La dirección manda: sin día, es hoy, aunque pase la medianoche
const ruta = useRoute();
const router = useRouter();
const dia = computed({
  get: () => fechaValida(ruta.query.dia, hoy.value),
  set: (d) => router.replace({ query: { ...ruta.query, dia: d === hoy.value ? undefined : d } })
});
const lunes = computed(() => lunesDe(dia.value));
// Datos de muestra, solo de esta semana y la anterior, hasta la fase 4
const comidas = computed(() => (tablero(lunes.value)?.huecos ?? []).filter((h) => h.fecha === dia.value));

const leer = () => registros.leerSemana(lunes.value);
watch(lunes, leer, { immediate: true });
const alVolver = () => { if (document.visibilityState === 'visible') registros.refrescar(dia.value); };
document.addEventListener('visibilitychange', alVolver);
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));

watch(dia, () => { aviso.value = ''; });

const objetivos = computed(() => vigentes(registros.versiones.value ?? [], lunes.value));
const contadores = computed(() =>
  TIPOS.map((tipo) => {
    const o = objetivos.value[tipo.id];
    const r = o && evaluarPeriodo(o, dia.value, hoy.value, (d) => valor(d, tipo.id));
    return { ...tipo, estado: r?.estado ?? '', progreso: progreso(o, r) };
  })
);

const pendientes = computed(() => TIPOS.filter(({ id }) => sinDato(valor(dia.value, id))));
function restoCero() {
  if (!pendientes.value.length) return;
  for (const { id } of pendientes.value) apuntar(dia.value, id, 0, true);
  anunciar(t('hoy.resto_hecho'));
}

// Los botones cambian al registrar: el foco pasa al primero de la misma comida
const lista = ref(null);
async function enfocar(hueco) {
  await nextTick();
  lista.value.querySelector(`[data-hueco="${hueco.clave}"] button`)?.focus();
}
function registrar(hueco, proteina) {
  comer(hueco, proteina);
  enfocar(hueco);
}
function quitar(hueco) {
  deshacer(hueco);
  enfocar(hueco);
}

const selector = ref(null);
let huecoElegido = null;
function otraCosa(hueco) {
  huecoElegido = hueco;
  selector.value.abrir(nombreHueco(hueco));
}

const etiqueta = (accion, h) =>
  t('comida.accion_en', {
    accion: t(`comida.${accion}`),
    momento: t(`momento.${h.momento}`),
    proteina: nombreProteina(h.comida ? h.comida.proteina : h.prevista)
  });
</script>

<template>
  <div class="hoy">
    <div class="principal">
      <SelectorDia v-model="dia" :hoy="hoy" />

      <section v-if="comidas.length" class="comidas" :aria-label="t('hoy.comidas')">
        <p class="secundario">{{ t('app.muestra') }}</p>
        <ul ref="lista">
          <li v-for="h in comidas" :key="h.clave" :data-hueco="h.clave">
            <div class="titulo">
              <h2>{{ t(`momento.${h.momento}`) }}</h2>
              <span v-if="h.comida" class="hecho"><Icono nombre="hecho" />{{ t('comida.comido') }}</span>
              <span v-else-if="h.fecha < hoy" class="secundario">{{ t('comida.sin_apuntar') }}</span>
            </div>
            <div class="linea">
              <TarjetaProteina v-if="h.comida" class="tarjeta" :proteina="h.comida.proteina" comida />
              <TarjetaProteina v-else-if="h.prevista" class="tarjeta" :proteina="h.prevista" />
              <p v-else class="tarjeta nada">{{ t('comida.sin_prevision') }}</p>

              <div v-if="h.comida" class="acciones">
                <button type="button" class="boton" :aria-label="etiqueta('deshacer', h)" @click="quitar(h)">
                  {{ t('comida.deshacer') }}
                </button>
                <button type="button" class="boton" :aria-label="etiqueta('corregir', h)" @click="otraCosa(h)">
                  {{ t('comida.corregir') }}
                </button>
              </div>
              <div v-else class="acciones">
                <button v-if="h.prevista" type="button" class="boton boton-principal comer"
                  :aria-label="etiqueta('lo_he_comido', h)" @click="registrar(h, h.prevista)">
                  {{ t('comida.lo_he_comido') }}
                </button>
                <button type="button" class="boton" :aria-label="etiqueta('otra_cosa', h)" @click="otraCosa(h)">
                  {{ t('comida.otra_cosa') }}
                </button>
              </div>
            </div>
          </li>
        </ul>
        <p v-if="aviso" class="aviso">{{ aviso }}</p>
      </section>
    </div>

    <section class="contadores" aria-labelledby="titulo-contadores">
      <div class="cabecera-contadores">
        <h2 id="titulo-contadores">{{ t('hoy.contadores') }}</h2>
        <RouterLink class="enlace" :to="{ name: 'historial', query: { vista: 'semana', fecha: dia } }">{{ t('nav.historial') }}</RouterLink>
      </div>
      <template v-if="registros.leida(lunes)">
        <Contador v-for="c in contadores" :key="c.id" :tipo="c.id" :unidad="c.unidad" :estado="c.estado"
          :progreso="c.progreso" :model-value="valor(dia, c.id)" @update:model-value="apuntar(dia, c.id, $event)" />
        <p v-if="!pendientes.length" class="completo secundario">{{ t('hoy.todo_apuntado') }}</p>
        <button v-else type="button" class="boton completo" @click="restoCero">{{ t('hoy.resto_cero') }}</button>
      </template>
      <p v-else-if="!errorLectura" class="secundario">{{ t('comun.cargando') }}</p>
      <AvisoError :clave="errorLectura" />
      <button v-if="errorLectura" type="button" class="boton completo" @click="leer">{{ t('comun.reintentar') }}</button>
    </section>

    <SelectorProteina ref="selector" @elegir="registrar(huecoElegido, $event)" />
  </div>
</template>

<style scoped>
.comidas { margin-top: 16px; }
li { padding: 8px 0; }
li h2 { font-size: 1rem; }
.linea { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px; }
.tarjeta { flex: 1 1 8rem; width: auto; min-width: 0; }
.nada {
  display: flex;
  align-items: center;
  min-height: 60px;
  padding: 8px 12px;
  border: 1px dashed var(--borde);
  border-radius: var(--radio-tarjeta);
}
.acciones { display: flex; gap: 8px; }
.acciones .boton { padding: 8px 10px; }
.titulo { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; }
/* Dos líneas, para que quepa junto a la tarjeta en el móvil */
.comer { max-width: 5.75rem; }
.hecho { display: flex; align-items: center; gap: 4px; color: var(--bien); font-weight: 700; }
.aviso { margin-top: 8px; padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }

.contadores { margin-top: 24px; }
.cabecera-contadores {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--linea);
}
.cabecera-contadores a { display: flex; align-items: center; min-height: var(--tactil); }
.completo { margin-top: 16px; }

@media (min-width: 900px) {
  .hoy { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 64px; align-items: start; }
  .contadores { margin-top: 16px; }
}
</style>
