import { useI18n } from 'vue-i18n';
import { cantidadesPlato } from '../dominio/menus.js';
import { mapaAlimentos, useDetalle } from './useDetalle.js';
import { useFormato } from './useFormato.js';
import { usePlatos } from './usePlatos.js';

// Qué lleva una comida del menú y cuánto toca de cada cosa, según la pauta
export function useCantidades() {
  const { t } = useI18n();
  const { nombreProteina, cantidad, intervalo } = useFormato();
  const { nombreAlimento } = useDetalle();
  const { platoDe } = usePlatos();
  const nombres = (lista) => lista
    .map((a) => (a.opcional ? t('menus.opcional', { nombre: nombreAlimento(a.alimento_id) }) : nombreAlimento(a.alimento_id))).join(', ');

  // «por comida» sobra: ya se está dentro de una
  const verdura = (pauta) => (pauta?.verdura_min_g && pauta.verdura_max_g
    ? t('cantidad.rango', { min: pauta.verdura_min_g, max: pauta.verdura_max_g })
    : intervalo(pauta?.verdura_min_g, pauta?.verdura_max_g));

  // hueco = { momento, proteina_id, plato_id } → [{ nombre, cantidad, definida }]
  function lineas(h, pauta) {
    const plato = platoDe(h.plato_id);
    if (!plato && !h.proteina_id) return [];
    const de = (papel) => (plato?.alimentos ?? []).filter((a) => a.papel === papel);
    const lista = cantidadesPlato(plato ?? { proteina_id: h.proteina_id, alimentos: [] }, pauta, h.momento, mapaAlimentos.value)
      .map((c) => ({ nombre: c.alimentos.length ? nombres(de(c.papel)) : nombreProteina(plato?.proteina_id ?? h.proteina_id), cantidad: cantidad(c.cantidad), definida: Boolean(c.cantidad) }));
    // La verdura toca en cada comida, aunque el plato no diga cuál
    const hayVerdura = Boolean(pauta?.verdura_min_g || pauta?.verdura_max_g);
    if (de('verdura').length || hayVerdura) {
      lista.push({ nombre: nombres(de('verdura')) || t('tipo.verdura'), cantidad: verdura(pauta), definida: hayVerdura });
    }
    if (de('otro').length) lista.push({ nombre: nombres(de('otro')), cantidad: '', definida: false });
    return lista;
  }
  return { lineas };
}
