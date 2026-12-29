<script setup>
defineProps({ nombre: { type: String, required: true } });

const TRAZOS = {
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  anterior: 'm15 5-7 7 7 7',
  siguiente: 'm9 5 7 7-7 7',
  hecho: 'm5 12.5 4.5 4.5L19 7',
  aviso: 'M12 7v6M12 17v.01M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z',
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
