import { computed, ref } from 'vue';
import { leerPlatos } from '../datos/platos.js';

// Los platos que puede ver quien ha entrado: los suyos o los de sus menús
const platos = ref(null);
const porId = computed(() => new Map((platos.value ?? []).map((p) => [p.id, p])));

let peticion = 0;
export async function cargarPlatos() {
  const mia = ++peticion;
  const leidos = await leerPlatos();
  if (mia === peticion) platos.value = leidos;
}

export const usePlatos = () => ({ platos, platoDe: (id) => porId.value.get(id) ?? null });
