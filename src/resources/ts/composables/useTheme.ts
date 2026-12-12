import { shallowRef, watchEffect } from 'vue'

function initialTheme(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const saved = window.localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved === 'dark'
  } catch {
    // Storage may be blocked. The switch still works for this page.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

const isDark = shallowRef(initialTheme())
watchEffect(() => {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark.value)
  }
})

export function useTheme() {
  function toggleTheme() {
    isDark.value = !isDark.value
    try {
      window.localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
    } catch {
      // Keep the current theme in memory when storage is unavailable.
    }
  }

  return { isDark, toggleTheme }
}
