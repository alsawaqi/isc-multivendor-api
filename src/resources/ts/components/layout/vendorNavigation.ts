import { computed, ref } from 'vue'
import { useVendorAuth } from '../../composables/useVendorAuth'

// Layouts remount on navigation. Keep the rail width until the portal is reloaded.
export const sidebarCollapsed = ref(false)

const business = [
  { path: '/dashboard', name: 'Dashboard', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z' },
  { path: '/orders', name: 'Orders', icon: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6 M9 12h4' },
  { path: '/payouts', name: 'Payouts', icon: 'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7 M21 13h-5v3h5' },
  { path: '/engagement', name: 'Reviews & Q&A', icon: 'M4 4h16v13h-9l-6 4v-4H3V4z M7 9h10 M7 13h5' },
]
const products = [
  { path: '/viewproducts', name: 'Product catalogue', icon: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 5l9 5' },
  { path: '/products', name: 'Add product', icon: 'M12 4v16 M4 12h16' },
  { path: '/stock', name: 'Stock', icon: 'M3 21V8l9-5 9 5v13 M7 21V11h10v10 M7 15h10 M7 19h10' },
]
const account = { title: 'Account', links: [
  { path: '/profile', name: 'Business profile', icon: 'M3 21h18 M5 21V3h10v18 M15 9h5v12 M9 7h2 M9 11h2 M9 15h2' },
] }

export function useVendorNavigation() {
  const auth = useVendorAuth()
  return computed(() => String(auth.user.value?.vendor?.Approval_Status).toLowerCase() === 'approved'
    ? [{ title: 'Overview', links: business }, { title: 'Inventory', links: products }, account]
    : [account])
}
