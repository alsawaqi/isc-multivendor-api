<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { sidebarCollapsed as collapsed } from './vendorNavigation'
import VendorSidebar from './VendorSidebar.vue'
import VendorTopbar from './VendorTopbar.vue'

defineProps<{ vendorName?: string, vendorEmail?: string }>()
const drawer = ref<HTMLDialogElement>()
const desktop = window.matchMedia('(min-width: 1024px)')
function closeDrawer() {
  drawer.value?.close()
}
onMounted(() => desktop.addEventListener('change', closeDrawer))
onBeforeUnmount(() => desktop.removeEventListener('change', closeDrawer))
</script>

<template>
  <div class="vendor-space flex min-h-screen">
    <aside class="hidden lg:block sticky top-0 self-start">
      <VendorSidebar :collapsed="collapsed" />
    </aside>
    <dialog ref="drawer" class="vendor-drawer" aria-label="Vendor menu" @click.self="closeDrawer">
      <VendorSidebar @navigate="closeDrawer">
        <button class="ml-auto w-10 h-10 text-2xl" aria-label="Close sidebar" autofocus @click="closeDrawer">×</button>
      </VendorSidebar>
    </dialog>
    <div class="flex-1 min-w-0">
      <VendorTopbar :collapsed="collapsed" :vendor-name="vendorName" :vendor-email="vendorEmail"
        @toggleSidebar="collapsed = !collapsed" @toggleMobileSidebar="drawer?.showModal()" />
      <main class="vendor-content"><slot /></main>
    </div>
  </div>
</template>
