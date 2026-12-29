<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Contador from '../../componentes/Contador.vue';
import Icono from '../../componentes/Icono.vue';
import SelectorDia from '../../componentes/SelectorDia.vue';
import SelectorProteina from '../../componentes/SelectorProteina.vue';
import TarjetaProteina from '../../componentes/TarjetaProteina.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useComidas } from '../../composables/useComidas.js';
import { useFormato } from '../../composables/useFormato.js';
import { OBJETIVOS, useMuestra } from '../../composables/useMuestra.js';
import { diasDeSemana, lunesDe, sumarDias } from '../../dominio/fechas.js';
import { evaluar, sinDato } from '../../dominio/objetivos.js';

const { t } = useI18n();
const { nombreProteina, nombreHueco } = useFormato();
const { hoy, tablero, valor, apuntar } = useMuestra();
const { aviso, comer, deshacer } = useComidas();

const dia = ref(hoy.value);
const primera = lunesDe(sumarDias(hoy.value, -7));
const lunes = computed(() => lunesDe(dia.value));
const comidas = computed(() => tablero(lunes.value).huecos.filter((h) => h.fecha === dia.value));

watch(dia, () => { aviso.value = ''; });
// Si cambia el día con la app abierta y se estaba en «hoy», se sigue en «hoy»
watch(hoy, (nuevo, viejo) => { if (dia.value === viejo) dia.value = nuevo; });

const contadores = computed(() =>
  OBJETIVOS.map((o) => {
    const terminado = o.periodo === 'dia' ? dia.value < hoy.value : sumarDias(lunes.value, 6) < hoy.value;
    const dias = diasDeSemana(lunes.value).filter((d) => d <= hoy.value);
    const valores = (o.periodo === 'dia' ? [dia.value] : dias).map((d) => valor(d, o.tipo));
    const r = evaluar(o, valores, terminado);
    return { ...o, estado: r.estado, progreso: textoProgreso(o, r, terminado, dias) };
  })
);

function textoProgreso(o, r, terminado, dias) {
  const datos = { n: r.total, v: o.valor };
  if (o.periodo === 'dia') return t(`objetivo.dia.${r.estado}`, datos);

  const partes = [];
  if (r.estado === 'dentro') {
    const quedan = o.valor - r.total;
    partes.push(
      terminado
        ? t('objetivo.semana.dentro_terminado', datos)
        : t('objetivo.semana.dentro', { n: quedan }, quedan)
    );
  } else {
    partes.push(t(`objetivo.${o.metrica === 'dias' ? 'dias' : 'semana'}.${r.estado}`, datos));
  }
  // Hoy todavía se puede apuntar: no cuenta como día que falta
  const faltan = dias.filter((d) => d < hoy.value && sinDato(valor(d, o.tipo))).length;
  if (faltan) partes.push(t('objetivo.faltan_dias', { n: faltan }, faltan));
  if (r.incompleto) partes.push(t('objetivo.incompleto'));
  return partes.join('. ');
}

const pendientes = computed(() => OBJETIVOS.filter((o) => sinDato(valor(dia.value, o.tipo))));
function restoCero() {
  if (!pendientes.value.length) return;
  for (const o of pendientes.value) apuntar(dia.value, o.tipo, 0);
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
      <SelectorDia v-model="dia" :hoy="hoy" :primera="primera" />

      <section class="comidas" :aria-label="t('hoy.comidas')">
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
      <h2 id="titulo-contadores">{{ t('hoy.contadores') }}</h2>
      <Contador v-for="c in contadores" :key="c.tipo" :tipo="c.tipo" :unidad="c.unidad" :estado="c.estado"
        :progreso="c.progreso" :model-value="valor(dia, c.tipo)"
        @update:model-value="apuntar(dia, c.tipo, $event)" />
      <p v-if="!pendientes.length" class="completo secundario">{{ t('hoy.todo_apuntado') }}</p>
      <button v-else type="button" class="boton completo" @click="restoCero">{{ t('hoy.resto_cero') }}</button>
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
.contadores h2 { padding-bottom: 8px; border-bottom: 1px solid var(--linea); }
.completo { margin-top: 16px; }

@media (min-width: 900px) {
  .hoy { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 64px; align-items: start; }
  .contadores { margin-top: 16px; }
}
</style>
