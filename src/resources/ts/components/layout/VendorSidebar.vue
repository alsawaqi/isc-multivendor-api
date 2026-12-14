<script setup lang="ts">
import { useRoute } from 'vue-router'
import { useVendorNavigation } from './vendorNavigation'

defineProps<{ collapsed?: boolean }>()
defineEmits<{ navigate: [] }>()
const groups = useVendorNavigation()
const route = useRoute()
</script>

<template>
  <nav class="rail" aria-label="Vendor navigation" :class="{ compact: collapsed }">
    <div class="brand">
      <img src="../../assets/logo.jpg" alt="ISC" />
      <span v-if="!collapsed">Vendor portal</span>
      <slot />
    </div>
    <section v-for="group in groups" :key="group.title">
      <h2 v-if="!collapsed">{{ group.title }}</h2>
      <RouterLink v-for="item in group.links" :key="item.path" :to="item.path"
        :aria-label="item.name" :title="collapsed ? item.name : undefined"
        :class="{ current: item.path === '/viewproducts' && route.path.startsWith('/products/') }"
        @click="$emit('navigate')">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor"
          fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path :d="item.icon" />
        </svg>
        <span v-if="!collapsed">{{ item.name }}</span>
      </RouterLink>
    </section>
  </nav>
</template>

<style scoped>
.rail { height:100dvh; width:248px; overflow-y:auto; color:#dbe8fa; background:#0c223d; }
.brand { height:68px; display:flex; align-items:center; padding:0 19px; gap:12px; background:#081b31; color:white; font:700 22px 'Barlow Condensed',sans-serif; }
.brand img { width:68px; background:white; padding:4px; border-radius:5px; }
section { margin:0 14px; padding:21px 0 16px; }
section + section { border-top:1px solid #28415e; }
h2 { color:#96afce; font-size:11px; text-transform:uppercase; letter-spacing:.15em; font-weight:700; margin:0 12px 10px; }
a { display:flex; align-items:center; gap:13px; padding:12px; margin-top:3px; border-radius:6px; font-weight:500; font-size:14px; }
a svg { color:#98bde9; }
a:hover { background:#1e3d62; }
a.current, a.router-link-exact-active { background:#205acc; color:white; box-shadow:inset 3px 0 #71dcff; }
a:is(.current,.router-link-exact-active) svg { color:white; }
.compact { width:76px; }
.compact .brand { padding:8px; }
.compact a { justify-content:center; }
dialog .rail { width:min(292px,94vw); }
</style>
