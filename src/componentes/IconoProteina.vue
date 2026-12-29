<script setup>
defineProps({ proteina: { type: String, required: true } });
</script>

<!-- Dibujos propios: vista lateral, trazo de 2 px y relleno plano. -->
<template>
  <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" fill="none"
    stroke="var(--tinta)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <template v-if="proteina === 'huevo'">
      <path fill="#fff" d="M20 4c6.5 0 12 10 12 18.5C32 30 27 35 20 35S8 30 8 22.5C8 14 13.5 4 20 4Z" />
      <circle fill="#F08C1E" cx="20" cy="23" r="6.5" />
    </template>
    <template v-else-if="proteina === 'carne_blanca'">
      <path fill="#fff" d="m15 22-7 7c-2-1-4 0-4 2s1.5 3 3 2.5C6.5 35 7.5 36.5 9.5 36.5s3-2 2-4l7-7Z" />
      <path fill="#C8733C" d="M15 25c-4-5-2-13 4-17.5S33 4 35 8s1 11-4.5 16S19 29 15 25Z" />
      <path d="M22 11c-2.5 1.5-4 4-4 6.5" />
    </template>
    <template v-else-if="proteina === 'carne_roja'">
      <path fill="#fff" d="M5 17C5 9 13 5 22 6s14 6 13 13-6 7-9 10-7 6-12 4S5 25 5 17Z" />
      <path fill="#B8303F" d="M9 17.5c0-5 6-8.5 12.5-7.5S31.5 14 31 18.5s-5 5.5-8 8-5 4-8.5 2.5S9 23 9 17.5Z" />
      <circle fill="#fff" cx="17" cy="18" r="3.5" />
    </template>
    <template v-else-if="proteina === 'pescado_azul'">
      <path fill="#2F5F98" d="M28 20l8-7c-1 5-1 9 0 14Z" />
      <path fill="#fff" d="M3 21c5-7 11-9 16-9s9 3 11 8c-3 5-7 8-12 8S7 26 3 21Z" />
      <path fill="#2F5F98" d="M3 21c5-7 11-9 16-9s9 3 11 8c-7-2-18-2-27 1Z" />
      <path d="M11 24v.01M17 24.5h7" />
    </template>
    <template v-else-if="proteina === 'pescado_blanco'">
      <path fill="#fff" d="M25 15l10-7c-1 5-1 9 0 14Z" />
      <path fill="#fff" d="M3 16C6 8 12 4 17 4s9 5 11 11c-2 6-6 11-11 11S6 23 3 16Z" />
      <path d="M9 13v.01M15 10c2 3 2 8 0 11" />
      <path fill="#E9785F" d="M27 36c-6 0-10-3-10-7 0-3 4-7 10-7s10 4 10 7c0 4-4 7-10 7Z" />
      <path d="M27 36V26M27 36l-5-8M27 36l5-8" />
    </template>
    <template v-else-if="proteina === 'legumbre'">
      <path fill="#5E8A2F" d="M4 12c3 14 14 21 31 18 1-4-1-7-4-8C22 23 13 18 10 10 7 9 5 10 4 12Z" />
      <circle fill="#DCEBAA" cx="12" cy="18" r="4" />
      <circle fill="#DCEBAA" cx="19.5" cy="23.5" r="4" />
      <circle fill="#DCEBAA" cx="28" cy="25.5" r="4" />
      <path d="M4 12 3 7" />
    </template>
    <template v-else-if="proteina === 'queso'">
      <path fill="#FFE9A8" d="M4 19 27 7c5 1 9 6 9 12Z" />
      <path fill="#FFD25E" d="M4 19h32v14H4Z" />
      <circle fill="#fff" cx="13" cy="26" r="3" />
      <path fill="#fff" d="M36 23a4 4 0 0 0 0 7ZM21 33a3.5 3.5 0 0 1 7 0Z" />
    </template>
  </svg>
</template>
