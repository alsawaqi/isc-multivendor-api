<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useVendorNavigation } from './vendorNavigation'

const router = useRouter()
const groups = useVendorNavigation()
const query = ref('')
const open = ref(false)
const active = ref(0)
const matches = computed(() => groups.value.flatMap(group => group.links)
  .filter(item => (item.name + ' ' + item.path).toLowerCase().includes(query.value.trim().toLowerCase())))

function move(step: number) {
  if (open.value && matches.value.length) {
    active.value = (active.value + step + matches.value.length) % matches.value.length
  }
  open.value = true
}

watch([open, active, matches], () => {
  if (open.value) document.getElementById('page-' + active.value)?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

function select(index: number) {
  const target = matches.value[index]
  if (!target || !open.value) return
  query.value = ''
  active.value = 0
  open.value = false
  router.push(target.path)
}
</script>

<template>
  <div class="relative hidden md:block max-w-md flex-1">
    <svg class="absolute left-3 top-3 text-slate-500" width="16" height="16" viewBox="0 0 20 20"
      fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="8" cy="8" r="6" /><path d="m13 13 5 5" />
    </svg>
    <input v-model="query" placeholder="Find a page" aria-label="Find a page" autocomplete="off"
      class="h-10 w-full rounded-md border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
      role="combobox" aria-controls="page-list" :aria-expanded="open" aria-autocomplete="list"
      :aria-activedescendant="open && matches[active] ? 'page-' + active : undefined"
      @focus="open = true" @click="open = true" @input="open = true; active = 0" @blur="open = false"
      @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="select(active)" @keydown.esc="open = false" />
    <ul v-show="open" id="page-list" role="listbox" aria-label="Vendor pages"
      class="absolute inset-x-0 top-full mt-1 p-1 border rounded-md shadow-lg bg-white dark:bg-slate-900 dark:border-slate-700 text-sm max-h-[65dvh] overflow-auto">
      <li v-for="(item, index) in matches" :id="'page-' + index" :key="item.path" role="option"
        :aria-selected="active === index" :class="{ 'bg-blue-700 text-white': active === index }"
        class="rounded cursor-pointer px-3 py-2" @mousedown.prevent @mouseenter="active = index" @click="select(index)">
        {{ item.name }}
      </li>
      <li v-if="!matches.length" class="p-3">No matching pages</li>
    </ul>
  </div>
</template>
