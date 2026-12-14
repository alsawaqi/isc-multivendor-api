<script setup lang="ts">
import VendorFilterDrawer from "@/components/layout/VendorFilterDrawer.vue"
import { computed, onMounted, ref } from "vue"
import VendorLayout from "@/components/layout/VendorLayout.vue"
import VendorPageHeader from "@/components/layout/VendorPageHeader.vue"
import api from "@/services/api"

type EarningsSummary = {
  total_orders: number
  gross_sales: number
  commission_total: number
  net_earnings_total: number
  paid_payout_total: number
  pending_payout_total: number
  unpaid_payout_total: number
  requested_payout_total: number
  commission_set_orders: number
  paid_orders_count: number
  requested_orders_count: number
  unpaid_orders_count: number
}


type TopSoldProduct = {
  product_id: number
  product_name?: string | null
  product_code?: string | null
  units_sold: number
  orders_count: number
  sales_total: number
}

type SalesTrendPoint = {
  date: string
  label: string
  sales_total: number
  orders_count: number
}

type RecentOrder = {
  id: number
  Orders_Placed_Id: number
  Vendor_Order_Code?: string | null
  Status?: string | null
  Payout_Status?: string | null
  Sub_Total?: number
  Commission_Amount?: number
  Expected_Payout_Amount?: number
  Payout_Amount?: number | null
  Payout_At?: string | null
  created_at?: string | null
}

type ProductSummary = {
  pending?: { total?: number }
  approved?: { total?: number }
}

const loading = ref(true)
const displayedRange = ref("")
const error = ref<string | null>(null)

const dateFrom = ref("")
const dateTo = ref("")


const topSoldProduct = ref<TopSoldProduct | null>(null)
const topProducts = ref<TopSoldProduct[]>([])
const salesTrend = ref<SalesTrendPoint[]>([])

const summary = ref<EarningsSummary>({
  total_orders: 0,
  gross_sales: 0,
  commission_total: 0,
  net_earnings_total: 0,
  paid_payout_total: 0,
  pending_payout_total: 0,
  unpaid_payout_total: 0,
  requested_payout_total: 0,
  commission_set_orders: 0,
  paid_orders_count: 0,
  requested_orders_count: 0,
  unpaid_orders_count: 0,
})

const recentOrders = ref<RecentOrder[]>([])
const productSummary = ref<ProductSummary>({})

const approvedProducts = computed(() => Number(productSummary.value?.approved?.total ?? 0))
const pendingProducts = computed(() => Number(productSummary.value?.pending?.total ?? 0))
const trendTotal = computed(() => salesTrend.value.reduce((sum, row) => sum + Number(row.sales_total || 0), 0))
const trendMax = computed(() => Math.max(...salesTrend.value.map((row) => Number(row.sales_total || 0)), 1))
const topProductsMax = computed(() => Math.max(...topProducts.value.map((row) => Number(row.units_sold || 0)), 1))

const trendPolyline = computed(() => {
  const width = 640
  const height = 210
  const padX = 18
  const padY = 20
  const rows = salesTrend.value

  if (!rows.length) return ""

  return rows.map((row, index) => {
    const x = rows.length === 1
      ? width / 2
      : padX + (index / (rows.length - 1)) * (width - padX * 2)
    const y = height - padY - (Number(row.sales_total || 0) / trendMax.value) * (height - padY * 2)
    return `${x.toFixed(2)},${y.toFixed(2)}`
  }).join(" ")
})

const trendArea = computed(() => {
  if (!trendPolyline.value) return ""
  return `18,190 ${trendPolyline.value} 622,190`
})

const money = (v: any) => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n.toFixed(3) : "0.000"
}

const fmtDate = (v?: string | null) => {
  if (!v) return "-"
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString()
}

async function fetchDashboard() {
  if (dateFrom.value && dateTo.value && dateFrom.value > dateTo.value) {
    error.value = "Choose an end date on or after the start date."
    return
  }
  loading.value = true
  error.value = null
  try {
    const params: { date_from?: string, date_to?: string } = {}
    if (dateFrom.value) params.date_from = dateFrom.value
    if (dateTo.value) params.date_to = dateTo.value

    const [earningsRes, productsRes] = await Promise.all([
      api.get("/vendor/api/earnings/summary", { params }),
      api.get("/vendor/api/products/summary"),
    ])

    if (!earningsRes.data?.data?.summary || !productsRes.data?.approved || !productsRes.data?.pending) {
      throw new Error("Incomplete dashboard")
    }
    displayedRange.value = params.date_from || params.date_to
      ? [params.date_from || 'Start', params.date_to || 'Today'].join(' – ')
      : 'All time'
    summary.value = earningsRes.data.data.summary
    recentOrders.value = earningsRes.data?.data?.recent_orders || []
    productSummary.value = productsRes.data || {}
    topSoldProduct.value = earningsRes.data?.data?.top_sold_product || null
    topProducts.value = earningsRes.data?.data?.top_products || []
    salesTrend.value = earningsRes.data?.data?.sales_trend || []
  } catch (e: any) {
    error.value = e?.response?.data?.message || "Failed to load dashboard data."
  } finally {
    loading.value = false
  }
}

const metrics = computed(() => [
  { label: 'Gross sales', amount: summary.value.gross_sales, icon: 'M3 18l7-8 4 4 7-9m-7 0h7v7' },
  { label: 'Commission', amount: summary.value.commission_total, icon: 'M5 19 19 5 M9 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M19 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0' },
  { label: 'Net earnings', amount: summary.value.net_earnings_total, icon: 'M3 5h16v4M3 5v15h18V9H3m18 4h-6v3h6' },
  { label: 'Pending payouts', amount: summary.value.pending_payout_total, icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2' },
])
const payouts = computed(() => [
  { label: 'Paid', count: summary.value.paid_orders_count, amount: summary.value.paid_payout_total },
  { label: 'Requested', count: summary.value.requested_orders_count, amount: summary.value.requested_payout_total },
  { label: 'Unpaid', count: summary.value.unpaid_orders_count, amount: summary.value.unpaid_payout_total },
])
const ticks = computed(() => [1, .75, .5, .25, 0].map(scale =>
  (trendMax.value * scale).toLocaleString('en', { maximumFractionDigits: 4 })))

onMounted(fetchDashboard)
</script>

<template>
  <VendorLayout>
    <VendorPageHeader title="Sales overview" :description="displayedRange && 'Earnings and orders · ' + displayedRange">
      <template #actions>
        <VendorFilterDrawer embedded-action :count="[dateFrom, dateTo].filter(Boolean).length" v-slot="{ close }">
          <form class="period" @submit.prevent="fetchDashboard(); close()">
            <label>From<input v-model="dateFrom" type="date" :disabled="loading" /></label>
            <label>To<input v-model="dateTo" type="date" :disabled="loading" /></label>
            <button class="bg-primary-600 text-white px-4 disabled:opacity-60" :disabled="loading">
              {{ loading ? 'Loading…' : 'Refresh' }}
            </button>
          </form>
        </VendorFilterDrawer>
      </template>
    </VendorPageHeader>
    <p v-if="error" role="alert" class="bg-rose-50 text-rose-800 p-4 rounded-md">
      {{ error }} <span v-if="displayedRange">Showing the previous results.</span>
    </p>
    <div v-if="displayedRange" class="overview" :aria-busy="loading">
      <div class="metrics">
        <article v-for="metric in metrics" :key="metric.label" class="panel metric">
          <header>
            {{ metric.label }}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path :d="metric.icon" />
            </svg>
          </header>
          <strong>{{ money(metric.amount) }} <small>OMR</small></strong>
        </article>
      </div>

      <div class="split">
        <section class="panel">
          <header>
            <h2>Daily sales</h2>
            <b v-if="salesTrend.length">{{ money(trendTotal) }} OMR</b>
          </header>
          <template v-if="salesTrend.length">
            <p class="muted mt-1">{{ salesTrend[0].date }} – {{ salesTrend[salesTrend.length - 1].date }}</p>
            <div class="chart" aria-hidden="true">
              <div class="ticks"><span v-for="(tick, i) in ticks" :key="i">{{ tick }}</span></div>
              <svg viewBox="0 0 640 210" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sales" x2="0" y2="1">
                    <stop stop-color="#3381ff" stop-opacity=".34" />
                    <stop offset="1" stop-color="#3381ff" stop-opacity=".02" />
                  </linearGradient>
                </defs>
                <path d="M18 20H622M18 62.5H622M18 105H622M18 147.5H622M18 190H622"
                  stroke="var(--border)" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />
                <template v-if="salesTrend.length > 1">
                  <polygon :points="trendArea" fill="url(#sales)" />
                  <polyline :points="trendPolyline" stroke="#347cf4" stroke-width="3" fill="none"
                    vector-effect="non-scaling-stroke" stroke-linejoin="round" />
                </template>
                <circle v-else cx="320" :cy="190 - salesTrend[0].sales_total / trendMax * 170" r="5" fill="#347cf4" />
              </svg>
              <div class="axis">
                <span>{{ salesTrend[0].label }}</span>
                <span v-if="salesTrend.length > 2">{{ salesTrend[Math.floor(salesTrend.length / 2)].label }}</span>
                <span v-if="salesTrend.length > 1">{{ salesTrend[salesTrend.length - 1].label }}</span>
              </div>
            </div>
            <details>
              <summary>Daily breakdown</summary>
              <div class="max-h-60 overflow-auto">
                <table class="text-left">
                  <thead><tr><th>Date</th><th>Orders</th><th>Sales (OMR)</th></tr></thead>
                  <tbody><tr v-for="point in salesTrend" :key="point.date">
                    <td>{{ point.date }}</td><td>{{ point.orders_count }}</td><td>{{ money(point.sales_total) }}</td>
                  </tr></tbody>
                </table>
              </div>
            </details>
          </template>
          <p v-else class="empty">No daily sales data for this period.</p>
        </section>

        <div class="stack">
          <section class="panel">
            <header><h2>Payouts</h2><RouterLink to="/payouts">View payouts →</RouterLink></header>
            <div class="payment muted"><span>Status</span><span>Orders</span><span>OMR</span></div>
            <div v-for="row in payouts" :key="row.label" class="payment">
              <span>{{ row.label }}</span><span>{{ row.count }}</span><b>{{ money(row.amount) }}</b>
            </div>
          </section>
          <section class="panel">
            <header><h2>Current catalogue</h2><RouterLink to="/products">+ Add product</RouterLink></header>
            <RouterLink to="/viewproducts" class="catalogue">
              <span><b>{{ approvedProducts }}</b> Approved</span>
              <span><b>{{ pendingProducts }}</b> Pending</span>
              <span aria-label="View catalogue">→</span>
            </RouterLink>
          </section>
        </div>
      </div>

      <div class="split">
        <section class="panel">
          <header>
            <h2>Recent orders <small>({{ summary.total_orders }} total)</small></h2>
            <RouterLink to="/orders">All orders →</RouterLink>
          </header>
          <div v-if="recentOrders.length" class="overflow-x-auto mt-4" tabindex="0" role="region" aria-label="Recent orders in OMR">
            <table class="vendor-records whitespace-nowrap">
          <thead class="bg-slate-50 dark:bg-slate-900/50 text-slate-500">
            <tr>
              <th class="px-4 py-3 text-left">Vendor Order</th>
              <th class="px-4 py-3 text-left">Order</th>
              <th class="px-4 py-3 text-left">Status</th>
              <th class="px-4 py-3 text-right">Subtotal</th>
              <th class="px-4 py-3 text-right">Commission</th>
              <th class="px-4 py-3 text-right">Net</th>
              <th class="px-4 py-3 text-left">Created</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in recentOrders"
              :key="r.id"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td data-label="Vendor Order" class="px-4 py-3 font-medium">{{ r.Vendor_Order_Code || ("#" + r.id) }}</td>
              <td data-label="Order" class="px-4 py-3">#{{ r.Orders_Placed_Id }}</td>
              <td data-label="Status" class="px-4 py-3">
                <div class="flex flex-col gap-1">
                  <span class="text-xs rounded-full px-2 py-0.5 w-fit bg-slate-100 dark:bg-slate-800">
                    {{ r.Status || "pending" }}
                  </span>
                  <span class="text-xs rounded-full px-2 py-0.5 w-fit"
                    :class="r.Payout_Status === 'paid'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'"
                  >
                    payout: {{ r.Payout_Status || 'unpaid' }}
                  </span>
                </div>
              </td>
              <td data-label="Subtotal" class="px-4 py-3 text-right">{{ money(r.Sub_Total) }}</td>
              <td data-label="Commission" class="px-4 py-3 text-right">{{ money(r.Commission_Amount) }}</td>
              <td data-label="Net" class="px-4 py-3 text-right font-medium">{{ money(r.Expected_Payout_Amount) }}</td>
              <td data-label="Created" class="px-4 py-3 text-xs text-slate-500">{{ fmtDate(r.created_at) }}</td>
            </tr>

          </tbody>
        </table>
          </div>
          <p v-else class="empty">No orders for this period.</p>
        </section>
        <section class="panel">
          <header><h2>Best sellers</h2><span class="muted" v-if="topSoldProduct">#1 · {{ topSoldProduct.units_sold }} sold</span></header>
          <div v-for="product in topProducts" :key="product.product_id" class="seller">
            <b>{{ product.product_name || product.product_code || '#' + product.product_id }}</b>
            <div class="muted">{{ product.product_code }} · {{ product.orders_count }} orders · {{ product.units_sold }} units · {{ money(product.sales_total) }} OMR</div>
            <div class="bar"><div :style="{ width: (100 * product.units_sold / topProductsMax) + '%' }"></div></div>
          </div>
          <p v-if="!topProducts.length" class="empty">No products sold for this period.</p>
        </section>
      </div>
    </div>
  </VendorLayout>
</template>

<style scoped>
.period { display:flex; align-items:end; gap:10px; flex-wrap:wrap; }
.period label { font-weight:600; font-size:12px; color:var(--muted); min-width:0; }
.period input { display:block; background:var(--surface); border:1px solid var(--border); padding:0 10px; margin-top:4px; color:inherit; }
.overview { --gap:clamp(14px,1.3vw,24px); }
.overview, .split, .metrics, .stack { display:grid; gap:var(--gap); min-width:0; grid-template-columns:minmax(0,1fr); }
.metrics { grid-template-columns:repeat(4,minmax(0,1fr)); }
.split { grid-template-columns:minmax(0,2fr) minmax(310px,1fr); }
.panel { padding:clamp(16px,1.45vw,28px); min-width:0; border:1px solid var(--border); background:var(--surface); border-radius:10px; box-shadow:0 2px 5px #102f5308; }
header, .catalogue { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
h2 { font-size:18px; font-weight:700; letter-spacing:-.025em; }
.muted, .empty, small { font-size:13px; color:var(--muted); }
.empty { text-align:center; padding:36px 0; }
a, summary { font-weight:600; color:var(--accent); font-size:13px; cursor:pointer; }
a:hover, summary:hover { text-decoration:underline; }
.metric header { color:var(--muted); font-weight:600; }
.metric svg { color:var(--accent); }
.metric:first-child {
  color:white;
  background:repeating-radial-gradient(circle at 105% 130%,transparent 0 13px,#77ceff29 13px 14px,transparent 14px 21px) right bottom / 36% 100% no-repeat,#113b76;
  border-color:#113b76;
}
.metric:first-child :is(header,svg,small) { color:#d5eaff; }
.metric:nth-child(3) svg { color:#0fa483; }
.metric:last-child svg { color:#d78b0c; }
.metric strong { display:block; margin-top:12px; font:700 clamp(27px,2.2vw,42px)/1.12 'Barlow Condensed',sans-serif; overflow-wrap:anywhere; }
.metric small { font:600 12px system-ui; }
.payment { display:grid; grid-template-columns:1fr .7fr 1fr; text-align:right; gap:8px; padding:9px 0; }
.payment > :first-child { text-align:left; }
.payment + .payment { border-top:1px solid var(--border); }
.payment:last-child { padding-bottom:0; }
.catalogue { margin-top:14px; padding:12px; background:var(--tint); border-radius:6px; }
.catalogue b { font-size:17px; }
.chart { display:grid; grid-template-columns:auto minmax(0,1fr); margin:14px 0; font-size:12px; color:var(--muted); }
.chart svg { width:100%; height:218px; }
.ticks { display:flex; flex-direction:column; align-items:end; justify-content:space-between; padding-block:12px; }
.axis { grid-column:2; display:flex; justify-content:space-between; padding-inline:2%; }
.seller { margin-top:18px; overflow-wrap:anywhere; }
.bar { margin-top:8px; height:5px; background:var(--tint); }
.bar div { height:100%; background:#3578e2; }
@media(max-width:960px), (min-width:1024px) and (max-width:1199px) {
  .split { grid-template-columns:minmax(0,1fr); }
  .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@media(max-width:560px) {
  .overview { --gap:10px; }
  :deep(.vendor-heading > div:last-child) { width:100%; }
  .period { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); width:100%; gap:8px; }
  .period input { width:100%; padding-inline:4px; }
  .period button { grid-column:1/-1; }
  .metric { padding:13px 10px; }
  .metric header { font-size:12px; }
  .metric svg { display:none; }
  .metric strong { margin-top:6px; font-size:24px; }
  .metric small { font-size:10px; }
}
</style>
