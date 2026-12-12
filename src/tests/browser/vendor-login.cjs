// With Playwright and Chromium available, run after npm run build:
// node --test tests/browser/vendor-login.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const build = path.resolve(process.env.VENDOR_TEST_BUILD || path.join(__dirname, '../../public/build'))
const bundle = JSON.parse(fs.readFileSync(path.join(build, 'manifest.json')))['resources/ts/app.ts']
const origin = 'https://vendor.test'
const shell = `<!doctype html><html lang="en"><head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Portal</title>
  ${bundle.css.map(file => '<link rel="stylesheet" href="/build/' + file + '">').join('')}
  <script type="module" src="/build/${bundle.file}"></script>
</head><body><div id="app"></div></body></html>`

test('vendor sign-in against isolated API responses', async t => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined})
  t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 390, height: 844}, serviceWorkers: 'block'})
  page.setDefaultTimeout(10000)
  const errors = [], attempts = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type()) && !msg.text().startsWith('Failed to load resource')) {
      errors.push(msg.text().slice(0, 150))
    }
  })
  let csrf = 0, respond
  // Never send a request to a real site or use a real vendor account.
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    if (request.isNavigationRequest()) return route.fulfill({contentType: 'text/html', body: shell})
    if (/^\/build\/assets\/[\w.-]+\.(js|css)$/.test(url.pathname)) {
      return route.fulfill({path: path.join(build, url.pathname.substring('/build/'.length))})
    }
    if (url.pathname === '/vendor/auth/me') return route.fulfill({status: 401, json: {}})
    if (url.pathname === '/sanctum/csrf-cookie') return route.fulfill({status: ++csrf === 1 ? 503 : 204})
    if (url.pathname === '/vendor/auth/login') {
      attempts.push(request.postDataJSON())
      return respond(route)
    }
    return route.fulfill({json: {data: []}})
  })
  const button = name => page.getByRole('button', {name, exact: true})
  const login = page.getByLabel('Email or username')
  const password = page.getByLabel('Password', {exact: true})
  const submit = button('Sign in')
  const alert = page.getByRole('alert')
  const screenshot = async name => {
    if (process.env.VENDOR_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.VENDOR_SCREENSHOTS, name + '.png')})
    }
  }
  await page.goto(origin + '/')
  await login.waitFor()
  assert.equal(await page.title(), 'Sign in | ISC Vendor Portal')
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  assert.equal(await page.getByRole('link', {name: 'Create an account'}).getAttribute('href'), '/register')
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568]]) {
    await page.setViewportSize({width, height})
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    assert.ok(await submit.isVisible())
    await screenshot('vendor-login-' + width)
  }
  await button('Switch to dark mode').click()
  await page.reload()
  await button('Switch to light mode').waitFor()
  await button('Forgot password?').click()
  await page.getByText(/ask your ISC administrator/i).waitFor()
  assert.equal(await button('Forgot password?').getAttribute('aria-expanded'), 'true')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
  await screenshot('vendor-login-help-320')
  await button('Forgot password?').click()
  await button('Switch to light mode').click()

  await login.fill('  TEST_VENDOR  ')
  await password.fill(' example ')
  await button('Show password').click()
  assert.equal(await password.getAttribute('type'), 'text')
  await button('Hide password').click()
  assert.equal(await password.getAttribute('type'), 'password')
  await page.getByRole('checkbox').uncheck()
  await submit.click()
  await alert.waitFor()
  assert.equal(attempts.length, 0)
  let release
  const pendingReply = new Promise(resolve => { release = resolve })
  respond = async route => {
    await pendingReply
    return route.fulfill({status: 419, json: {}})
  }
  const posting = page.waitForRequest(origin + '/vendor/auth/login')
  await submit.click()
  await posting
  await page.waitForFunction(() => document.querySelector('button[type=submit]').disabled)
  await button('Signing in…').waitFor()
  await page.locator('form').evaluate(el => el.requestSubmit())
  assert.deepEqual(attempts, [{login: 'TEST_VENDOR', password: ' example ', remember: false}])
  release()
  await alert.filter({hasText: /session expired/i}).waitFor()
  assert.equal(attempts.length, 1)

  await page.setViewportSize({width: 390, height: 844})
  await login.fill('vendor@example.test')
  await page.getByRole('checkbox').check()
  const pending = 'Your vendor account is awaiting admin approval.'
  respond = route => route.fulfill({status: 422, json: {message: 'Invalid data', errors: {login: [pending]}}})
  await submit.click()
  await alert.filter({hasText: pending}).waitFor()
  assert.equal(csrf, 3)
  assert.deepEqual(attempts.at(-1), {login: 'vendor@example.test', password: ' example ', remember: true})
  await screenshot('vendor-login-pending-390')
  respond = route => route.fulfill({status: 422, json: {errors: {login: ['Invalid credentials.']}}})
  await submit.click()
  await alert.filter({hasText: /check your email or username/i}).waitFor()
  respond = route => route.fulfill({status: 500, json: {message: 'private technical detail'}})
  await submit.click()
  await alert.filter({hasText: /try again in a moment/i}).waitFor()
  assert.doesNotMatch(await alert.innerText(), /private technical detail/)
  respond = route => route.fulfill({json: {success: true, user: {id: 1, vendor: {Approval_Status: 'approved'}}}})
  await submit.click()
  await page.waitForURL(origin + '/dashboard')
  assert.equal(await page.title(), 'Portal')
  assert.deepEqual(errors, [])
})
