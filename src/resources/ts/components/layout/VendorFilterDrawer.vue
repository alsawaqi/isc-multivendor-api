<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const sheet = ref<HTMLDialogElement>()
const mobile = ref(false)
const opened = ref(false)
let viewport: MediaQueryList | undefined

function close() {
  sheet.value?.close()
  opened.value = false
}

function syncViewport() {
  close()
  mobile.value = Boolean(viewport?.matches)
}

onMounted(() => {
  viewport = window.matchMedia('(max-width: 47.99rem)')
  syncViewport()
  viewport.addEventListener('change', syncViewport)
})
onBeforeUnmount(() => {
  viewport?.removeEventListener('change', syncViewport)
  close()
})

function open() {
  if (!sheet.value) return
  arabic.value = document.documentElement.matches(':dir(rtl)') || document.documentElement.lang.startsWith('ar')
  sheet.value.showModal()
  opened.value = true
  sheet.value.querySelector('.filter-body')?.scrollTo(0, 0)
}

function outside(event: MouseEvent) {
  const bounds = sheet.value?.getBoundingClientRect()
  if (bounds && (event.clientX < bounds.left || event.clientX > bounds.right)) close()
}

defineProps<{ count?: number, embeddedAction?: boolean }>()
defineEmits<{ apply: [] }>()
const panelId = 'vendor-filter-drawer'
const arabic = ref(document.documentElement.dir === 'rtl' || document.documentElement.lang.startsWith('ar'))
</script>

<template>
  <button type="button" class="filter-trigger" aria-haspopup="dialog" :aria-expanded="opened"
    :aria-controls="panelId" @click="open">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M2 6h4m4 0h12M2 12h12m4 0h4M2 18h7m4 0h9"/>
      <circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>
    </svg>
    {{ arabic ? 'الفلاتر' : 'Filters' }} <b v-if="count">{{ count }}</b>
    <span aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 7 7-7 7"/></svg></span>
  </button>
  <div v-if="!mobile" class="filter-inline"><slot :close="close" /></div>
  <dialog v-else :id="panelId" ref="sheet" class="filter-sheet" :aria-label="arabic ? 'الفلاتر' : 'Filters'" :dir="arabic ? 'rtl' : undefined"
    @click.self="outside" @close="opened = false">
    <div class="filter-bar">
      <strong>{{ arabic ? 'الفلاتر' : 'Filters' }} <span v-if="count">({{ count }})</span></strong>
      <button type="button" :aria-label="arabic ? 'إغلاق' : 'Close filters'" autofocus @click="close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="m5 5 14 14M5 19 19 5"/>
        </svg>
      </button>
    </div>
    <div class="filter-body"><slot :close="close" /></div>
    <div v-if="!embeddedAction" class="filter-actions">
      <button type="button" class="filter-done" @click="$emit('apply'); close()">
        {{ arabic ? 'عرض النتائج' : 'Show results' }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.filter-trigger {
  display:none;
  width:100%;
  align-items:center;
  gap:10px;
  min-height:46px;
  padding:8px 16px;
  background:#102e52;
  color:white;
  font-size:14px;
  font-weight:600;
  border-radius:6px;
}
.filter-trigger span { margin-inline-start:auto; }
.filter-trigger b { padding:1px 8px; color:#11325b; background:#e1edff; border-radius:4px; }
.filter-inline { display:contents; }
.filter-sheet {
  --start:-100%;
  position:fixed;
  inset-block:0;
  inset-inline-start:0;
  inset-inline-end:auto;
  margin:0;
  width:min(90vw,25rem);
  max-width:none;
  height:100vh;
  height:100dvh;
  max-height:none;
  border:0;
  padding:0;
  background:var(--surface, white);
  color:inherit;
  box-shadow:0 0 40px #061a3938;
  transform:translateX(var(--start));
  transition:transform .22s ease, display .22s allow-discrete, overlay .22s allow-discrete;
}
.filter-sheet:dir(rtl) { --start:100%; }
.filter-sheet[open] { display:flex; flex-direction:column; transform:translateX(0); }
@starting-style {
  .filter-sheet[open] { transform:translateX(var(--start)); }
}
.filter-sheet::backdrop { background:rgb(5 20 44 / .55); }
:global(html:has(.filter-sheet[open])), :global(body:has(.filter-sheet[open])) { overflow:hidden; }
.filter-bar, .filter-actions {
  flex:none;
  display:flex;
  align-items:center;
  gap:12px;
  padding:12px 16px;
}
.filter-bar {
  justify-content:space-between;
  background:#102e52;
  color:white;
  font-size:18px;
  font-weight:700;
  padding-block:max(8px,env(safe-area-inset-top)) 8px;
}
.filter-bar button {
  width:44px;
  height:44px;
  display:grid;
  place-items:center;
  background:#ffffff18;
  border-radius:6px;
}
.filter-body { flex:1; overflow-y:auto; overscroll-behavior:contain; min-height:0; }
.filter-actions {
  border-top:1px solid var(--border,#d9e3ef);
  padding-bottom:max(16px, env(safe-area-inset-bottom));
}
.filter-actions button { font-size:14px; font-weight:600; min-height:46px; padding-inline:12px; }
.filter-done { flex:1; color:white; background:#2257bc; border-radius:6px; }
@media (prefers-reduced-motion:reduce) {
  .filter-sheet { transition:none; }
}
.filter-trigger:dir(rtl) span { transform:scaleX(-1); }
@media (max-width:47.99rem) {
  .filter-inline { display:none; }
  .filter-trigger { display:flex; }
}
.filter-body { padding:16px; }
.filter-body :deep(.vendor-search-submit) { display:none; }
.filter-body :deep(input), .filter-body :deep(select) { min-height:44px; width:100%; }
.filter-body :deep(.period) { grid-template-columns:minmax(0,1fr); width:100%; }
.filter-body :deep(.period label) { width:100%; }
</style>
