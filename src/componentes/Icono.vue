<script setup>
defineProps({ nombre: { type: String, required: true } });

const TRAZOS = {
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  anterior: 'm15 5-7 7 7 7',
  siguiente: 'm9 5 7 7-7 7',
  hecho: 'm5 12.5 4.5 4.5L19 7',
  aviso: 'M12 7v6M12 17v.01M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z',
  perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.5-6 8-6s8 2 8 6',
  pacientes: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 15c2 .7 3.5 2.5 3.5 5',
  platos: 'M3 13h18a9 8 0 0 1-18 0ZM8 9c0-2 2-2 2-4M14 9c0-2 2-2 2-4',
  alimentos: 'M12 8c-2-2-7-2-7 4 0 5 3 9 5 9 1 0 1-.5 2-.5s1 .5 2 .5c2 0 5-4 5-9 0-6-5-6-7-4ZM12 8c0-3 1-4.500 3-5',
  candado: 'M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11',
  duda: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.01M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z',
  reloj: 'M12 7v5l3 2M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z',
  hoy: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  semana: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  menu: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  evolucion: 'M4 4v16h16M8 15l4-5 3 3 5-7'
};
</script>

<template>
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="TRAZOS[nombre]" />
  </svg>
</template>
