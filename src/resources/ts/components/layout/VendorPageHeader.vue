<script setup lang="ts">
import { watch } from 'vue'

const props = defineProps<{ title: string, description?: string, subtitle?: string, icon?: string }>()
watch(() => props.title, title => {
  document.title = title + ' | ISC Vendor Portal'
}, { immediate: true })
</script>

<template>
  <header class="vendor-heading">
    <div>
      <h1>{{ title }}</h1>
      <p v-if="description || subtitle">{{ description || subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
      <slot name="actions" />
    </div>
  </header>
</template>
