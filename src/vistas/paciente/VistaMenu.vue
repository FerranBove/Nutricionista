<script setup>
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import { cargarAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useTablero } from '../../composables/useTablero.js';
import { lunesDe } from '../../dominio/fechas.js';
import { PROTEINAS, filasDeCantidades } from '../../dominio/pauta.js';
import { MOMENTOS } from '../../dominio/tablero.js';

const { t } = useI18n();
const { nombreDe, nombreProteina, cantidad, enIdioma, intervalo } = useFormato();
const { alimentos, categorias, nombreAlimento } = useDetalle();
const datos = useTablero();
const { errorLectura } = datos;

const lunes = computed(() => lunesDe(hoy.value));
const leer = () => datos.leerSemana(lunes.value);
watch(lunes, leer, { immediate: true });
const lectura = useEnvio();
const leerAlimentos = () => lectura.enviar(cargarAlimentos);
leerAlimentos();

const listo = computed(() => Boolean(datos.tablero(lunes.value)));
const vigente = computed(() => datos.pauta(lunes.value));
const filas = computed(() =>
  filasDeCantidades(vigente.value.cantidades).map((f) => ({
    clave: `${f.categoria_id} ${f.alimento_id}`,
    nombre: f.categoria_id ? nombreProteina(f.categoria_id) : nombreAlimento(f.alimento_id),
    ...Object.fromEntries(MOMENTOS.map((m) => [m, f[m].cantidad === null ? null
      : { cantidad: f[m].cantidad, cantidad_cocido: f[m].cocido, unidad: f.unidad }]))
  }))
);
const TOMAS = ['desayuno', 'merienda'];
const deToma = (toma) => vigente.value.tomas.filter((x) => x.toma === toma);
const guia = computed(() =>
  categorias.value.map((c) => ({
    ...c, alimentos: alimentos.value.filter((a) => a.categoria_id === c.id).map(nombreDe).toSorted((a, b) => a.localeCompare(b))
  })).filter((c) => c.alimentos.length)
);
</script>

<template>
  <div class="menu">
    <h1>{{ t('nav.menu') }}</h1>

    <AvisoError :clave="errorLectura" />
    <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!listo" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!vigente">{{ t('menu.sin_pauta') }}</p>
    <template v-else>
      <section>
        <h2 id="titulo-cantidades">{{ t('pauta.cantidades') }}</h2>
        <p class="secundario">{{ t('menu.en_crudo') }}</p>
        <table aria-labelledby="titulo-cantidades">
          <thead>
            <tr>
              <th scope="col">{{ t('menu.alimento') }}</th>
              <th v-for="m in MOMENTOS" :key="m" scope="col">{{ t(`momento.${m}`) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filas" :key="f.clave">
              <th scope="row">{{ f.nombre }}</th>
              <td v-for="m in MOMENTOS" :key="m" :class="{ secundario: !f[m] }">{{ cantidad(f[m]) }}</td>
            </tr>
          </tbody>
        </table>
        <ul class="puntos">
          <li v-for="cosa in ['verdura', 'aceite']" :key="cosa">
            {{ t(`pauta.${cosa}`) }}: {{ intervalo(vigente[`${cosa}_min_g`], vigente[`${cosa}_max_g`]) }}
          </li>
        </ul>
      </section>

      <template v-for="toma in TOMAS" :key="toma">
        <section v-if="deToma(toma).length">
          <h2>{{ t(`toma.${toma}`) }}</h2>
          <dl>
            <div v-for="(x, i) in deToma(toma)" :key="i">
              <dt>{{ enIdioma(x, 'grupo') }}</dt>
              <dd>{{ enIdioma(x, 'texto') }}</dd>
            </div>
          </dl>
        </section>
      </template>

      <section v-if="vigente.consejos.length">
        <h2>{{ t('pauta.consejos') }}</h2>
        <ul class="puntos"><li v-for="(x, i) in vigente.consejos" :key="i">{{ enIdioma(x, 'texto') }}</li></ul>
      </section>
    </template>

    <section>
      <h2>{{ t('menu.guia') }}</h2>
      <AvisoError :clave="lectura.error.value" />
      <button v-if="lectura.error.value" type="button" class="boton" @click="leerAlimentos">{{ t('comun.reintentar') }}</button>
      <details v-for="c in guia" :key="c.id">
        <summary>
          <span v-if="PROTEINAS.includes(c.id)" class="muestra" :style="{ background: `var(--p-${c.id})` }" />{{ nombreDe(c) }}
        </summary>
        <p>{{ c.alimentos.join(', ') }}</p>
      </details>
    </section>
  </div>
</template>

<style scoped>
.menu { display: grid; gap: 24px; max-width: 46rem; }
table { width: 100%; margin-top: 8px; border-collapse: collapse; }
th, td { padding: 10px 0 10px 8px; border-bottom: 1px solid var(--linea); text-align: right; vertical-align: top; font-variant-numeric: tabular-nums; }
th:first-child { width: 34%; padding-left: 0; text-align: left; }
thead th { font-size: 0.875rem; font-weight: 400; color: var(--tinta-suave); }
tbody th { line-height: 1.3; }
.puntos { margin-top: 12px; padding-left: 20px; list-style: disc; }
.puntos li { margin-top: 8px; }
dl, dd { margin: 0; }
dl div { padding: 10px 0; border-bottom: 1px solid var(--linea); }
dt { font-weight: 700; }
details { border-bottom: 1px solid var(--linea); }
summary { display: flex; align-items: center; gap: 8px; min-height: var(--tactil); font-weight: 700; cursor: pointer; }
summary::after { content: '+'; margin-left: auto; font-size: 1.5rem; font-weight: 400; }
details[open] summary::after { content: '−'; }
details p { padding-bottom: 12px; }
.muestra { flex: none; width: 12px; height: 12px; border-radius: 3px; }
</style>
