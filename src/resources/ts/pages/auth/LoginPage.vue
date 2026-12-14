<script setup lang="ts">
import { onMounted, onUnmounted, reactive, shallowRef } from 'vue'
import { isAxiosError } from 'axios'
import { useRouter, useRoute } from 'vue-router'
import { useTheme } from '../../composables/useTheme'
import { useVendorAuth } from '../../composables/useVendorAuth'

const router = useRouter()
const route = useRoute()
const auth = useVendorAuth()
const { isDark, toggleTheme } = useTheme()

const form = reactive({ login: '', password: '', remember: true })
const showPassword = shallowRef(false)
const showRecovery = shallowRef(false)
const isSubmitting = shallowRef(false)
const errorMessage = shallowRef('')

let previousTitle = ''
onMounted(() => {
  previousTitle = document.title
  document.title = 'Sign in | ISC Vendor Portal'
})
onUnmounted(() => {
  document.title = previousTitle
})

function signInError(error: unknown): string {
  if (isAxiosError(error)) {
    const response = error.response
    if (!response) return 'Could not connect. Check your connection and try again.'
    if (response.status === 419) return 'Your session expired. Please sign in again.'
    if (response.status === 429) return 'Too many attempts. Wait a few minutes and try again.'
    if (response.status === 422) {
      // Laravel puts account approval and inactive-account guidance on the login field.
      const errors = response.data?.errors
      const message = errors?.login?.[0] || errors?.password?.[0]
      if (typeof message === 'string' && message !== 'Invalid credentials.') return message
    }
    if ([401, 422].includes(response.status)) {
      return 'Check your email or username and password, then try again.'
    }
  }
  return 'We could not sign you in. Please try again in a moment.'
}

async function handleSubmit() {
  if (isSubmitting.value) return
  if (!form.login.trim()) {
    errorMessage.value = 'Enter your email or username.'
    return
  }

  isSubmitting.value = true
  errorMessage.value = ''
  try {
    await auth.login(form.login.trim(), form.password, form.remember)
    const redirect = route.query.redirect
    const returnToVendorPage = typeof redirect === 'string'
      && redirect.startsWith('/') && !redirect.startsWith('//')
      && router.resolve(redirect).meta.requiresAuth
    await router.replace(returnToVendorPage ? redirect : '/dashboard')
  } catch (error) {
    errorMessage.value = signInError(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <main
    class="vendor-access flex min-h-screen min-h-dvh items-center justify-center bg-slate-50 bg-gradient-to-br from-sky-100 via-slate-50 to-emerald-50 p-3 sm:p-6 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950"
  >
    <div class="grid w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-soft md:max-w-4xl md:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
      <div class="vendor-photo hidden flex-col justify-between gap-12 bg-gradient-to-br from-sky-900 to-sky-700 p-8 text-white md:flex lg:p-10">
        <div class="flex items-center gap-3">
          <img src="../../assets/logo.jpg" alt="ISC" class="w-20 p-1 bg-white rounded" />
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.15em] text-sky-100">Vendor Portal</p>
            <p class="font-semibold">ISC Multi-Vendor</p>
          </div>
        </div>
        <div>
          <p class="text-3xl font-semibold tracking-tight">Welcome back</p>
          <p class="mt-3 max-w-xs text-base leading-relaxed text-sky-50">
            Manage your products, orders and earnings in one place.
          </p>
        </div>
        <p class="text-sm text-sky-100">© {{ new Date().getFullYear() }} ISC Multi-Vendor</p>
      </div>

      <div class="min-w-0 px-5 py-6 text-slate-900 sm:p-8 lg:p-10 dark:text-slate-50">
        <img src="../../assets/logo.jpg" alt="ISC" class="w-20 mb-4 p-1 bg-white rounded md:hidden" />
        <header class="mb-6 flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700 dark:text-sky-300">
              ISC Vendor Portal
            </p>
            <h1 class="mt-1 text-2xl font-semibold tracking-tight">Sign in</h1>
          </div>
          <button
            type="button"
            :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            class="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="toggleTheme"
          >
            <svg aria-hidden="true" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <g v-if="isDark">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
              </g>
              <path v-else d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z" />
            </svg>
          </button>
        </header>

        <form class="space-y-4" :aria-busy="isSubmitting" @submit.prevent="handleSubmit">
          <div>
            <label for="login" class="mb-1.5 block text-sm font-medium">Email or username</label>
            <input
              id="login"
              v-model="form.login"
              type="text"
              name="login"
              autocomplete="username"
              autocapitalize="none"
              spellcheck="false"
              required
              :readonly="isSubmitting"
              class="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600 dark:border-slate-600 dark:bg-slate-950 dark:focus:border-sky-400 dark:focus:ring-sky-400"
              @input="errorMessage = ''"
            />
          </div>

          <div>
            <label for="password" class="mb-1.5 block text-sm font-medium">Password</label>
            <div class="flex h-12 items-center rounded-xl border border-slate-300 bg-slate-50 px-3 focus-within:border-sky-600 focus-within:ring-1 focus-within:ring-sky-600 dark:border-slate-600 dark:bg-slate-950 dark:focus-within:border-sky-400 dark:focus-within:ring-sky-400">
              <input
                id="password"
                v-model="form.password"
                name="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                :readonly="isSubmitting"
                class="h-full min-w-0 flex-1 bg-transparent text-base focus:outline-none"
                @input="errorMessage = ''"
              />
              <button
                type="button"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                aria-controls="password"
                class="h-11 min-w-11 text-sm font-semibold text-sky-700 hover:underline dark:text-sky-300"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>

          <div>
            <div class="flex flex-wrap items-center justify-between gap-x-3 text-sm">
              <label class="inline-flex min-h-11 cursor-pointer items-center gap-2">
                <input
                  v-model="form.remember"
                  name="remember"
                  type="checkbox"
                  :disabled="isSubmitting"
                  class="h-4 w-4 accent-sky-700"
                />
                Remember me
              </label>
              <button
                type="button"
                class="min-h-11 font-medium text-sky-700 hover:underline dark:text-sky-300"
                :aria-expanded="showRecovery"
                aria-controls="password-help"
                @click="showRecovery = !showRecovery"
              >
                Forgot password?
              </button>
            </div>
            <p
              v-show="showRecovery"
              id="password-help"
              class="mt-1 rounded-xl bg-sky-50 p-3 text-sm leading-relaxed text-sky-900 dark:bg-sky-950 dark:text-sky-100"
            >
              Ask your ISC administrator to reset your password in <strong>Vendor Users</strong>.
              Give them your registered email or username. Never share your password.
            </p>
          </div>

          <p v-if="errorMessage" role="alert" class="break-words rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
            {{ errorMessage }}
          </p>
          <button
            type="submit"
            :disabled="isSubmitting"
            class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 text-base font-semibold text-white shadow-sm hover:bg-sky-800 disabled:cursor-wait"
          >
            <span v-if="isSubmitting" aria-hidden="true" class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin"></span>
            <span aria-live="polite">{{ isSubmitting ? 'Signing in…' : 'Sign in' }}</span>
          </button>
        </form>

        <p class="mt-4 text-center text-sm text-slate-600 dark:text-slate-300">
          New vendor?
          <RouterLink to="/register" class="inline-flex min-h-11 items-center font-semibold text-sky-700 hover:underline dark:text-sky-300">
            Create an account
          </RouterLink>
        </p>
      </div>
    </div>
  </main>
</template>

<style scoped>
button:focus-visible,
a:focus-visible,
input[type="checkbox"]:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}

button[type="submit"]:focus-visible {
  outline-color: #0284c7;
}
</style>
