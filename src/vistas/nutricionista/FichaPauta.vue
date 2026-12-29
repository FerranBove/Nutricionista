<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EditorVersiones from '../../componentes/EditorVersiones.vue';
import TextoToma from '../../componentes/TextoToma.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useFormato } from '../../composables/useFormato.js';
import { leerDiccionarios } from '../../datos/diccionarios.js';
import { guardarPauta, leerPautas, quitarPauta } from '../../datos/pautas.js';
import {
  MAX_RACIONES, PLANTILLA_PAUTA, PROTEINAS, cantidadesDeFilas, filaVacia, filasDeCantidades, raciones, sumaRaciones
} from '../../dominio/pauta.js';
import { MOMENTOS } from '../../dominio/tablero.js';
import { tienePesos, topeDeGrupo } from '../../dominio/topes.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t } = useI18n();
const { nombreDe, nombreProteina, enIdioma } = useFormato();
const TOMAS = ['desayuno', 'merienda'];

const alimentos = ref([]);
const f = reactive({ proteinas: [], cantidades: [], desayuno: [], merienda: [], consejos: [] });

async function leer() {
  alimentos.value = (await leerDiccionarios()).alimentos;
  return leerPautas(fila.id);
}
function rellenar(version) {
  const p = JSON.parse(JSON.stringify(version ?? PLANTILLA_PAUTA));
  const deCada = raciones(p);
  Object.assign(f, {
    verdura_min_g: p.verdura_min_g, aceite_max_g: p.aceite_max_g,
    proteinas: PROTEINAS.map((categoria_id) => ({ categoria_id, raciones: deCada[categoria_id] ?? 0 })),
    cantidades: filasDeCantidades(p.cantidades),
    consejos: p.consejos
  });
  for (const nombre of TOMAS) f[nombre] = p.tomas.filter((x) => x.toma === nombre);
}
const oNulo = (v) => (v === '' ? null : v);
async function guardar(desde, copia) {
  if (sumaRaciones(copia) > MAX_RACIONES) throw new Error('demasiadas_raciones');
  await guardarPauta(fila.id, desde, {
    // La verdura es un mínimo y el aceite, un máximo: el otro extremo no se usa
    verdura_min_g: oNulo(copia.verdura_min_g), verdura_max_g: null,
    aceite_min_g: null, aceite_max_g: oNulo(copia.aceite_max_g),
    proteinas: copia.proteinas.map((p) => ({ ...p, raciones: Number(p.raciones) || 0 })),
    cantidades: cantidadesDeFilas(copia.cantidades),
    tomas: TOMAS.flatMap((toma) => copia[toma].map((x) => ({ ...x, toma }))),
    consejos: copia.consejos
  });
}
const quitar = (desde) => quitarPauta(fila.id, desde);

const suma = computed(() => sumaRaciones(f));
const estadoSuma = computed(() => {
  if (suma.value > MAX_RACIONES) return 'de_mas';
  return suma.value < MAX_RACIONES ? 'de_menos' : 'justa';
});

const nombreFila = (c) =>
  c.categoria_id ? nombreProteina(c.categoria_id) : nombreDe(alimentos.value.find((a) => a.id === c.alimento_id) ?? { nombre_ca: c.alimento_id });
const alimentoDe = (c) => alimentos.value.find((a) => a.id === c.alimento_id);
// Solo los hidratos y las legumbres se pesan también en cocido
const conCocido = (c) => c.unidad === 'g' && ['hidrato', 'legumbre'].includes(c.categoria_id ?? alimentoDe(c)?.categoria_id);

const nuevo = ref('');
const disponibles = computed(() =>
  alimentos.value
    // «Huevo» es a la vez categoría y su único alimento: ya tiene fila
    .filter((a) => a.id !== a.categoria_id && (PROTEINAS.includes(a.categoria_id) || a.categoria_id === 'hidrato')
      && !f.cantidades.some((c) => c.alimento_id === a.id))
    .toSorted((a, b) => nombreDe(a).localeCompare(nombreDe(b)))
);
function anadirAlimento() {
  if (!nuevo.value) return;
  const fila = filaVacia({ alimento_id: nuevo.value });
  f.cantidades.push(fila);
  nuevo.value = '';
  anunciar(t('alimentos.anadido', { nombre: nombreFila(fila) }));
}
function quitarAlimento(fila) {
  f.cantidades = f.cantidades.filter((c) => c !== fila);
  anunciar(t('alimentos.quitado', { nombre: nombreFila(fila) }));
}
const TOMA_VACIA = { grupo_ca: '', grupo_es: '', texto_ca: '', texto_es: '' };
</script>

<template>
  <EditorVersiones class="pauta" :formulario="f" :leer="leer" :guardar="guardar" :quitar="quitar" :rellenar="rellenar"
    :aviso-plantilla="t('pauta.plantilla_aviso')">
    <section>
      <h2>{{ t('pauta.proteinas') }}</h2>
      <p class="secundario">{{ t('pauta.proteinas_ayuda') }}</p>
      <label v-for="p in f.proteinas" :key="p.categoria_id" class="racion">
        <span class="muestra" :style="{ background: `var(--p-${p.categoria_id})` }" />
        <span class="nombre">{{ nombreProteina(p.categoria_id) }}</span>
        <input v-model.number="p.raciones" type="number" inputmode="numeric" min="0" :max="MAX_RACIONES" step="1" required>
      </label>
      <p class="suma" :class="estadoSuma" role="status">
        {{ t('pauta.suma', { n: suma, v: MAX_RACIONES }) }}
        {{ estadoSuma === 'justa' ? '' : t(`pauta.${estadoSuma}`, { n: Math.abs(MAX_RACIONES - suma) }, Math.abs(MAX_RACIONES - suma)) }}
      </p>
    </section>

    <section>
      <h2>{{ t('pauta.por_comida') }}</h2>
      <label v-for="(campo, cosa) in { verdura: 'verdura_min_g', aceite: 'aceite_max_g' }" :key="cosa" class="racion">
        <span class="nombre">{{ t(`pauta.${cosa}_tope`) }}</span>
        <input v-model.number="f[campo]" type="number" inputmode="numeric" min="1" max="1000" step="1"> g
      </label>
    </section>

    <section>
      <h2>{{ t('pauta.cantidades') }}</h2>
      <p class="secundario">{{ t('pauta.cantidades_ayuda') }}</p>
      <fieldset v-for="c in f.cantidades" :key="`${c.categoria_id} ${c.alimento_id}`" class="cantidad">
        <legend class="solo-lector">{{ nombreFila(c) }}</legend>
        <div class="cabeza">
          <strong>{{ nombreFila(c) }}</strong>
          <select v-model="c.unidad" :aria-label="t('pauta.unidad')">
            <option v-for="u in ['g', 'ml', 'unidad']" :key="u" :value="u">{{ t(`unidad.${u}`) }}</option>
          </select>
          <button v-if="c.alimento_id" type="button" class="boton boton-texto"
            :aria-label="t('alimentos.quitar_uno', { nombre: nombreFila(c) })" @click="quitarAlimento(c)">{{ t('alimentos.quitar') }}</button>
        </div>
        <div v-for="m in MOMENTOS" :key="m" class="momento">
          <span>{{ t(`momento.${m}`) }}</span>
          <label>
            <input v-model.number="c[m].cantidad" type="number" inputmode="decimal" min="0.5" max="5000" step="0.5"
              :required="Boolean(conCocido(c) && c[m].cocido)" placeholder="–"
              :aria-label="`${t(`momento.${m}`)}, ${t(conCocido(c) ? 'cantidad.crudo' : 'pauta.cantidad')}`">
            <span v-if="conCocido(c)" aria-hidden="true">{{ t('cantidad.crudo') }}</span>
          </label>
          <label v-if="conCocido(c)">
            <input v-model.number="c[m].cocido" type="number" inputmode="decimal" min="0.5" max="5000" step="0.5"
              :aria-label="`${t(`momento.${m}`)}, ${t('cantidad.cocido')}`">
            <span aria-hidden="true">{{ t('cantidad.cocido') }}</span>
          </label>
        </div>
      </fieldset>
      <div class="anadir">
        <select v-model="nuevo" :aria-label="t('pauta.otro_alimento')">
          <option value="">{{ t('pauta.otro_alimento') }}</option>
          <option v-for="a in disponibles" :key="a.id" :value="a.id">{{ nombreDe(a) }}</option>
        </select>
        <button type="button" class="boton" :disabled="!nuevo" @click="anadirAlimento">{{ t('pauta.anadir') }}</button>
      </div>
    </section>

    <section v-for="toma in TOMAS" :key="toma">
      <h2>{{ t(`toma.${toma}`) }}</h2>
      <fieldset v-for="(x, i) in f[toma]" :key="i" class="bilingue">
        <legend class="solo-lector">{{ x.grupo_ca || t('pauta.grupo') }}</legend>
        <label class="campo"><span>{{ t('pauta.en_ca', { campo: t('pauta.grupo') }) }}</span><input v-model.trim="x.grupo_ca" required maxlength="100"></label>
        <label class="campo"><span>{{ t('pauta.en_es', { campo: t('pauta.grupo') }) }}</span><input v-model.trim="x.grupo_es" maxlength="100"></label>
        <label class="campo"><span>{{ t('pauta.en_ca', { campo: t('pauta.texto') }) }}</span><textarea v-model.trim="x.texto_ca" rows="3" required maxlength="500" /></label>
        <label class="campo"><span>{{ t('pauta.en_es', { campo: t('pauta.texto') }) }}</span><textarea v-model.trim="x.texto_es" rows="3" maxlength="500" /></label>
        <p v-if="tienePesos(enIdioma(x, 'texto') ?? '')" class="secundario vista">
          <template v-if="topeDeGrupo(enIdioma(x, 'grupo') ?? '', enIdioma(x, 'texto'))">{{ t('pauta.vera') }} <TextoToma :grupo="x" /></template>
          <template v-else>{{ t('pauta.sin_tope') }}</template>
        </p>
        <button type="button" class="boton boton-texto" :aria-label="t('alimentos.quitar_uno', { nombre: x.grupo_ca })"
          @click="f[toma].splice(i, 1)">{{ t('alimentos.quitar') }}</button>
      </fieldset>
      <button type="button" class="boton" @click="f[toma].push({ ...TOMA_VACIA })">{{ t('pauta.anadir_grupo') }}</button>
    </section>

    <section>
      <h2>{{ t('pauta.consejos') }}</h2>
      <fieldset v-for="(x, i) in f.consejos" :key="i" class="bilingue">
        <legend class="solo-lector">{{ t('pauta.consejo', { n: i + 1 }) }}</legend>
        <label class="campo"><span>{{ t('pauta.en_ca', { campo: t('pauta.texto') }) }}</span><textarea v-model.trim="x.texto_ca" rows="3" required maxlength="500" /></label>
        <label class="campo"><span>{{ t('pauta.en_es', { campo: t('pauta.texto') }) }}</span><textarea v-model.trim="x.texto_es" rows="3" maxlength="500" /></label>
        <button type="button" class="boton boton-texto" :aria-label="t('alimentos.quitar_uno', { nombre: t('pauta.consejo', { n: i + 1 }) })"
          @click="f.consejos.splice(i, 1)">{{ t('alimentos.quitar') }}</button>
      </fieldset>
      <button type="button" class="boton" @click="f.consejos.push({ texto_ca: '', texto_es: '' })">{{ t('pauta.anadir_consejo') }}</button>
    </section>
  </EditorVersiones>
</template>

<style scoped>
section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; justify-items: stretch; padding-top: 16px; border-top: 1px solid var(--linea); }
section > .boton { justify-self: start; }
input[type='number'] { width: 5.5rem; max-width: 100%; text-align: right; }
.racion { display: flex; align-items: center; gap: 8px; }
.racion .nombre { flex: 1; min-width: 0; }
.muestra { flex: none; width: 12px; height: 12px; border-radius: 3px; }
.suma { font-weight: 700; }
.justa { color: var(--bien); }
.de_menos { color: var(--limite); }
.de_mas { color: var(--superado); }
.vista { grid-column: 1 / -1; }
.cantidad { display: grid; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--linea); }
.cabeza { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.cabeza strong { flex: 1 1 9rem; }
.momento { display: grid; grid-template-columns: 4rem repeat(2, minmax(0, 1fr)); align-items: center; gap: 8px; }
.momento label { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; font-size: 0.875rem; }
.anadir { display: flex; flex-wrap: wrap; gap: 8px; }
.anadir select { flex: 0 1 18rem; min-width: 0; }
.bilingue { display: grid; gap: 8px 12px; padding: 8px 0 12px; border-bottom: 1px solid var(--linea); }
.bilingue .boton { justify-self: start; }
@media (min-width: 900px) {
  .bilingue { grid-template-columns: 1fr 1fr; }
  .cantidad { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr); align-items: center; }
  .momento { grid-template-columns: auto minmax(0, 1fr); }
  .momento > span { grid-row: span 2; }
}
</style>
