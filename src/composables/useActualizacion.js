import { useRegisterSW } from 'virtual:pwa-register/vue';

export function useActualizacion() {
  const { needRefresh, updateServiceWorker } = useRegisterSW();
  return {
    hayVersion: needRefresh,
    actualizar: () => updateServiceWorker(true),
    posponer: () => { needRefresh.value = false; }
  };
}
