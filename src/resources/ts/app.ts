import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './app.css'
import './vendor.css'
import './bootstrap'

const app = createApp(App)

app.use(router)

app.mount('#app')
