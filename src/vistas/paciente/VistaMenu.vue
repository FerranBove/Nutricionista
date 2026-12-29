<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import CantidadPauta from '../../componentes/CantidadPauta.vue';
import MenuSemana from '../../componentes/MenuSemana.vue';
import TextoToma from '../../componentes/TextoToma.vue';
import { useDetalle } from '../../composables/useDetalle.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useMisAlergias } from '../../composables/useMisAlergias.js';
import { useTablero } from '../../composables/useTablero.js';
import { diaSemana, lunesDe } from '../../dominio/fechas.js';
import { menuVigente } from '../../dominio/menus.js';
import { PROTEINAS, filasDeCantidades } from '../../dominio/pauta.js';
import { MOMENTOS } from '../../dominio/tablero.js';

const { t } = useI18n();
const { nombreDe, nombreProteina, partes, gramos, enIdioma, delDia } = useFormato();
const { alimentos, categorias, nombreAlimento } = useDetalle();
const datos = useTablero();
const { errorLectura } = datos;

const esteLunes = computed(() => lunesDe(hoy.value));
const leer = () => datos.leerSemana(esteLunes.value);
watch(esteLunes, leer, { immediate: true });
// Se puede mirar ya lo que hay para más adelante: menús y pautas
const futuros = computed(() => {
  const menus = datos.menus.value.filter((m) => m.estado === 'publicado');
  const fechas = [...menus, ...(datos.pautas.value ?? [])].map((x) => x.vigente_desde).filter((d) => d > esteLunes.value);
  return [...new Set(fechas)].sort();
});
const pautaFutura = computed(() => (datos.pautas.value ?? []).map((p) => p.vigente_desde).filter((d) => d > lunes.value).sort()[0]);
const elegido = ref(null);
const lunes = computed(() => (futuros.value.includes(elegido.value) ? elegido.value : esteLunes.value));
const publicado = computed(() => menuVigente(datos.menus.value, lunes.value));
// Para avisar si un plato choca con una alergia apuntada después de publicar
const { perfil, error: errorAlimentos, cargar: leerAlimentos } = useMisAlergias();
const alVolver = () => { if (document.visibilityState === 'visible') { leer(); leerAlimentos(); } };
document.addEventListener('visibilitychange', alVolver);
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));
leerAlimentos();

const listo = computed(() => Boolean(datos.tablero(esteLunes.value)));
const vigente = computed(() => datos.pauta(lunes.value));
const filas = computed(() =>
  filasDeCantidades(vigente.value.cantidades).map((f) => ({
    clave: `${f.categoria_id} ${f.alimento_id}`,
    color: f.categoria_id,
    nombre: f.categoria_id ? nombreProteina(f.categoria_id) : nombreAlimento(f.alimento_id),
    ...Object.fromEntries(MOMENTOS.map((m) => [m, f[m].cantidad === null ? null
      : { cantidad: f[m].cantidad, cantidad_cocido: f[m].cocido, unidad: f.unidad }]))
  }))
);
const porComida = computed(() => ({ verdura: gramos('min', vigente.value.verdura_min_g), aceite: gramos('max', vigente.value.aceite_max_g) }));
const tituloCantidades = ref(null);
function irACantidades() {
  tituloCantidades.value.scrollIntoView();
  tituloCantidades.value.focus({ preventScroll: true });
}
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
    <template v-else>
      <button v-if="vigente" type="button" class="boton ir" @click="irACantidades">{{ t('menu.ver_cantidades') }}</button>
      <div v-else class="aviso">
        <p>{{ t('menu.sin_pauta') }}</p>
        <p v-if="pautaFutura">{{ t('menu.pauta_futura', { fecha: delDia(pautaFutura) }) }}</p>
      </div>
      <label v-if="futuros.length" class="campo semanas"><span>{{ t('menu.semana') }}</span>
        <select v-model="elegido">
          <option :value="null">{{ t('menu.esta_semana') }}</option>
          <option v-for="f in futuros" :key="f" :value="f">{{ t('menu.a_partir', { fecha: delDia(f) }) }}</option>
        </select></label>
      <section>
        <h2>{{ t('menu.menu_semana') }}</h2>
        <p v-if="!publicado">{{ t('menu.sin_menu') }}</p>
        <p v-else-if="!perfil" class="secundario">{{ t(errorAlimentos ? 'menu.no_cargado' : 'comun.cargando') }}</p>
        <MenuSemana v-else :huecos="publicado.huecos" :pauta="vigente" :perfil="perfil" :dia-actual="lunes === esteLunes ? diaSemana(hoy) : 0"
          :aviso="t('menu.aviso_alergia')" />
        <RouterLink class="enlace anteriores" :to="{ name: 'menus_anteriores' }">{{ t('menu.anteriores') }}</RouterLink>
      </section>
    </template>
    <template v-if="listo && vigente">
      <section>
        <h2 id="titulo-cantidades" ref="tituloCantidades" tabindex="-1">{{ t('menu.cantidades') }}</h2>
        <p class="secundario">{{ t('menu.en_crudo') }}</p>
        <div class="tabla" role="region" tabindex="0" aria-labelledby="titulo-cantidades">
        <table aria-labelledby="titulo-cantidades">
          <thead>
            <tr>
              <th scope="col">{{ t('menu.alimento') }}</th>
              <th v-for="m in MOMENTOS" :key="m" scope="col">{{ t(`momento.${m}`) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filas" :key="f.clave">
              <th scope="row"><span v-if="f.color" class="muestra" :style="{ background: `var(--p-${f.color})` }" />{{ f.nombre }}</th>
              <td v-for="m in MOMENTOS" :key="m" :class="{ secundario: !f[m] }"><CantidadPauta :partes="partes(f[m])" /></td>
            </tr>
            <tr v-for="(cuanto, cosa) in porComida" :key="cosa">
              <th scope="row">{{ t(`pauta.${cosa}`) }}</th>
              <td v-for="m in MOMENTOS" :key="m" :class="{ secundario: !cuanto.length }"><CantidadPauta :partes="cuanto" /></td>
            </tr>
          </tbody>
        </table>
        </div>
      </section>

      <template v-for="toma in TOMAS" :key="toma">
        <section v-if="deToma(toma).length">
          <h2>{{ t(`toma.${toma}`) }}</h2>
          <dl>
            <div v-for="(x, i) in deToma(toma)" :key="i">
              <dt>{{ enIdioma(x, 'grupo') }}</dt>
              <dd><TextoToma :grupo="x" /></dd>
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
      <AvisoError :clave="errorAlimentos" />
      <button v-if="errorAlimentos" type="button" class="boton" @click="leerAlimentos">{{ t('comun.reintentar') }}</button>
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
.menu { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; max-width: 46rem; }
.semanas { max-width: 20rem; }
.ir { justify-self: start; }
.aviso { padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }
th .muestra { display: inline-block; margin-right: 8px; }
.anteriores { display: inline-flex; align-items: center; min-height: var(--tactil); }
/* Con el texto muy ampliado se desplaza la tabla, no la página */
.tabla { overflow-x: auto; }
table { width: 100%; margin-top: 8px; border-collapse: collapse; }
th, td { padding: 10px 0 10px 8px; border-bottom: 1px solid var(--linea); text-align: right; vertical-align: top; font-variant-numeric: tabular-nums; }
th:first-child { width: 34%; padding-left: 0; text-align: left; }
thead th { font-size: 0.875rem; font-weight: 400; color: var(--tinta-suave); }
tbody th { line-height: 1.3; hyphens: auto; }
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
