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
    if (/^\/build\/assets\/[\w.-]+\.(js|css|woff2|jpg|webp)$/.test(url.pathname)) {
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
  await page.getByRole('heading', { name: 'Sales overview' }).waitFor()
  assert.equal(await page.title(), 'Sales overview | ISC Vendor Portal')
  assert.deepEqual(errors, [])
})

test('vendor workspace, date filters and approval gate', async t => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined})
  t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 1440, height: 950}, serviceWorkers: 'block'})
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  let approved = true, fail = false, empty = false, requests = 0
  const sales = [34, 80, 71, 126, 115, 185, 103, 91, 126, 212, 185, 205, 260, 223]
  const total = sales.reduce((a, b) => a + b, 0)
  const product = {product_name: 'Three-phase induction motor', product_code: 'MTR-450',
    product_id: 7, orders_count: 9, units_sold: 14, sales_total: 948}
  const summary = {gross_sales: total, total_orders: 28, commission_total: total / 10,
    net_earnings_total: total * .9, paid_payout_total: total * .9 - 365, pending_payout_total: 365,
    requested_payout_total: 210, unpaid_payout_total: 155, paid_orders_count: 21,
    requested_orders_count: 4, unpaid_orders_count: 3}
  const products = {approved: {total: 128, data: []}, pending: {total: 6, data: []}}
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    if (request.isNavigationRequest()) return route.fulfill({contentType: 'text/html', body: shell})
    if (/^\/build\/assets\/[\w.-]+\.(js|css|woff2|jpg|webp)$/.test(url.pathname)) {
      return route.fulfill({path: path.join(build, url.pathname.substring('/build/'.length))})
    }
    if (url.pathname === '/vendor/auth/me') return route.fulfill({json: {user: {
      User_Name: 'Samir Hasan', email: 'team@example.invalid',
      vendor: {Vendor_Name: 'Atlas Industrial', Approval_Status: approved ? 'approved' : 'pending'}
    }}})
    if (url.pathname === '/vendor/api/orders') return route.fulfill({json: {total: 1, data: [
      {id: 1, Vendor_Order_Code: 'VO-2086', Orders_Placed_Id: 2086, Status: 'Delivered',
        Payout_Status: 'paid', Sub_Total: 120, Commission_Amount: 12, Items_Count: 3}
    ]}})
    if (url.pathname === '/vendor/api/products/summary') return route.fulfill({json: products})
    if (url.pathname === '/vendor/api/earnings/summary') {
      requests++
      if (fail) return route.fulfill({status: 503, json: {}})
      return route.fulfill({json: {data: empty ? {
        summary: Object.fromEntries(Object.keys(summary).map(key => [key, 0]))
      } : {
        summary, top_sold_product: product, top_products: [product],
        sales_trend: sales.map((sales_total, i) => ({
          date: '2026-12-' + String(i + 1).padStart(2, '0'), label: 'Dec ' + (i + 1), orders_count: 2, sales_total
        })),
        recent_orders: [{id: 1, Vendor_Order_Code: 'VO-2086', Orders_Placed_Id: 2086, Status: 'Delivered',
          Payout_Status: 'paid', Sub_Total: 120, Commission_Amount: 12, Expected_Payout_Amount: 108,
          created_at: '2026-12-11T09:00:00Z'}]
      }}})
    }
    return route.fulfill({json: {data: []}})
  })
  const capture = async name => {
    await page.evaluate(() => document.fonts.ready)
    if (process.env.VENDOR_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.VENDOR_SCREENSHOTS, name + '.png')})
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width, name)
  }
  const button = name => page.getByRole('button', {name, exact: true})
  const refresh = button('Refresh')
  await page.goto(origin + '/dashboard')
  await refresh.waitFor()
  assert.equal(await page.title(), 'Sales overview | ISC Vendor Portal')
  await capture('desktop')
  await page.locator('summary').click()
  assert.equal(await page.locator('details tbody tr').count(), 14)
  await page.locator('summary').click()
  await page.getByLabel('From', {exact: true}).fill('2026-12-01')
  await refresh.click()
  await page.getByText('Earnings and orders · 2026-12-01 – Today').waitFor()
  fail = true
  await page.getByLabel('To', {exact: true}).fill('2026-12-14')
  await refresh.click()
  await page.getByRole('alert').waitFor()
  assert.ok(await page.getByText('Earnings and orders · 2026-12-01 – Today').isVisible())
  await page.getByLabel('To', {exact: true}).fill('2026-11-30')
  await refresh.click()
  assert.equal(requests, 3)
  fail = false
  await button('Toggle sidebar').click()
  await button('Switch to dark mode').click()
  await page.setViewportSize({width: 1920, height: 1080})
  await capture('wide')
  await button('Switch to light mode').click()
  const finder = page.getByRole('combobox', {name: 'Find a page'})
  await page.setViewportSize({width: 1280, height: 390})
  await finder.focus()
  await finder.press('ArrowUp')
  const activeOptionVisible = () => page.locator('#page-list').evaluate(list => {
    const option = list.querySelector('[aria-selected="true"]').getBoundingClientRect()
    const rect = list.getBoundingClientRect()
    return option.top >= rect.top && option.bottom <= rect.bottom
  })
  assert.ok(await activeOptionVisible())
  await finder.press('Escape')
  await finder.press('ArrowDown')
  assert.ok(await activeOptionVisible())
  await finder.fill('product')
  assert.ok(await activeOptionVisible())
  await finder.press('Escape')
  assert.equal(await finder.getAttribute('aria-expanded'), 'false')
  await finder.press('ArrowDown')
  await finder.press('Enter')
  await page.waitForURL('**/viewproducts')
  await page.setViewportSize({width: 390, height: 844})
  assert.equal(await page.title(), 'Product catalogue | ISC Vendor Portal')
  assert.equal(await page.locator('aside .rail.compact').count(), 1)
  await capture('catalogue')
  await button('Open sidebar').click()
  await page.keyboard.press('Escape')
  assert.ok(await button('Open sidebar').evaluate(el => el === document.activeElement))
  await button('Open sidebar').click()
  await page.getByRole('link', {name: 'Dashboard'}).click()
  await page.locator('.metrics').waitFor()
  await capture('mobile')
  const drawer = page.locator('#vendor-filter-drawer')
  const trigger = page.locator('[aria-controls="vendor-filter-drawer"]')
  async function openFilters(rtl = false) {
    await trigger.click()
    await drawer.waitFor()
    await drawer.evaluate(async el => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await Promise.all(el.getAnimations().map(animation => animation.finished))
    })
    const box = await drawer.boundingBox()
    assert.ok(box.width < page.viewportSize().width)
    assert.ok(Math.abs(rtl ? box.x + box.width - page.viewportSize().width : box.x) < 1)
  }
  await openFilters()
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
  assert.ok(await trigger.evaluate(el => document.activeElement === el))
  await page.evaluate(() => { document.documentElement.dir = 'rtl' })
  await openFilters(true)
  await page.mouse.click(4, 160)
  await drawer.waitFor({ state: 'hidden' })
  await page.evaluate(() => { document.documentElement.dir = 'ltr' })
  await openFilters()
  await page.setViewportSize({width: 1024, height: 768})
  await drawer.waitFor({ state: 'detached' })
  await refresh.waitFor()
  assert.equal(await drawer.count(), 0)
  await page.setViewportSize({width: 390, height: 844})
  await trigger.waitFor()
  await button('Notifications').click()
  await page.getByText('You have no notifications yet.').waitFor()
  await capture('notifications')
  empty = true
  await page.setViewportSize({width: 820, height: 1024})
  await page.reload()
  await page.getByText('No orders for this period.').waitFor()
  await capture('tablet')
  await page.setViewportSize({width: 320, height: 700})
  for (const route of ['orders', 'payouts', 'engagement', 'stock', 'products', 'viewproducts']) {
    await page.goto(origin + '/' + route)
    await page.locator('.vendor-heading h1').waitFor()
    if (route !== 'products') {
      await openFilters()
      if (route === 'orders') await drawer.locator('input').first().fill('VO-2086')
      await button('Show results').click()
      await drawer.waitFor({state: 'hidden'})
    }
    if (route === 'orders') {
      assert.equal((await trigger.locator('b').innerText()), '1')
      await openFilters()
      assert.equal(await drawer.locator('input').first().inputValue(), 'VO-2086')
      await capture('order-filters')
      await button('Close filters').click()
      await drawer.waitFor({state: 'hidden'})
      const row = page.getByText('VO-2086')
      await row.waitFor()
      assert.equal(await row.evaluate(el => getComputedStyle(el, '::before').content), '"Vendor Order"')
    }
    await capture(route)
  }
  approved = false
  await page.goto(origin + '/dashboard')
  await page.waitForURL('**/profile')
  await capture('profile')
  await button('Open sidebar').click()
  assert.deepEqual(await page.getByRole('navigation').getByRole('link').allTextContents(), ['Business profile'])
  assert.deepEqual(errors, [])
})
