import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './app.css'
import './vendor.css'
import './bootstrap'

const app = createApp(App)

const pageNames: Record<string, string> = {
  'vendor.login': 'Sign in',
  'vendor.register': 'Vendor registration',
  'vendor.notfound': 'Page not found',
  'vendor.error': 'Error',
}
router.afterEach((to, _from, failure) => {
  if (failure) return
  const name = pageNames[String(to.name)]
  if (name) document.title = name + ' | ISC Vendor Portal'
})

app.use(router)

app.mount('#app')
