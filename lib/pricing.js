/**
 * New API 公开价目解析与 billing_expr 求值（纯函数，无网络/无状态）。
 *
 * New API 的 /api/pricing 以 model_ratio 等倍率给出静态价，也可能给
 * billing_mode=tiered_expr 的 billing_expr；表达式的系数是 USD/百万 token，
 * 结果需要除以 1e6，再乘分组倍率与站点汇率。这里只做安全的小型表达式求值，
 * 遇到不认识的函数/变量/响应结构就返回 ok:false，由调用方回退静态价或手填价。
 */
export const DEFAULT_QUOTA_PER_UNIT = 500000
export const DEFAULT_CACHE_CREATE_RATIO = 1.25

const num = (value, fallback = 0) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}
const positive = (value, fallback) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

/** /api/status（可选）给出的展示币种与额度换算。 */
export function normalizeNewApiStatus(status) {
  const data = status && typeof status === 'object' && status.data && typeof status.data === 'object' ? status.data : status ?? {}
  const quotaPerUnit = positive(data.quota_per_unit, DEFAULT_QUOTA_PER_UNIT)
  const display = String(data.quota_display_type ?? 'USD').toUpperCase()
  const rate = positive(
    display === 'CUSTOM' ? (data.custom_currency_exchange_rate ?? data.usd_exchange_rate) : data.usd_exchange_rate,
    1,
  )
  const symbol = display === 'CNY' ? '¥' : display === 'CUSTOM' ? String(data.custom_currency_symbol ?? '¤') : '$'
  return {
    display,
    symbol,
    rate,
    quotaPerUnit,
    // 比较对象是官方人民币价，因此把站点基准币种折算成人民币；没有汇率时按 1 并明确标注。
    cnyRate: rate,
  }
}

/**
 * 解析 /api/pricing。
 * @returns {{models: object, groupRatios: object, usableGroups: object, autoGroups: string[], currency: object, quotaPerUnit: number}}
 */
export function normalizeNewApiPricing(json, status) {
  const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []
  if (!rows.length) throw new Error('New API /api/pricing 没有模型数据')
  const currency = normalizeNewApiStatus(status)
  const groupRatios = {}
  for (const [name, ratio] of Object.entries(json?.group_ratio ?? {})) {
    const n = Number(ratio)
    if (Number.isFinite(n) && n >= 0) groupRatios[name] = n
  }
  const usableGroups = {}
  if (json?.usable_group && typeof json.usable_group === 'object') {
    for (const [name, label] of Object.entries(json.usable_group)) usableGroups[name] = String(label ?? '')
  }
  const autoGroups = Array.isArray(json?.auto_groups) ? json.auto_groups.map(String) : []
  const models = {}
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const name = String(row.model_name ?? row.model ?? '').trim()
    if (!name) continue
    const quotaType = num(row.quota_type, 0)
    const modelRatio = num(row.model_ratio, 0)
    const completionRatio = row.completion_ratio == null ? 1 : num(row.completion_ratio, 1)
    const cacheRatio = row.cache_ratio == null ? 1 : num(row.cache_ratio, 1)
    const createCacheRatio = row.create_cache_ratio == null ? DEFAULT_CACHE_CREATE_RATIO : num(row.create_cache_ratio, DEFAULT_CACHE_CREATE_RATIO)
    const modelPrice = num(row.model_price, 0)
    const inputUsd = modelRatio * 1e6 / currency.quotaPerUnit
    const staticUsd = {
      input: inputUsd,
      cached: inputUsd * cacheRatio,
      cachedWrite: inputUsd * createCacheRatio,
      output: inputUsd * completionRatio,
      perRequest: quotaType === 1 ? modelPrice : 0,
    }
    models[name] = {
      model: name,
      quotaType,
      modelRatio,
      completionRatio,
      cacheRatio,
      createCacheRatio,
      modelPrice,
      enableGroups: Array.isArray(row.enable_groups) ? row.enable_groups.map(String) : [],
      billingMode: typeof row.billing_mode === 'string' ? row.billing_mode : '',
      billingExpr: typeof row.billing_expr === 'string' ? row.billing_expr.trim() : '',
      staticUsd,
    }
  }
  if (!Object.keys(models).length) throw new Error('New API /api/pricing 没有可用模型')
  return { models, groupRatios, usableGroups, autoGroups, currency, quotaPerUnit: currency.quotaPerUnit }
}

// ---------- billing_expr 小型安全求值器 ----------
function tokenize(input) {
  const tokens = []
  let i = 0
  const s = input
  const skip = () => {
    while (i < s.length && /\s/.test(s[i])) i += 1
  }
  while (i < s.length) {
    skip()
    if (i >= s.length) break
    const ch = s[i]
    const two = s.slice(i, i + 2)
    if (two === '&&' || two === '||' || two === '>=' || two === '<=' || two === '==' || two === '!=') {
      tokens.push({ type: 'op', value: two })
      i += 2
      continue
    }
    if ('?:+-*/%(),!><'.includes(ch)) {
      tokens.push({ type: ch === '(' || ch === ')' || ch === ',' ? ch : 'op', value: ch })
      i += 1
      continue
    }
    if (ch === '"' || ch === "'") {
      const quote = ch
      i += 1
      let value = ''
      while (i < s.length && s[i] !== quote) {
        if (s[i] === '\\' && i + 1 < s.length) {
          i += 1
          const esc = s[i]
          value += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc
        } else {
          value += s[i]
        }
        i += 1
      }
      if (s[i] !== quote) throw new Error('未闭合字符串')
      i += 1
      tokens.push({ type: 'string', value })
      continue
    }
    if (/[0-9.]/.test(ch)) {
      const m = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i))
      if (!m) throw new Error('无效数字')
      tokens.push({ type: 'number', value: Number(m[0]) })
      i += m[0].length
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(s.slice(i))
      tokens.push({ type: 'ident', value: m[0] })
      i += m[0].length
      continue
    }
    throw new Error(`不支持的字符 ${ch}`)
  }
  return tokens
}

function parseExpression(input) {
  const tokens = tokenize(input.replace(/^\s*v\d+:\s*/, ''))
  let pos = 0
  const peek = () => tokens[pos]
  const take = (value) => {
    const t = tokens[pos]
    if (!t || (value != null && t.value !== value)) throw new Error(`期望 ${value ?? 'token'}`)
    pos += 1
    return t
  }
  const match = (value) => {
    const t = peek()
    if (t && t.value === value) {
      pos += 1
      return true
    }
    return false
  }

  function primary() {
    const t = peek()
    if (!t) throw new Error('表达式不完整')
    if (t.type === 'number') { pos += 1; return { type: 'lit', value: t.value } }
    if (t.type === 'string') { pos += 1; return { type: 'lit', value: t.value } }
    if (t.value === '(') {
      pos += 1
      const e = ternary()
      take(')')
      return e
    }
    if (t.type === 'ident') {
      pos += 1
      if (t.value === 'true') return { type: 'lit', value: true }
      if (t.value === 'false') return { type: 'lit', value: false }
      if (match('(')) {
        const args = []
        if (!match(')')) {
          for (;;) {
            args.push(ternary())
            if (match(',')) continue
            take(')')
            break
          }
        }
        return { type: 'call', name: t.value, args }
      }
      return { type: 'var', name: t.value }
    }
    throw new Error(`意外的 token ${t.value}`)
  }
  function unary() {
    if (match('!')) return { type: 'unary', op: '!', value: unary() }
    if (match('-')) return { type: 'unary', op: '-', value: unary() }
    if (match('+')) return { type: 'unary', op: '+', value: unary() }
    return primary()
  }
  function multiplicative() {
    let left = unary()
    while (peek()?.type === 'op' && ['*', '/', '%'].includes(peek().value)) {
      const op = take().value
      left = { type: 'binary', op, left, right: unary() }
    }
    return left
  }
  function additive() {
    let left = multiplicative()
    while (peek()?.type === 'op' && ['+', '-'].includes(peek().value)) {
      const op = take().value
      left = { type: 'binary', op, left, right: multiplicative() }
    }
    return left
  }
  function comparison() {
    let left = additive()
    while (peek()?.type === 'op' && ['>', '<', '>=', '<='].includes(peek().value)) {
      const op = take().value
      left = { type: 'binary', op, left, right: additive() }
    }
    return left
  }
  function equality() {
    let left = comparison()
    while (peek()?.type === 'op' && ['==', '!='].includes(peek().value)) {
      const op = take().value
      left = { type: 'binary', op, left, right: comparison() }
    }
    return left
  }
  function logicalAnd() {
    let left = equality()
    while (peek()?.type === 'op' && peek().value === '&&') {
      take()
      left = { type: 'logical', op: '&&', left, right: equality() }
    }
    return left
  }
  function logicalOr() {
    let left = logicalAnd()
    while (peek()?.type === 'op' && peek().value === '||') {
      take()
      left = { type: 'logical', op: '||', left, right: logicalAnd() }
    }
    return left
  }
  function ternary() {
    const cond = logicalOr()
    if (match('?')) {
      const yes = ternary()
      take(':')
      const no = ternary()
      return { type: 'cond', cond, yes, no }
    }
    return cond
  }
  const ast = ternary()
  if (pos !== tokens.length) throw new Error(`多余的内容 ${tokens[pos]?.value}`)
  return ast
}

function usedVariables(ast, out = new Set()) {
  if (!ast) return out
  if (ast.type === 'var') out.add(ast.name)
  if (ast.type === 'unary') usedVariables(ast.value, out)
  if (ast.type === 'binary' || ast.type === 'logical') {
    usedVariables(ast.left, out)
    usedVariables(ast.right, out)
  }
  if (ast.type === 'cond') {
    usedVariables(ast.cond, out)
    usedVariables(ast.yes, out)
    usedVariables(ast.no, out)
  }
  if (ast.type === 'call') for (const arg of ast.args) usedVariables(arg, out)
  return out
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const zoneCache = new Map()
function zonedParts(atMs, tz) {
  const key = `${tz}`
  let fmt = zoneCache.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, weekday: 'short', hourCycle: 'h23',
      hour: '2-digit', minute: '2-digit', month: '2-digit', day: '2-digit',
    })
    zoneCache.set(key, fmt)
  }
  const parts = {}
  for (const part of fmt.formatToParts(new Date(atMs))) {
    if (part.type !== 'literal') parts[part.type] = part.value
  }
  return {
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAYS.indexOf(parts.weekday),
    month: Number(parts.month),
    day: Number(parts.day),
  }
}

const evalNode = (node, env, trace) => {
  switch (node.type) {
    case 'lit': return node.value
    case 'var': {
      if (!(node.name in env.vars)) throw new Error(`未知变量 ${node.name}`)
      return env.vars[node.name]
    }
    case 'unary': {
      const v = evalNode(node.value, env, trace)
      return node.op === '!' ? !v : node.op === '-' ? -v : +v
    }
    case 'binary': {
      const a = evalNode(node.left, env, trace)
      const b = evalNode(node.right, env, trace)
      switch (node.op) {
        case '+': return a + b
        case '-': return a - b
        case '*': return a * b
        case '/': return a / b
        case '%': return a % b
        case '>': return a > b
        case '<': return a < b
        case '>=': return a >= b
        case '<=': return a <= b
        case '==': return a === b
        case '!=': return a !== b
        default: throw new Error(`未知运算符 ${node.op}`)
      }
    }
    case 'logical': {
      const a = evalNode(node.left, env, trace)
      if (node.op === '&&') return a ? evalNode(node.right, env, trace) : a
      return a ? a : evalNode(node.right, env, trace)
    }
    case 'cond': return evalNode(node.cond, env, trace) ? evalNode(node.yes, env, trace) : evalNode(node.no, env, trace)
    case 'call': {
      const name = node.name
      if (name === 'tier') {
        const tier = evalNode(node.args[0], env, trace)
        const value = evalNode(node.args[1], env, trace)
        trace.tier = String(tier)
        return value
      }
      if (name === 'fixed') return evalNode(node.args[0], env, trace) * 1e6
      if (name === 'hour' || name === 'minute' || name === 'weekday' || name === 'month' || name === 'day') {
        const tz = evalNode(node.args[0], env, trace)
        return zonedParts(env.atMs, String(tz))[name]
      }
      const args = node.args.map((arg) => evalNode(arg, env, trace))
      if (name === 'max' || name === 'math.max') return Math.max(...args)
      if (name === 'min' || name === 'math.min') return Math.min(...args)
      if (name === 'abs' || name === 'math.abs') return Math.abs(args[0])
      if (name === 'ceil' || name === 'math.ceil') return Math.ceil(args[0])
      if (name === 'floor' || name === 'math.floor') return Math.floor(args[0])
      if (name === 'pow' || name === 'math.pow') return Math.pow(args[0], args[1])
      if (name === 'has') return String(args[0]).includes(String(args[1]))
      if (name === 'param' || name === 'header') throw new Error(`表达式需要请求字段 ${name}()，无法回放`)
      throw new Error(`未知函数 ${name}`)
    }
    default: throw new Error(`未知节点 ${node.type}`)
  }
}

/**
 * 按一次调用的 token 用量与时刻求值 billing_expr。
 * tokens: {input, cacheRead, cacheWrite, output, reasoning?}，与 DSH TokenUsage 一样互斥。
 * 返回的 costUsd 是未乘分组倍率、未换汇的美元成本。
 */
export function evaluateBillingExpr(expr, tokens, atMs) {
  try {
    const ast = parseExpression(String(expr ?? ''))
    const used = usedVariables(ast)
    const input = num(tokens?.input, 0)
    const cacheRead = num(tokens?.cacheRead, 0)
    const cacheWrite = num(tokens?.cacheWrite, 0)
    const output = num(tokens?.output, 0)
    const len = input + cacheRead + cacheWrite
    const usesCr = used.has('cr')
    const writeUsed = ['cc', 'cc1h', 'cc12h'].some((v) => used.has(v))
    let cc = 0
    let cc1h = 0
    let cc12h = 0
    if (writeUsed) {
      if (used.has('cc')) cc = cacheWrite
      else if (used.has('cc12h')) cc12h = cacheWrite
      else cc1h = cacheWrite
    }
    const vars = {
      p: input + (usesCr ? 0 : cacheRead) + (writeUsed ? 0 : cacheWrite),
      c: output,
      len,
      cr: cacheRead,
      cc,
      cc1h,
      cc12h,
      img: 0,
      img_cr: 0,
      ai: 0,
      img_o: 0,
      ao: 0,
    }
    // 不认识的变量直接回退，不把 0 当成真实用量。
    const known = new Set(['p', 'c', 'len', 'cr', 'cc', 'cc1h', 'cc12h', 'img', 'img_cr', 'ai', 'img_o', 'ao', 'true', 'false'])
    for (const name of used) {
      if (!known.has(name)) throw new Error(`未知变量 ${name}`)
    }
    const trace = { tier: null }
    const raw = evalNode(ast, { vars, atMs: Number.isFinite(atMs) ? atMs : Date.now() }, trace)
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) throw new Error('表达式结果不是非负数')
    return { ok: true, costUsd: raw / 1e6, tier: trace.tier, used: [...used] }
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) }
  }
}

export function evaluateBillingExprWithMeta(expr, tokens, atMs) {
  return evaluateBillingExpr(expr, tokens, atMs)
}
