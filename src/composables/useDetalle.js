import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { leerDiccionarios } from '../datos/diccionarios.js';
import { useFormato } from './useFormato.js';
import { cargarPlatos, usePlatos } from './usePlatos.js';

// Compartidos: casi no cambian
const alimentos = ref([]);
const categorias = ref([]);
const alergenos = ref([]);
export const mapaAlimentos = computed(() => new Map(alimentos.value.map((a) => [a.id, a])));

let peticion = 0;
export async function cargarAlimentos() {
  const mia = ++peticion;
  const d = await leerDiccionarios();
  if (mia !== peticion) return;
  alimentos.value = d.alimentos;
  categorias.value = d.categorias;
  alergenos.value = d.alergenos;
}

// Todo lo que hace falta para poner nombre a comidas y menús
export const cargarNombres = () => Promise.all([cargarAlimentos(), cargarPlatos()]);

// El detalle de una comida en frases cortas
export function useDetalle() {
  const { t } = useI18n();
  const { nombreDe, conUnidad } = useFormato();
  const { platoDe } = usePlatos();
  const nombreAlimento = (id) => nombreDe(mapaAlimentos.value.get(id) ?? { nombre_ca: id });
  const nombreAlergeno = (id) => nombreDe(alergenos.value.find((a) => a.id === id) ?? { nombre_ca: id });

  function describir(d) {
    const frases = [];
    const junto = (...partes) => frases.push(partes.filter(Boolean).join(', '));
    if (platoDe(d.plato_id)) junto(nombreDe(platoDe(d.plato_id)));
    if (d.alimento_proteina_id || d.cantidad_proteina) {
      junto(d.alimento_proteina_id && nombreAlimento(d.alimento_proteina_id),
        d.cantidad_proteina && conUnidad(d.cantidad_proteina, d.unidad_proteina));
    }
    if (d.alimento_hidrato_id || d.cantidad_hidrato) {
      junto(d.alimento_hidrato_id && nombreAlimento(d.alimento_hidrato_id),
        d.cantidad_hidrato && `${conUnidad(d.cantidad_hidrato, 'g')} ${t(`cantidad.${d.estado_hidrato}`)}`);
    }
    if (d.verdura_g !== null || d.raciones_verdura !== null) {
      junto(t('tipo.verdura'), d.verdura_g !== null && conUnidad(d.verdura_g, 'g'),
        d.raciones_verdura !== null && t('detalle.raciones_n', { n: d.raciones_verdura }, d.raciones_verdura));
    }
    if (d.nota) frases.push(d.nota);
    return frases;
  }
  return { alimentos, categorias, alergenos, nombreAlimento, nombreAlergeno, describir };
}
