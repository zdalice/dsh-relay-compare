/**
 * New API 公开价目、billing_expr 与手填价/分轮账目回归。
 * 纯函数部分用脱敏 fixture；集成部分仍用隔离的 DSH_HOME 和假 ctx，不联网。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { evaluateBillingExpr, normalizeNewApiPricing } from '../lib/pricing.js'

const pluginDir = path.resolve(import.meta.dirname, '..')
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(pluginDir, 'test', 'fixtures', name), 'utf8'))
const pricingJson = fixture('new-api-pricing.json')
const statusJson = fixture('new-api-status.json')

const failures = []
const check = (label, actual, expected, tol = 1e-9) => {
  const ok = typeof expected === 'number'
    ? Math.abs(Number(actual) - expected) <= tol
    : actual === expected
  if (!ok) failures.push(`${label}: 实际 ${actual} ≠ 期望 ${expected}`)
  console.log(`  ${ok ? '✅' : '❌'} ${label.padEnd(46)} ${actual}  (期望 ${expected})`)
}
const checkOk = (label, condition, detail = '') => {
  if (!condition) failures.push(`${label}${detail ? `: ${detail}` : ''}`)
  console.log(`  ${condition ? '✅' : '❌'} ${label}`)
}

const PEAK_AT = Date.parse('2026-11-26T10:00:00+08:00')
const OFF_AT = Date.parse('2026-11-26T22:00:00+08:00')
const SAT_AT = Date.parse('2026-11-28T10:00:00+08:00')
const EARLY_AT = Date.parse('2026-11-26T08:00:00+08:00')

console.log('New API 公开价目解析:')
const newApi = normalizeNewApiPricing(pricingJson, statusJson)
const flash = newApi.models['deepseek-flash']
check('解析模型数', Object.keys(newApi.models).length, pricingJson.data.length)
check('quota_per_unit', newApi.quotaPerUnit, 500000)
check('展示币种', newApi.currency.display, 'CNY')
check('deepseek-flash 输入 USD/1M', flash.staticUsd.input, 1)
check('deepseek-flash 输出 USD/1M', flash.staticUsd.output, 4)
check('deepseek-flash 缓存读 USD/1M', flash.staticUsd.cached, 0.02)
check('deepseek-flash 缓存写 USD/1M', flash.staticUsd.cachedWrite, 1.25)
check('分组倍率 deepseek-sale', newApi.groupRatios['deepseek-sale'], 0.114)

console.log('billing_expr 按 token/时刻求值:')
const usage = { input: 1_000_000, cacheRead: 10_000_000, cacheWrite: 0, output: 100_000 }
const peakEval = evaluateBillingExpr(flash.billingExpr, usage, PEAK_AT)
const offEval = evaluateBillingExpr(flash.billingExpr, usage, OFF_AT)
const satEval = evaluateBillingExpr(flash.billingExpr, usage, SAT_AT)
checkOk('峰段表达式可求值', peakEval.ok)
check('峰段长上下文 USD', peakEval.costUsd, 6.4, 1e-6)
check('空闲段长上下文 USD', offEval.costUsd, 3.2, 1e-6)
check('周末无工作日峰时加成 USD', satEval.costUsd, 3.2, 1e-6)
checkOk('峰段时间档位', peakEval.tier === 'self_long_context')
checkOk('billing_expr 使用 cr 后输入余量不重复计费',
  Math.abs(evaluateBillingExpr('tier("base", p * 1 + c * 4 + cr * 0.02)', { input: 1_000_000, cacheRead: 10_000_000, output: 0 }, OFF_AT).costUsd - 1.2) < 1e-9)
checkOk('不支持的 header() 表达式回退',
  evaluateBillingExpr('header("x") === "1" ? tier("a", p * 2) : tier("b", p * 1)', usage, OFF_AT).ok === false)
const lenThreshold = evaluateBillingExpr(flash.billingExpr, { input: 212_000, cacheRead: 0, output: 0 }, OFF_AT)
const lenUnder = evaluateBillingExpr(flash.billingExpr, { input: 211_999, cacheRead: 0, output: 0 }, OFF_AT)
check('len=212000 走长上下文档', lenThreshold.costUsd, 0.424, 1e-9)
check('len=211999 走基础档', lenUnder.costUsd, 0.211999, 1e-9)
check('凌晨 0-9 点 0.8 系数', evaluateBillingExpr('tier("base", p * 1) * (hour("Asia/Shanghai") >= 0 && hour("Asia/Shanghai") < 9 ? 0.8 : 1)', { input: 1_000_000, output: 0 }, EARLY_AT).costUsd, 0.8, 1e-9)

console.log('集成: /api/prices 失败时回退 /api/pricing，并按轮记账:')
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'drc-newapi-'))
process.env.DSH_HOME = home
const stateDir = path.join(home, 'storages', 'relay-compare')
fs.mkdirSync(stateDir, { recursive: true })
fs.writeFileSync(path.join(stateDir, 'state.json'), JSON.stringify({
  settings: {
    baseUrl: 'https://relay.example.test', relayProviders: ['cxts'], priceSource: 'platform',
    refreshMinutes: 30, holidays: [], modelMap: {}, manualPrices: {}, newApiGroup: '', newApiExchangeRate: null,
  },
  prices: { fetchedAt: 0, error: null, mode: 'legacy', list: {}, platform: {}, official: {}, newApi: null },
  days: {},
  sessions: {},
  migrations: ['per-call-diff-v1', 'call-time-tier-v1', 'at-tier-split-v1', 'turn-entries-v1'],
}))

const testPricing = {
  ...pricingJson,
  data: [
    ...pricingJson.data,
    {
      model_name: 'fallback-model', quota_type: 0, model_ratio: 1, model_price: 0,
      completion_ratio: 2, cache_ratio: 0.5, create_cache_ratio: 2,
      enable_groups: ['deepseek-sale'], billing_mode: 'tiered_expr',
      billing_expr: 'header("x") === "1" ? tier("a", p * 2 + c * 4) : tier("b", p * 1 + c * 2)',
    },
  ],
}
const handlers = { stream: null, sessionEvent: null, routes: new Map() }
const ctx = {
  on: (event, handler) => {
    if (event === 'llm/stream') handlers.stream = handler
    if (event === 'session/event') handlers.sessionEvent = handler
  },
  effect: (fn) => fn(),
  webServer: { register: ({ path: routePath, handler }) => { handlers.routes.set(routePath, handler) } },
}
const jsonResponse = (body) => ({ ok: true, status: 200, json: async () => body })
globalThis.fetch = async (url) => {
  const s = String(url)
  if (s.endsWith('/api/prices') || s.endsWith('/api/platform_price/public')) return { ok: false, status: 404, json: async () => ({}) }
  if (s.endsWith('/api/pricing')) return jsonResponse(testPricing)
  if (s.endsWith('/api/status')) return jsonResponse(statusJson)
  throw new Error(`unexpected fetch ${s}`)
}

const mod = await import(pathToFileURL(path.join(pluginDir, 'index.js')).href)
mod.apply(ctx)

const request = (route, body) => new Promise((resolve) => {
  const url = `http://localhost${route}`
  const req = {
    url,
    async *[Symbol.asyncIterator]() {
      if (body !== undefined) yield Buffer.from(JSON.stringify(body))
    },
  }
  handlers.routes.get(route.split('?')[0])(req, {
    writeHead: () => {},
    end: (payload) => resolve(JSON.parse(String(payload))),
  })
})

const refreshed = await request('/dsh-relay-compare/refresh?sessionId=s1')
check('刷新回退 New API 模式', refreshed.mode, 'new-api')
check('刷新模型数', refreshed.models, testPricing.data.length)
await request('/dsh-relay-compare/settings', { newApiGroup: 'deepseek-sale' })

async function call({ atMs, input, cacheRead = 0, cacheWrite = 0, output = 0, model = 'deepseek-flash', provider = 'cxts', sessionId = 's1' }) {
  const realNow = Date.now
  Date.now = () => atMs
  try {
    const next = () => (async function* downstream() {
      yield { type: 'usage', usage: { inputTokens: input, cacheReadTokens: cacheRead, cacheWriteTokens: cacheWrite, outputTokens: output, reasoningTokens: 0 } }
    })()
    const stream = handlers.stream({ model, provider, sessionId }, next)
    for await (const _ of stream) { /* consume */ }
  } finally {
    Date.now = realNow
  }
}
const startTurn = (turn, sessionId = 's1') => handlers.sessionEvent({ id: sessionId }, { type: 'turn/start', data: { turn } })
const endTurn = (turn, sessionId = 's1') => handlers.sessionEvent({ id: sessionId }, { type: 'turn/end', data: { turn } })
const snapshot = () => request('/dsh-relay-compare/state?sessionId=s1')

startTurn(1)
await call({ atMs: PEAK_AT, input: 1_000_000, cacheRead: 10_000_000, output: 100_000 })
endTurn(1)
let snap = await snapshot()
let turnEntry = snap.session.turns['1']
check('第 1 轮 calls', turnEntry.calls, 1)
check('第 1 轮官方按高峰', turnEntry.officialAt, 3.2, 1e-9)
check('第 1 轮中转按动态表达式×分组', turnEntry.relayAt, 0.7296, 1e-9)
check('第 1 轮差额', turnEntry.saveAt, 2.4704, 1e-9)
check('第 1 轮口径', turnEntry.basis, 'new-api-expr')

await request('/dsh-relay-compare/settings', {
  manualPrices: { 'deepseek-flash': { input: 9, cached: 1, cachedWrite: 1, output: 30 } },
})
startTurn(2)
await call({ atMs: OFF_AT, input: 1_000_000, cacheRead: 10_000_000, output: 100_000 })
endTurn(2)
snap = await snapshot()
turnEntry = snap.session.turns['2']
check('第 2 轮手填价覆盖 API', turnEntry.relayAt, 9 + 10 * 1 + 0.1 * 30, 1e-9)
check('第 2 轮来源', turnEntry.relaySource, 'manual')
check('手填价在设置快照里', snap.settings.manualPrices['deepseek-flash'].input, 9)

await request('/dsh-relay-compare/settings', { manualPrices: {}, newApiGroup: 'deepseek-sale' })
startTurn(3)
await call({ atMs: OFF_AT, input: 1_000_000, output: 100_000, model: 'fallback-model' })
endTurn(3)
snap = await snapshot()
turnEntry = snap.session.turns['3']
check('第 3 轮表达式失败回退静态倍率', turnEntry.relay, (2 + 0.4) * 0.114, 1e-9)
check('第 3 轮回退口径', turnEntry.basis, 'new-api-static-fallback')
check('第 3 轮无官方参照不计差额', turnEntry.atCalls, 0)

startTurn(4)
await call({ atMs: OFF_AT, input: 1_000, output: 100, model: 'unknown-model' })
endTurn(4)
snap = await snapshot()
turnEntry = snap.session.turns['4']
check('第 4 轮缺价 calls 保留', turnEntry.calls, 1)
check('第 4 轮缺价 atCalls=0', turnEntry.atCalls, 0)
check('第 4 轮缺价差额=0', turnEntry.saveAt, 0)

console.log('快照累计口径字段:')
checkOk('coverage.maxSessions=300', snap.coverage.maxSessions === 300)
checkOk('累计仍是本机记录且有起始日期字段', 'total' in snap && 'since' in snap)

if (failures.length) {
  console.error(`\n❌ ${failures.length} 项失败:`)
  for (const item of failures) console.error(`  - ${item}`)
  process.exit(1)
}
console.log('\n✅ New API / 手填 / 分轮全部通过')
