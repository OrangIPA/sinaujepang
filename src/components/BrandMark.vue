<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <RouterLink to="/" class="brand" aria-label="Sinau Jepang, back to overview">
    <span class="brand-mark" aria-hidden="true">あ</span>
    <span class="brand-word">
      <span class="brand-name">sinau</span>
      <span class="brand-sub">jepang</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  width: fit-content;
  color: var(--ink);
  text-decoration: none;
  border-radius: 14px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  color: #faf4e9;
  background: var(--accent);
  box-shadow:
    inset 0 0 0 1px rgba(61, 20, 12, 0.14),
    0 4px 12px rgba(151, 57, 37, 0.18);
  font-family: var(--font-jp);
  font-size: 20px;
  line-height: 1;
  padding-bottom: 1px;
  transition: transform 220ms ease;
}

.brand:hover .brand-mark {
  transform: rotate(-7deg);
}

.brand-word {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.brand-name {
  font-family: var(--font-display);
  font-size: 25px;
  font-weight: 600;
  line-height: 0.88;
  letter-spacing: -0.04em;
}

.brand-sub {
  color: var(--muted);
  font-size: 8px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.25em;
  text-transform: uppercase;
}

.brand:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 5px;
}

@media (max-width: 420px) {
  .brand-word {
    display: none;
  }
}
</style>
