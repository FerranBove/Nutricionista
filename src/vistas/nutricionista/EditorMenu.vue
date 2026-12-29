<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoCantidades from '../../componentes/AvisoCantidades.vue';
import AvisoError from '../../componentes/AvisoError.vue';
import BarraGuardar from '../../componentes/BarraGuardar.vue';
import DialogoPublicar from '../../componentes/DialogoPublicar.vue';
import DialogoSinGuardar from '../../componentes/DialogoSinGuardar.vue';
import Icono from '../../componentes/Icono.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useConflictos } from '../../composables/useConflictos.js';
import { cargarNombres, mapaAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { usePlatos } from '../../composables/usePlatos.js';
import { useSinGuardar } from '../../composables/useSinGuardar.js';
import { olvidarDiccionarios } from '../../datos/diccionarios.js';
import { corregirMenu, guardarMenu, publicarMenu } from '../../datos/menus.js';
import { leerFicha } from '../../datos/pacientes.js';
import { lunesDe, sumarDias } from '../../dominio/fechas.js';
import { aptoPara, conflictos, conflictosHueco, generar, impedimentos, menuVigente, perfilDe, recuento } from '../../dominio/menus.js';
import { PROTEINAS, pautaVigente, raciones } from '../../dominio/pauta.js';

// Un borrador, a mano, rellenado solo o mezclando los dos; o uno publicado que hay que corregir.
const { fila, menu, menus, pautas, paraPublicar } = defineProps({
  fila: { type: Object, required: true },
  menu: { type: Object, required: true }, // id nulo = nuevo
  menus: { type: Array, required: true },
  pautas: { type: Array, required: true },
  paraPublicar: Boolean // pregunta enseguida si se publica
});
const emit = defineEmits(['cambio', 'cerrar', 'publicado']);
const { t } = useI18n();
const { nombreDe, nombreProteina, nombreDia, fechaMedia } = useFormato();
const { nombreAlimento, nombreAlergeno } = useDetalle();
const { platos, platoDe } = usePlatos();
const { explicar } = useConflictos();

const corrige = menu.estado === 'publicado';
const id = ref(menu.id);
const abierto = { nombre: menu.nombre, huecos: menu.huecos.map((h) => ({ ...h })) };
const f = reactive({ nombre: menu.nombre, vigente_desde: menu.vigente_desde, huecos: menu.huecos.map((h) => ({ ...h })) });
const dialogo = ref(null);
const { sucio, copiar, marcar } = useSinGuardar(f, dialogo);
if (!id.value) marcar(''); // uno nuevo aún no está guardado
const guardado = ref(false);
const envio = useEnvio();

const ficha = ref(fila);
const perfil = computed(() => perfilDe(ficha.value));
const otrasAlergias = computed(() => perfil.value.otras.trim());
const lunes = computed(() => {
  const este = lunesDe(hoy.value);
  const lista = Array.from({ length: 6 }, (_, i) => sumarDias(este, i * 7));
  return lista.includes(menu.vigente_desde) ? lista : [menu.vigente_desde, ...lista];
});
const pauta = computed(() => pautaVigente(pautas, f.vigente_desde));
const cuentas = computed(() => recuento(f.huecos, raciones(pauta.value)));
const cuadra = computed(() => PROTEINAS.every((p) => cuentas.value[p].menu === cuentas.value[p].pauta));
const problemas = computed(() => impedimentos(f.huecos, platos.value, perfil.value, mapaAlimentos.value));

const clave = (h) => `${h.dia} ${h.momento}`;
const dias = computed(() => [1, 2, 3, 4, 5, 6, 7].map((dia) => ({ dia, huecos: f.huecos.filter((h) => h.dia === dia) })));
const conflictoDe = (plato) => conflictos(plato, perfil.value, mapaAlimentos.value);
const noLeGusta = (plato) => plato.alimentos.some((a) => perfil.value.noGusta.includes(a.alimento_id));
// Los que sirven para ese hueco. Los prohibidos se ven, para saber por qué no se pueden elegir.
const opciones = (h) =>
  (platos.value ?? []).filter((p) => p.id === h.plato_id || (!p.archivado && p.proteina_id === h.proteina_id && aptoPara(p, h.momento)))
    .map((p) => {
      const prohibido = conflictoDe(p).length > 0;
      const nota = prohibido ? 'menus.no_puede' : noLeGusta(p) ? 'menus.no_le_gusta' : '';
      return { id: p.id, prohibido, texto: nombreDe(p) + (nota ? ` (${t(nota)})` : '') };
    }).toSorted((a, b) => a.prohibido - b.prohibido || a.texto.localeCompare(b.texto));

// Lo que hay que saber de un hueco
const motivos = ref({}); // «dia momento» → por qué el generador no puso plato
function avisosDe(h) {
  const motivo = !h.plato_id && motivos.value[clave(h)];
  return [
    motivo && t(`menus.motivo_${motivo}`),
    explicar(conflictosHueco(h, platoDe(h.plato_id), perfil.value, mapaAlimentos.value))
  ].filter(Boolean);
}
function cambiarProteina(h) {
  h.plato_id = null;
  delete motivos.value[clave(h)];
}

// ------------------------------------------------------- Rellenar el menú solo
const hayPlatos = computed(() => !platos.value || platos.value.some((p) => !p.archivado));
const resultado = ref('');
const previo = ref(null); // lo que había antes de generar
const errorGenerador = ref('');
function proponer() {
  const anterior = menuVigente(menus.filter((m) => m.id !== id.value), sumarDias(f.vigente_desde, -7));
  const r = generar({
    raciones: raciones(pauta.value), huecos: f.huecos, platos: platos.value, perfil: perfil.value,
    diccionario: mapaAlimentos.value, anterior: anterior?.huecos.map((h) => h.plato_id).filter(Boolean) ?? [],
    semilla: Math.floor(Math.random() * 1e6)
  });
  errorGenerador.value = r.error ? `menus.error_${r.error}` : '';
  resultado.value = '';
  if (r.error) return;
  previo.value ??= f.huecos; // lo original, aunque se prueben varias
  f.huecos = r.huecos;
  motivos.value = Object.fromEntries(r.avisos.map((a) => [clave(a), a.motivo]));
  guardado.value = false;
  resultado.value = t('menus.generado', { n: r.avisos.length }, r.avisos.length);
  anunciar(resultado.value);
}
function recuperar() {
  f.huecos = previo.value;
  previo.value = null;
  resultado.value = '';
  motivos.value = {};
}
watch(() => f.vigente_desde, () => { errorGenerador.value = ''; });

// ------------------------------------------------------- Guardar y publicar
async function escribir() {
  const copia = copiar();
  id.value = await guardarMenu(fila.id, pauta.value?.id ?? null, { id: id.value, ...JSON.parse(copia) });
  marcar(copia);
  emit('cambio');
}
async function guardar() {
  guardado.value = false;
  guardado.value = await envio.enviar(escribir);
}

const dialogoPublicar = ref(null);
const alergias = computed(() => [...perfil.value.alergenos.map(nombreAlergeno), ...perfil.value.alergia.map(nombreAlimento)]);
const sustituye = computed(() => menus.some((m) => m.id !== id.value && m.estado === 'publicado' && m.vigente_desde === f.vigente_desde));
const avisosPublicar = computed(() => [
  !cuadra.value && t('menus.no_cuadra'),
  ...f.huecos.flatMap((h) => avisosDe(h).map((a) => `${nombreDia(h.dia)}, ${t(`momento.${h.momento}`).toLowerCase()}: ${a}`))
].filter(Boolean));
async function publicar() {
  guardado.value = false;
  // La ficha, los platos o los alérgenos pueden haber cambiado desde que se abrió
  const alDia = await envio.enviar(async () => {
    olvidarDiccionarios();
    const [leida] = await Promise.all([leerFicha(fila.id), cargarNombres()]);
    if (!leida) throw new Error('paciente_no_encontrado');
    ficha.value = leida;
  });
  if (!alDia || problemas.value.length) return;
  const revisado = {
    otras_alergias: perfil.value.otras, alergenos: perfil.value.alergenos, alergias: perfil.value.alergia,
    ...(corrige ? { antes: abierto } : { huecos: f.huecos })
  };
  if (!(await dialogoPublicar.value?.preguntar())) return;
  // Lo que se publica es lo que se está viendo. Si no se ha tocado no se reescribe: la base de
  // datos comprueba que siga igual.
  const bien = await envio.enviar(async () => {
    if (corrige) {
      const copia = copiar();
      await corregirMenu({ id: id.value, ...JSON.parse(copia) }, revisado);
      marcar(copia);
    } else {
      if (sucio.value || !id.value) await escribir();
      await publicarMenu(id.value, revisado);
    }
  });
  if (bien) emit('publicado', corrige);
}
// Desde la lista, si no se puede publicar el motivo sale arriba: el botón queda lejos
const motivo = ref(null);
onMounted(async () => {
  if (!paraPublicar) return;
  await publicar();
  await nextTick();
  motivo.value?.focus();
});
async function cerrar() {
  if (!sucio.value || (await dialogo.value.preguntar())) emit('cerrar');
}
</script>

<template>
  <form class="editor" @submit.prevent="corrige ? publicar() : guardar()" @input="guardado = false">
    <button type="button" class="boton boton-texto volver" @click="cerrar"><Icono nombre="anterior" />{{ t('menus.volver') }}</button>
    <h2 tabindex="-1">{{ t(corrige ? 'menus.corregir_titulo' : menu.id ? 'menus.borrador' : 'menus.nuevo_titulo') }}</h2>
    <p v-if="corrige" class="aviso">{{ t('menus.corregir_ayuda') }}</p>
    <p v-if="paraPublicar && (envio.error.value || problemas.length)" ref="motivo" class="aviso problema" tabindex="-1">{{ t(envio.error.value || 'menus.hay_problemas') }}</p>

    <fieldset class="datos" :disabled="envio.enviando.value">
      <label class="campo"><span>{{ t('menus.nombre') }}</span><input v-model.trim="f.nombre" maxlength="100" autocomplete="off"></label>
      <label class="campo"><span>{{ t('menus.desde') }}</span>
        <select v-model="f.vigente_desde" :disabled="corrige">
          <option v-for="l in lunes" :key="l" :value="l">{{ t('menus.lunes', { fecha: fechaMedia(l, true) }) }}</option>
        </select></label>
    </fieldset>

    <p v-if="!pauta" class="aviso">{{ t('menus.sin_pauta') }}</p>
    <section v-else :aria-label="t('menus.raciones')">
      <ul class="cuentas">
        <li v-for="p in PROTEINAS" :key="p" :class="{ mal: cuentas[p].menu !== cuentas[p].pauta }">
          <span class="muestra" :style="{ background: `var(--p-${p})` }" />{{ nombreProteina(p) }}
          <strong>{{ t('semana.de', { n: cuentas[p].menu, v: cuentas[p].pauta }) }}</strong>
        </li>
      </ul>
      <p v-if="!cuadra" class="limite">{{ t('menus.no_cuadra') }}</p>
    </section>

    <section v-if="!corrige" class="generador">
      <h3>{{ t('menus.generador') }}</h3>
      <p class="secundario">{{ t('menus.generador_ayuda') }}</p>
      <p v-if="!hayPlatos" class="aviso">{{ t('menus.sin_platos') }}</p>
      <p v-if="otrasAlergias" class="aviso"><strong>{{ t('menus.otras_generador') }}</strong> {{ otrasAlergias }}</p>
      <div class="botones">
        <button type="button" class="boton" :disabled="!pauta || envio.enviando.value" @click="proponer">{{ t(previo ? 'menus.otra' : 'menus.generar') }}</button>
        <button v-if="previo" type="button" class="boton boton-texto" :disabled="envio.enviando.value" @click="recuperar">{{ t('menus.recuperar') }}</button>
      </div>
      <p v-if="resultado">{{ resultado }}</p>
      <AvisoError :clave="errorGenerador" />
    </section>

    <fieldset :disabled="envio.enviando.value">
      <legend class="solo-lector">{{ t('nav.menu') }}</legend>
      <div v-for="d in dias" :key="d.dia" class="dia">
        <h3>{{ nombreDia(d.dia) }}</h3>
        <fieldset v-for="h in d.huecos" :key="h.momento" class="hueco">
          <legend><span class="solo-lector">{{ nombreDia(h.dia) }}, </span>{{ t(`momento.${h.momento}`) }}</legend>
          <select v-model="h.proteina_id" :aria-label="t('platos.proteina')" @change="cambiarProteina(h)">
            <option :value="null">{{ t('platos.sin_proteina') }}</option>
            <option v-for="p in PROTEINAS" :key="p" :value="p">{{ nombreProteina(p) }}</option>
          </select>
          <select v-model="h.plato_id" :aria-label="t('menus.plato')">
            <option :value="null">{{ t('menus.sin_plato') }}</option>
            <option v-for="o in opciones(h)" :key="o.id" :value="o.id" :disabled="o.prohibido">{{ o.texto }}</option>
          </select>
          <label v-if="!corrige" class="marca"><input v-model="h.bloqueado" type="checkbox"><Icono nombre="candado" />{{ t('menus.bloquear') }}</label>
          <p v-for="(a, i) in avisosDe(h)" :key="i" class="limite">{{ a }}</p>
        </fieldset>
      </div>
    </fieldset>

    <AvisoCantidades v-if="pauta" :huecos="f.huecos" :pauta="pauta" :paciente-id="fila.id" />
    <p v-if="problemas.length" class="problema">{{ t(corrige ? 'menus.hay_problemas_corregir' : 'menus.hay_problemas') }}</p>
    <BarraGuardar :error="envio.error.value" :enviando="envio.enviando.value" :sucio="sucio" :guardado="guardado"
      :texto="corrige ? 'menus.corregir' : 'menus.guardar'" :bloqueado="corrige && problemas.length > 0">
      <button v-if="!corrige" type="button" class="boton" :disabled="envio.enviando.value || problemas.length > 0" @click="publicar">{{ t('menus.publicar') }}</button>
    </BarraGuardar>
    <DialogoPublicar ref="dialogoPublicar" :alergias="alergias" :otras="otrasAlergias" :sustituye="sustituye" :corrige="corrige" :avisos="avisosPublicar" />
    <DialogoSinGuardar ref="dialogo" />
  </form>
</template>

<style scoped>
.editor { display: grid; gap: 16px; max-width: 52rem; }
.volver { padding-left: 0; }
.datos { display: grid; gap: 12px; }
.aviso { padding: 12px; border-left: 4px solid var(--limite); background: var(--superficie); overflow-wrap: anywhere; }
.cuentas { display: flex; flex-wrap: wrap; gap: 4px 20px; }
.muestra { display: inline-block; width: 12px; height: 12px; margin-right: 6px; border-radius: 3px; }
.mal strong, .limite { color: var(--limite); }
.problema { color: var(--superado); font-weight: 700; }
h3 { font-size: 1.125rem; }
.generador { display: grid; gap: 8px; padding: 16px 0; border: solid var(--linea); border-width: 1px 0; }
select { min-width: 0; max-width: 100%; }
.dia { display: grid; gap: 12px; padding: 16px 0; border-bottom: 1px solid var(--linea); }
.hueco { display: grid; gap: 4px; align-content: start; }
.hueco select { width: 100%; min-width: 0; }
.hueco .marca svg { width: 20px; height: 20px; }
@media (min-width: 900px) {
  .datos { grid-template-columns: 1fr 1fr; }
  .dia { grid-template-columns: 6rem minmax(0, 1fr) minmax(0, 1fr); gap: 24px; }
}
</style>
