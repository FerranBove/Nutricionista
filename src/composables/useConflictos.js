import { useI18n } from 'vue-i18n';
import { useDetalle } from './useDetalle.js';

// Explica por qué un paciente no puede comer un plato (conflictosHueco, en dominio/menus.js)
export function useConflictos() {
  const { t } = useI18n();
  const { nombreAlimento, nombreAlergeno } = useDetalle();
  const motivo = (m) => (['alimento', 'desconocido'].includes(m) ? t(`conflicto.${m}`) : nombreAlergeno(m));
  return {
    explicar: (lista) => lista.map((c) => (c.tipo !== 'alergia'
      ? t(`conflicto.${c.tipo}`)
      : t('conflicto.lleva', { alimento: nombreAlimento(c.alimento_id), motivos: c.motivos.map(motivo).join(', ') }))).join('. ')
  };
}
