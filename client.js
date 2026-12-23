/**
 * dsh-relay-compare — Client 半边
 *
 * 不再占用输入框下沿或回合操作行:费用直接嵌入官方「本轮用量」与输入框下方的
 * 「总共用量」两个弹层。用 MutationObserver 找到 [data-turn-usage-details] /
 * [data-session-stats-usage],再 portal 一个费用区块进去。
 */
window.__ModuleLoader__.load({
  id: 'dsh-relay-compare',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement

    const DICT = {
      zh: {
        chip: '渠道费用对比',
        official: '官方',
        relay: '中转站',
        session: '本会话',
        today: '今日',
        total: '累计(本机记录·非全历史)',
        empty: '暂无用量',
        saving: '省',
        overspend: '多付',
        even: '持平',
        colOfficialPeak: '官方·高峰',
        colRelay: '中转站',
        colPeakPart: '官方·高峰时段',
        colOffPart: '官方·空闲时段',
        colSum: '官方·合计',
        colDiff: '差额(实际)',
        tipPeakPart: '落在官方高峰时段的那部分调用，官方要收多少',
        tipOffPart: '落在官方空闲时段的那部分调用，官方要收多少',
        tipSum: '高峰时段 + 空闲时段 = 按你实际的用量与实际时段，官方要收的总数',
        tipRelayAt: '同一批调用在中转站的实际花费',
        tipDiffAt: '官方·合计 − 中转站。正数是省、负数是多付，一个减法就对得上，没有假设',
        atNoteFull: '本表按每次调用当时所在的官方档位计算，覆盖全部 {c} 次调用。',
        atNotePartial: '本表按每次调用当时所在的官方档位计算，覆盖升级后的 {c} 次调用。',
        legacyRef: '另有 {n} 次在本次升级前记账，当时落在哪一档没有记录、也还原不出来，未计入。全量参照：全部按高峰 {p} · 全部按空闲 {o} · 中转站实际 {r}。',
        callsUnit: '次调用',
        tokensIn: '输入',
        tokensCache: '缓存读',
        tokensOut: '输出',
        detail: '单价明细(人民币 / 百万 tokens)',
        model: '模型',
        listPrice: '中转站表价',
        platformPrice: '中转站政策价',
        priceSource: '计价口径',
        refreshed: '价格同步',
        never: '尚未同步',
        stale: '价格已过期',
        refreshing: '刷新中…',
        refresh: '刷新价格',
        refreshedOk: '已刷新',
        settings: '设置',
        baseUrl: '中转站地址',
        relayProviders: '渠道 ID(逗号分隔)',
        priceSourceLabel: '价格来源',
        sourcePlatform: '政策价',
        sourceList: '表价',
        sourceManual: '手填',
        sourceNewApi: 'New API',
        sourceLabel: '来源',
        basisManual: '手填单价',
        basisPlatform: '中转站政策价',
        basisList: '中转站表价',
        basisNewApiExpr: '动态表达式(按调用时刻/token)',
        basisNewApiStatic: '静态倍率',
        basisNewApiFallback: '表达式失败→静态倍率',
        basisNewApiRequest: '按次价',
        basisGroupMissing: '分组不可用',
        newApiGroup: 'New API 分组(留空=公开基础价)',
        newApiRate: 'New API 汇率 USD→CNY(留空用站点)',
        newApiMode: 'New API /api/pricing',
        legacyMode: '公开价接口 /api/prices',
        groupPublic: '公开基础价',
        groupSelected: '分组',
        manualTitle: '手填模型单价(人民币 / 百万 tokens)',
        manualHint: '手填优先于 API；任一字段改动即覆盖该模型的 API 价(四项一起保存)。',
        tokenInput: '输入',
        tokenCacheRead: '缓存读',
        tokenCacheWrite: '缓存写',
        tokenOutput: '输出',
        manualModel: '模型/别名',
        addManual: '添加手填模型',
        removeManual: '清除手填',
        cumulativePrefix: '累计',
        cumulativeNote: '累计为本机记录，不是全历史；会话明细最多保留最近 {n} 个，未回放会话日志。',
        retained: '会话明细 {n}/{max}',
        turnFee: '本轮费用',
        turnPartial: '双边有价 {a}/{b} 次',
        turnUnpriced: '缺价，未计入差额',
        turnBasis: '口径',
        openSettings: '明细与设置',
        turnNoData: '本轮未记录',
        refreshMinutes: '自动同步间隔(分钟)',
        holidays: '节假日 YYYY-MM-DD(逗号分隔)',
        invalidHolidays: '已忽略无效日期',
        save: '保存',
        saved: '已保存',
        discard: '撤销修改',
        close: '收起明细',
        open: '展开明细',
        error: '读取失败',
        crash: '插件渲染出错,已收起明细',
        unpriced: '无对照价,未计入差额',
        peakNow: '官方高峰价生效中',
        offPeakNow: '官方空闲价生效中',
        nextSwitch: '后切换',
        minutesShort: '分钟',
        closeHint: '点击空白处或按 Esc 收起',
      },
      en: {
        chip: 'Relay cost compare',
        official: 'Official',
        relay: 'Relay',
        session: 'This session',
        today: 'Today',
        total: 'Total (local, not full history)',
        empty: 'No usage yet',
        saving: 'Saves',
        overspend: 'Costs extra',
        even: 'Even',
        colOfficialPeak: 'Official peak',
        colRelay: 'Relay',
        colPeakPart: 'Official peak hrs',
        colOffPart: 'Official off-peak hrs',
        colSum: 'Official total',
        colDiff: 'Diff (actual)',
        tipPeakPart: 'What official would have charged for the calls that actually landed in peak hours',
        tipOffPart: 'What official would have charged for the calls that actually landed in off-peak hours',
        tipSum: 'Peak part + off-peak part = what official would have charged for your usage at your actual times',
        tipRelayAt: 'What the relay actually charged for the same calls',
        tipDiffAt: 'Official total minus relay. Positive saves, negative costs extra — one subtraction, no assumptions',
        atNoteFull: 'Rows use the official tier each call actually fell in; all {c} calls covered.',
        atNotePartial: 'Rows use the official tier each call actually fell in; the {c} calls since the upgrade are covered.',
        legacyRef: '{n} earlier calls predate the upgrade and their tier was never recorded (unrecoverable), so they are excluded. All-call reference: all peak {p} · all off-peak {o} · relay actual {r}.',
        callsUnit: 'calls',
        tokensIn: 'in',
        tokensCache: 'cache read',
        tokensOut: 'out',
        detail: 'Unit prices (CNY per 1M tokens)',
        model: 'Model',
        listPrice: 'Relay list price',
        platformPrice: 'Relay policy price',
        priceSource: 'Priced by',
        refreshed: 'Prices synced',
        never: 'not synced yet',
        stale: 'stale prices',
        refreshing: 'Refreshing…',
        refresh: 'Refresh prices',
        refreshedOk: 'Refreshed',
        settings: 'Settings',
        baseUrl: 'Relay base URL',
        relayProviders: 'Provider ids (comma separated)',
        priceSourceLabel: 'Price source',
        sourcePlatform: 'Policy price',
        sourceList: 'List price',
        sourceManual: 'Manual',
        sourceNewApi: 'New API',
        sourceLabel: 'Source',
        basisManual: 'Manual unit price',
        basisPlatform: 'Relay policy price',
        basisList: 'Relay list price',
        basisNewApiExpr: 'Dynamic expression (per call time/tokens)',
        basisNewApiStatic: 'Static ratios',
        basisNewApiFallback: 'Expression failed → static ratios',
        basisNewApiRequest: 'Per-request price',
        basisGroupMissing: 'Group unavailable',
        newApiGroup: 'New API group (empty = public base price)',
        newApiRate: 'New API USD→CNY rate (empty = site)',
        newApiMode: 'New API /api/pricing',
        legacyMode: 'Legacy /api/prices',
        groupPublic: 'Public base price',
        groupSelected: 'Group',
        manualTitle: 'Manual model prices (CNY per 1M tokens)',
        manualHint: 'Manual overrides the API. Editing any field overrides that model’s API price (all four fields are saved together).',
        tokenInput: 'input',
        tokenCacheRead: 'cache read',
        tokenCacheWrite: 'cache write',
        tokenOutput: 'output',
        manualModel: 'Model/alias',
        addManual: 'Add manual model',
        removeManual: 'Remove manual price',
        cumulativePrefix: 'Total',
        cumulativeNote: 'Totals are local records, not full history; session details keep at most the latest {n}, with no session-log replay.',
        retained: 'Session details {n}/{max}',
        turnFee: 'This turn',
        turnPartial: 'both sides priced {a}/{b} calls',
        turnUnpriced: 'missing price; excluded from diff',
        turnBasis: 'Basis',
        openSettings: 'Details & settings',
        turnNoData: 'Not recorded for this turn',
        refreshMinutes: 'Auto-sync interval (minutes)',
        holidays: 'Holidays YYYY-MM-DD (comma separated)',
        invalidHolidays: 'ignored invalid dates',
        save: 'Save',
        saved: 'Saved',
        discard: 'Discard changes',
        close: 'Hide detail',
        open: 'Show detail',
        error: 'Request failed',
        crash: 'Render error; detail panel hidden',
        unpriced: 'no reference price, excluded from the diff',
        peakNow: 'Official peak pricing in effect',
        offPeakNow: 'Official off-peak pricing in effect',
        nextSwitch: 'switches in',
        minutesShort: 'min',
        closeHint: 'Click outside or press Esc to close',
      },
    }

    const TOKEN = {
      bgBase: 'var(--dsw-alias-bg-base,#ffffff)',
      bgLayer2: 'var(--dsw-alias-bg-layer-2,#f5f6f7)',
      label: 'var(--dsw-alias-label-primary,#1f2329)',
      label2: 'var(--dsw-alias-label-secondary,#646a73)',
      label3: 'var(--dsw-alias-label-tertiary,#8f959e)',
      border: 'var(--dsw-alias-border-l1,#dee0e3)',
      success: 'var(--dsw-alias-state-success-primary,#45b96f)',
      error: 'var(--dsw-alias-state-error-primary,#f54a45)',
      warn: 'var(--dsw-alias-state-warn-primary,#ff8800)',
      radiusSm: 'var(--dsw-radius-sm,8px)',
      radiusLg: 'var(--dsw-radius-lg,12px)',
    }

    const CSS = `
      .drc-chip{background:var(--dsw-alias-bg-base,#fff)}
      .drc-chip:hover,.drc-btn:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2,#f5f6f7))}
      .drc-chip:focus-visible,.drc-btn:focus-visible,.drc-input:focus-visible,.drc-summary:focus-visible{
        outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
      .drc-summary{cursor:pointer}
      .drc-scroll{overflow-x:auto;max-width:100%}
      .drc-scroll table{min-width:440px}
      .drc-embed{display:flex;flex-direction:column;gap:6px;margin-top:12px;padding-top:10px;border-top:0.5px solid var(--dsw-alias-border-l2,#e4e7ec);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#646a73);min-width:0}
      .drc-embed-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .drc-embed-title{font-weight:600;color:var(--dsw-alias-label-primary,#1f2329)}
      .drc-embed-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;min-width:0}
      .drc-embed-label{font-weight:600;color:var(--dsw-alias-label-primary,#1f2329);white-space:nowrap}
      .drc-embed-detail{color:var(--dsw-alias-label-tertiary,#8f959e);font-size:11px;line-height:16px;overflow-wrap:anywhere}
      .drc-embed .drc-btn{padding:2px 8px;white-space:nowrap}
    `

    /**
     * 金额统一显示到 4 位小数、去掉末尾多余的 0。
     * 不能按「值大就用 2 位、值小就用 4 位」挑精度:那样同一行里高峰价会被舍成 10.85、
     * 差额却保留 0.0318,用户拿显示的数相减就会差几分钱,看着像账算错了。
     * 统一精度后,表内任意两格相减都能对上(最多差 0.0001 的末位舍入)。
     */
    const money = (value) => {
      const n = Number(value ?? 0)
      if (!Number.isFinite(n)) return '¥0'
      return `¥${n.toFixed(4).replace(/\.?0+$/, '') || '0'}`
    }

    const compact = (value) => {
      const n = Number(value ?? 0)
      if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
      if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
      if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
      return String(Math.round(n))
    }

    const tokensOf = (entry) =>
      (entry?.input ?? 0) + (entry?.cacheRead ?? 0) + (entry?.cacheWrite ?? 0) + (entry?.output ?? 0) + (entry?.reasoning ?? 0)

    const hasUsage = (entry) => tokensOf(entry) > 0 || (entry?.calls ?? 0) > 0

    /** 「官方价 - 中转站价」:正数是省,负数是多付。 */
    const diffText = (value, t) => {
      const n = Number(value ?? 0)
      if (!Number.isFinite(n) || n === 0) return { text: money(0), style: { color: TOKEN.label2 }, word: '' }
      return {
        text: money(Math.abs(n)),
        style: { color: n > 0 ? TOKEN.success : TOKEN.error, fontWeight: 600 },
        word: n > 0 ? t.saving : t.overspend,
      }
    }

    const pctText = (official, diff) => {
      const o = Number(official ?? 0)
      if (!(o > 0)) return ''
      const value = (Number(diff ?? 0) / o) * 100
      const abs = Math.abs(value)
      if (abs >= 10) return `${value.toFixed(0)}%`
      if (abs >= 0.05) return `${value.toFixed(1)}%`
      return '≈0%'
    }

    const basisLabel = (basis, t) => ({
      manual: t.basisManual,
      platform: t.basisPlatform,
      list: t.basisList,
      'new-api-expr': t.basisNewApiExpr,
      'new-api-static': t.basisNewApiStatic,
      'new-api-static-fallback': t.basisNewApiFallback,
      'new-api-request': t.basisNewApiRequest,
      'new-api-group-missing': t.basisGroupMissing,
    }[basis] ?? '')

    const sourceLabel = (source, t) => ({
      manual: t.sourceManual,
      platform: t.sourcePlatform,
      list: t.sourceList,
      'new-api': t.sourceNewApi,
    }[source] ?? '')

    const parseDates = (text) => {
      const items = String(text ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return {
        valid: items.filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)),
        invalid: items.filter((s) => !/^\d{4}-\d{2}-\d{2}$/.test(s)),
      }
    }

    const readLocale = (ctx) => {
      try {
        const snap = ctx.locale.getLocale?.() ?? ctx.locale.getSnapshot?.()
        const value = typeof snap === 'string' ? snap : (snap?.id ?? snap?.locale ?? snap?.language ?? 'zh')
        return String(value).toLowerCase().startsWith('en') ? 'en' : 'zh'
      } catch {
        return 'zh'
      }
    }

    function useLocale(ctx) {
      const [locale, setLocale] = React.useState(() => readLocale(ctx))
      React.useEffect(() => ctx.locale.subscribe(() => setLocale(readLocale(ctx))), [ctx])
      return locale
    }

    function useSnapshot(sessionId) {
      const [data, setData] = React.useState(null)
      const [error, setError] = React.useState(null)
      const load = React.useCallback(async () => {
        try {
          const url = `/dsh-relay-compare/state${sessionId ? `?sessionId=${encodeURIComponent(String(sessionId))}` : ''}`
          const response = await fetch(url, { headers: { accept: 'application/json' } })
          const body = await response.json()
          if (body?.ok) {
            setData(body)
            setError(null)
          } else setError(body?.message ?? 'bad response')
        } catch (err) {
          setError(String(err?.message ?? err))
        }
      }, [sessionId])
      React.useEffect(() => {
        let active = true
        const tick = () => {
          if (!active || document.hidden) return
          load()
        }
        tick()
        const id = setInterval(tick, 10000)
        return () => { active = false; clearInterval(id) }
      }, [load])
      return { data, error, reload: load }
    }

    const styles = {
      chip: {
        display: 'inline-flex', alignItems: 'center', gap: '8px', alignSelf: 'flex-start', flexWrap: 'wrap',
        padding: '2px 8px', borderRadius: '999px', border: `1px solid ${TOKEN.border}`,
        color: TOKEN.label2, fontSize: '12px', lineHeight: '18px', cursor: 'pointer',
      },
      card: {
        border: `1px solid ${TOKEN.border}`, borderRadius: TOKEN.radiusLg,
        background: TOKEN.bgBase, padding: '12px 14px', fontSize: '12px',
        color: TOKEN.label, display: 'flex', flexDirection: 'column', gap: '8px',
        boxSizing: 'border-box',
      },
      backdrop: {
        position: 'fixed', inset: 0, zIndex: 2147483000,
        background: 'rgba(15,18,24,0.18)', display: 'flex', alignItems: 'flex-end',
        justifyContent: 'center', paddingBottom: '104px',
      },
      table: { width: '100%', borderCollapse: 'collapse' },
      th: { textAlign: 'right', fontWeight: 500, color: TOKEN.label2, padding: '2px 6px', whiteSpace: 'nowrap' },
      thFirst: { textAlign: 'left', fontWeight: 500, color: TOKEN.label2, padding: '2px 6px' },
      td: { textAlign: 'right', padding: '2px 6px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
      tdFirst: { textAlign: 'left', padding: '2px 6px', whiteSpace: 'nowrap' },
      muted: { color: TOKEN.label2 },
      faint: { color: TOKEN.label3 },
      row: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' },
      input: {
        flex: '1 1 160px', minWidth: '120px', padding: '3px 6px', borderRadius: TOKEN.radiusSm,
        border: `1px solid ${TOKEN.border}`, background: TOKEN.bgBase, color: TOKEN.label, fontSize: '12px',
      },
      button: {
        padding: '3px 10px', borderRadius: TOKEN.radiusSm, border: `1px solid ${TOKEN.border}`,
        background: TOKEN.bgLayer2, color: TOKEN.label, fontSize: '12px', cursor: 'pointer',
      },
      hr: { border: 'none', borderTop: `1px solid ${TOKEN.border}`, margin: '2px 0' },
    }

    /**
     * 主表:全部按「每次调用当时真正落在的官方档位」算。
     * 官方·高峰时段 + 官方·空闲时段 = 官方·合计,合计 − 中转站 = 差额 ——
     * 横着加、竖着减都对得上,不用跟用户解释"假设"。
     * 只有升级之后记过档位的调用有值;没有的行显示 —,由表下说明覆盖了多少次。
     */
    function EntryRow({ label, entry, t }) {
      const hits = entry?.atCalls ?? 0
      if (!(hits > 0)) {
        return h('tr', null,
          h('td', { style: styles.tdFirst }, label),
          ...[0, 1, 2, 3, 4].map((i) =>
            h('td', { key: `e${i}`, style: styles.td }, h('span', { style: styles.faint }, '—'))),
        )
      }
      const peakPart = entry?.atPeakOfficial ?? 0
      const offPart = entry?.atOffOfficial ?? 0
      const officialSum = peakPart + offPart
      const relay = (entry?.atPeakRelay ?? 0) + (entry?.atOffRelay ?? 0)
      const saved = officialSum - relay
      const d = diffText(saved, t)
      const pct = pctText(officialSum, saved)
      return h('tr', null,
        h('td', { style: styles.tdFirst }, label),
        h('td', { style: styles.td }, money(peakPart)),
        h('td', { style: styles.td }, money(offPart)),
        h('td', { style: styles.td }, money(officialSum)),
        h('td', { style: styles.td }, money(relay)),
        saved === 0
          ? h('td', { style: styles.td }, h('span', { style: styles.faint }, `${t.even} (0%)`))
          : h('td', { style: styles.td },
              h('span', { style: d.style }, `${d.word} ${d.text}`),
              pct ? h('span', { style: { ...styles.faint, marginLeft: '4px' } }, `(${pct})`) : null,
            ),
      )
    }

    /**
     * 表下说明。主表只统计"记过档位"的调用:本次升级之前的条目没有记录当时落在哪一档,
     * 而且还原不出来(对 DeepSeek 来说空闲价恒为高峰价一半,两个总额是 2:1 的死关系,
     * 解不出混合比例)。所以如实写明漏了多少次,并把那部分的历史口径作为参照列出。
     * 不做估算、不假设平均分布 —— 数字小一点没关系,编出来的数字不行。
     */
    function AtNote({ covered, uncovered, totalEntry, t }) {
      if (!(covered > 0)) return null
      const line = (uncovered > 0 ? t.atNotePartial : t.atNoteFull).replace('{c}', String(covered))
      return h('div', { style: { ...styles.faint, lineHeight: 1.7 } },
        h('div', null, line),
        uncovered > 0
          ? h('div', null, t.legacyRef
              .replace('{n}', String(uncovered))
              .replace('{p}', money(totalEntry?.officialPeak ?? 0))
              .replace('{o}', money(totalEntry?.officialOff ?? 0))
              .replace('{r}', money(totalEntry?.relay ?? 0)))
          : null,
      )
    }

    /** 渲染出错时保留 chip,不让插槽条目整条消失。 */
    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }

      static getDerivedStateFromError() {
        return { failed: true }
      }

      componentDidCatch(error) {
        console.warn('[dsh-relay-compare] client render failed:', String(error?.message ?? error))
      }

      render() {
        if (this.state.failed) {
          const t = DICT[this.props.locale] ?? DICT.zh
          return h('span', { style: { ...styles.chip, cursor: 'default', color: TOKEN.warn } }, `${t.chip}: ${t.crash}`)
        }
        return this.props.children
      }
    }

    function Widget(props) {
      const ctx = props.ctx
      const locale = useLocale(ctx)
      const t = DICT[locale]
      const sessionId = props.sessionId
      const embedded = props.embedded === true
      const turnNumber = props.turn == null ? null : Number(props.turn)
      const [open, setOpen] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [draft, setDraft] = React.useState(null)
      const [note, setNote] = React.useState(null)
      const [newModel, setNewModel] = React.useState('')
      const [turnEntry, setTurnEntry] = React.useState(null)
      const [turnLoaded, setTurnLoaded] = React.useState(false)
      const { data, error, reload } = useSnapshot(sessionId)

      React.useEffect(() => {
        let alive = true
        setTurnEntry(null)
        setTurnLoaded(false)
        if (!embedded || !sessionId || turnNumber == null || !Number.isFinite(turnNumber)) return () => { alive = false }
        const query = new URLSearchParams({ sessionId: String(sessionId), turn: String(turnNumber) })
        fetch(`/dsh-relay-compare/turn?${query.toString()}`, { headers: { accept: 'application/json' } })
          .then((response) => response.json())
          .then((body) => { if (alive) setTurnEntry(body?.ok ? (body.entry ?? null) : null) })
          .catch(() => { if (alive) setTurnEntry(null) })
          .finally(() => { if (alive) setTurnLoaded(true) })
        return () => { alive = false }
      }, [embedded, sessionId, turnNumber])

      React.useEffect(() => {
        if (!note) return
        const id = setTimeout(() => setNote(null), 4000)
        return () => clearTimeout(id)
      }, [note])

      React.useEffect(() => {
        if (!open) return
        const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open])

      const entry = data?.session?.total ?? null
      const todayEntry = data?.today?.total ?? null
      const totalEntry = data?.total ?? null
      const anyUsage = hasUsage(entry) || hasUsage(todayEntry) || hasUsage(totalEntry)

      const settings = draft ?? data?.settings ?? {}
      const refreshMinutes = Number(settings.refreshMinutes ?? 30)
      const fetchedAt = Number(data?.prices?.fetchedAt ?? 0)
      const stale = !fetchedAt || (Date.now() - fetchedAt > 2 * refreshMinutes * 60000)
      const unpriced = todayEntry?.unpricedCalls ?? entry?.unpricedCalls ?? 0

      // 常驻结论与主表同口径:官方按每次调用当时真实落在的档位算。
      // 一次档位都没记过(全新账本、还没调用过)时,退回「官方当前档位」的比法。
      const usePeak = data?.isPeak !== false
      const atHits = entry?.atCalls ?? todayEntry?.atCalls ?? 0
      const officialNow = atHits > 0
        ? (entry?.officialAt ?? todayEntry?.officialAt ?? 0)
        : ((usePeak ? entry?.officialPeak : entry?.officialOff)
          ?? (usePeak ? todayEntry?.officialPeak : todayEntry?.officialOff) ?? 0)
      const relayNow = atHits > 0
        ? (entry?.relayAt ?? todayEntry?.relayAt ?? 0)
        : (entry?.relay ?? todayEntry?.relay ?? 0)
      const diffNow = atHits > 0
        ? (entry?.saveAt ?? todayEntry?.saveAt ?? 0)
        : (usePeak ? (entry?.savePeak ?? todayEntry?.savePeak ?? 0) : (entry?.saveOff ?? todayEntry?.saveOff ?? 0))
      const pricedNow = atHits > 0 ? atHits : (entry?.pricedCalls ?? todayEntry?.pricedCalls ?? 0)
      // 覆盖不全时把样本量标出来,免得把「升级后这几十次」当成全部用量。
      const scopedCalls = entry?.calls ?? todayEntry?.calls ?? 0
      const partial = atHits > 0 && scopedCalls > atHits
      const diff = diffText(diffNow, t)
      const pct = pctText(officialNow, diffNow)
      const nextSwitch = data?.nextSwitchAt ? Math.max(0, Math.round((data.nextSwitchAt - Date.now()) / 60000)) : null
      const totalAtHits = totalEntry?.atCalls ?? 0
      const totalComparable = totalAtHits > 0 ? totalAtHits : (totalEntry?.pricedCalls ?? 0)
      const totalOfficialNow = totalAtHits > 0
        ? (totalEntry?.officialAt ?? 0)
        : (usePeak ? (totalEntry?.officialPeak ?? 0) : (totalEntry?.officialOff ?? 0))
      const totalDiffNow = totalAtHits > 0
        ? (totalEntry?.saveAt ?? 0)
        : (usePeak ? (totalEntry?.savePeak ?? 0) : (totalEntry?.saveOff ?? 0))
      const cumulativeDiff = diffText(totalDiffNow, t)
      const cumulativePct = pctText(totalOfficialNow, totalDiffNow)
      const coverage = data?.coverage ?? {}
      const maxSessions = coverage.maxSessions ?? 300
      const retainedSessions = coverage.retainedSessions ?? 0

      const turnHits = turnEntry?.atCalls ?? 0
      const turnCalls = turnEntry?.calls ?? 0
      const turnOfficial = turnEntry?.officialAt ?? 0
      const turnRelay = turnEntry?.relayAt ?? 0
      const turnSaved = turnEntry?.saveAt ?? 0
      const turnDiff = diffText(turnSaved, t)
      const turnPct = pctText(turnOfficial, turnSaved)
      const turnBasis = basisLabel(turnEntry?.basis, t)
      const turnBasisTitle = turnEntry?.basisDetail ? `${t.turnBasis}: ${turnEntry.basisDetail}` : undefined

      const refresh = async () => {
        setBusy(true)
        try {
          const suffix = sessionId ? `?sessionId=${encodeURIComponent(String(sessionId))}` : ''
          const response = await fetch(`/dsh-relay-compare/refresh${suffix}`, { method: 'POST' })
          const body = await response.json()
          await reload()
          setNote(body?.ok
            ? `${t.refreshedOk}: ${t.listPrice} ${body.models ?? 0} · ${t.platformPrice} ${body.platformModels ?? 0}`
            : `${t.error}: ${String(body?.message ?? '')}`)
        } catch (err) {
          setNote(`${t.error}: ${String(err?.message ?? err)}`)
        } finally {
          setBusy(false)
        }
      }

      const save = async () => {
        setBusy(true)
        try {
          const providers = String(settings.relayProvidersText ?? (settings.relayProviders ?? []).join(','))
            .split(',').map((s) => s.trim()).filter(Boolean)
          const holidays = parseDates(settings.holidaysText ?? (settings.holidays ?? []).join(','))
          const response = await fetch('/dsh-relay-compare/settings', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              baseUrl: settings.baseUrl,
              relayProviders: providers,
              priceSource: settings.priceSource,
              refreshMinutes: Number(settings.refreshMinutes ?? 30),
              holidays: holidays.valid,
              modelMap: settings.modelMap ?? {},
              manualPrices: settings.manualPrices ?? {},
              newApiGroup: settings.newApiGroup ?? '',
              newApiExchangeRate: settings.newApiExchangeRate === '' ? null : settings.newApiExchangeRate,
            }),
          })
          const json = await response.json()
          setNote(json?.ok
            ? `${t.saved}${holidays.invalid.length ? ` · ${t.invalidHolidays} ${holidays.invalid.length}` : ''}`
            : `${t.error}: ${String(json?.message ?? '')}`)
          setDraft(null)
          await reload()
        } catch (err) {
          setNote(`${t.error}: ${String(err?.message ?? err)}`)
        } finally {
          setBusy(false)
        }
      }

      const field = (label, key, value, extra = {}) => h('div', { style: styles.row },
        h('span', { style: { ...styles.muted, flex: '0 0 150px' } }, label),
        h('input', {
          className: 'drc-input',
          style: styles.input,
          value: value ?? '',
          onChange: (event) => setDraft({ ...settings, [key]: event.target.value }),
          ...extra,
        }))

      // Move the two former surfaces (turnTail row + composer chip) into the official usage dialog.
      // The block is deliberately compact: on a phone the official dialog is only ~300px wide.
      const embeddedSummary = h('div', { className: 'drc-embed' },
        h('div', { className: 'drc-embed-head' },
          h('span', { className: 'drc-embed-title' }, t.chip),
          h('button', {
            type: 'button', className: 'drc-btn', style: styles.button,
            onClick: () => setOpen(true),
          }, t.openSettings),
        ),
        turnNumber != null
          ? (!turnLoaded ? null : (turnCalls > 0
              ? h(React.Fragment, null,
                  h('div', { className: 'drc-embed-row', title: turnBasisTitle },
                    h('span', { className: 'drc-embed-label' }, t.turnFee),
                    turnHits > 0
                      ? h(React.Fragment, null,
                          h('span', null, `${t.official} ${money(turnOfficial)}`),
                          h('span', null, `${t.relay} ${money(turnRelay)}`),
                          turnDiff.word
                            ? h('span', { style: turnDiff.style }, `${turnDiff.word} ${turnDiff.text}${turnPct ? ` (${turnPct})` : ''}`)
                            : h('span', { className: 'drc-embed-detail' }, `${t.even} (0%)`),
                        )
                      : h('span', { className: 'drc-embed-detail' },
                          `${t.official} ${turnOfficial > 0 ? money(turnOfficial) : '—'} · ${t.relay} — · ${t.turnUnpriced}`),
                  ),
                  turnHits > 0 && turnCalls > turnHits
                    ? h('div', { className: 'drc-embed-detail' }, t.turnPartial.replace('{a}', String(turnHits)).replace('{b}', String(turnCalls)))
                    : null,
                  turnBasis
                    ? h('div', { className: 'drc-embed-detail', title: turnBasisTitle }, `${t.turnBasis}: ${turnBasis}`)
                    : null,
                )
              : h('div', { className: 'drc-embed-row' },
                  h('span', { className: 'drc-embed-label' }, t.turnFee),
                  h('span', { className: 'drc-embed-detail' }, t.turnNoData))))
          : (anyUsage
              ? h(React.Fragment, null,
                  h('div', { className: 'drc-embed-row' },
                    h('span', { className: 'drc-embed-label' }, t.session),
                    h('span', null, `${t.official} ${money(officialNow)}`),
                    h('span', null, `${t.relay} ${money(relayNow)}`),
                    diff.word
                      ? h('span', { style: diff.style }, `${diff.word} ${diff.text}${pct ? ` (${pct})` : ''}`)
                      : h('span', { className: 'drc-embed-detail' }, pricedNow > 0 ? `${t.even} (0%)` : t.unpriced),
                  ),
                  partial
                    ? h('div', { className: 'drc-embed-detail', title: t.atNotePartial.replace('{c}', String(atHits)) },
                        t.turnPartial.replace('{a}', String(atHits)).replace('{b}', String(scopedCalls)))
                    : null,
                )
              : h('div', { className: 'drc-embed-row' },
                  h('span', { className: 'drc-embed-label' }, t.session),
                  h('span', { className: 'drc-embed-detail' }, t.empty))),
        (error || stale || unpriced > 0 || (turnNumber != null && turnLoaded && turnCalls > 0 && turnHits === 0))
          ? h('div', { className: 'drc-embed-detail', style: { color: TOKEN.warn } },
              error ? `${t.error}: ${error}` : (unpriced > 0 ? t.unpriced : (stale ? t.stale : t.turnUnpriced)))
          : null,
      )

      const chip = h('button', {
        className: 'drc-chip',
        'aria-expanded': open,
        'aria-label': t.chip,
        title: `${t.chip} · ${usePeak ? t.peakNow : t.offPeakNow}`,
        style: styles.chip,
        onClick: () => setOpen((value) => !value),
      },
        h('span', null, t.chip),
        anyUsage
          ? h('span', { style: styles.muted },
              `${t.official} ${money(officialNow)} · ${t.relay} ${money(relayNow)} · `,
              diff.word
                ? h('span', { style: diff.style }, `${diff.word} ${diff.text}${pct ? ` (${pct})` : ''}`)
                : h('span', { style: styles.faint }, pricedNow > 0 ? `${t.even} (0%)` : t.unpriced),
              partial
                ? h('span', {
                    style: { ...styles.faint, marginLeft: '4px' },
                    title: t.atNotePartial.replace('{c}', String(atHits)),
                  }, `${atHits}/${scopedCalls}`)
                : null)
          : h('span', { style: styles.muted }, t.empty),
        totalComparable > 0
          ? h('span', {
              style: { ...styles.faint, marginLeft: '4px' },
              title: t.cumulativeNote.replace('{n}', String(maxSessions)),
            }, `· ${t.cumulativePrefix} `,
            cumulativeDiff.word
              ? h('span', { style: cumulativeDiff.style }, `${cumulativeDiff.word} ${cumulativeDiff.text}${cumulativePct ? ` (${cumulativePct})` : ''}`)
              : h('span', null, `${t.even} (0%)`))
          : null,
        h('span', { style: styles.faint }, open ? '▾' : '▸'),
        (error || stale || unpriced > 0)
          ? h('span', {
              style: { color: TOKEN.warn },
              title: error ? `${t.error}: ${error}` : (unpriced > 0 ? t.unpriced : t.stale),
            }, '⚠')
          : null,
      )

      const top = embedded ? embeddedSummary : chip

      if (!open) return h(React.Fragment, null, h('style', null, CSS), top)

      const models = data?.modelPrices ?? []
      const unpricedModels = models.filter((row) => row.source === 'none')
      const discountUnit = locale === 'en' ? 'off' : '折'
      const manualPrices = settings.manualPrices && typeof settings.manualPrices === 'object' ? settings.manualPrices : {}
      const modelByName = new Map(models.map((row) => [row.model, row]))
      const manualModels = [...new Set([...models.map((row) => row.model), ...Object.keys(manualPrices)])].sort()

      const costRows = [
        { label: t.session, entry },
        { label: t.today, entry: todayEntry },
        { label: `${t.total}${data?.since ? ` · ${data.since}~` : ''}`, entry: totalEntry },
      ]
      // 提示只按最宽的「累计」口径算,避免把今天/本会话重复计进去。
      const uncovered = Math.max(0, (totalEntry?.calls ?? 0) - (totalEntry?.atCalls ?? 0))
      const covered = totalEntry?.atCalls ?? 0

      const panel = h('div', { style: styles.backdrop, onClick: () => setOpen(false) },
        h('div', {
          role: 'dialog',
          'aria-label': t.chip,
          style: {
            ...styles.card,
            width: 'min(760px, calc(100vw - 32px))',
            maxHeight: 'min(70vh, 520px)',
            overflowY: 'auto',
            boxShadow: '0 8px 32px rgba(15,18,24,0.24)',
          },
          onClick: (event) => event.stopPropagation(),
        },
          error ? h('div', { style: { color: TOKEN.error } }, `${t.error}: ${error}`) : null,
          h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' } },
            h('span', null, t.chip),
            h('span', { style: styles.faint },
              `${usePeak ? t.peakNow : t.offPeakNow}${nextSwitch != null ? ` · ${nextSwitch} ${t.minutesShort}${t.nextSwitch}` : ''}`),
            h('button', { className: 'drc-btn', style: styles.button, onClick: () => setOpen(false) }, t.close),
          ),
          h('div', { className: 'drc-scroll' },
            h('table', { style: styles.table },
              h('thead', null, h('tr', null,
                h('th', { style: styles.thFirst }, ''),
                h('th', { style: styles.th, title: t.tipPeakPart }, t.colPeakPart),
                h('th', { style: styles.th, title: t.tipOffPart }, t.colOffPart),
                h('th', { style: styles.th, title: t.tipSum }, t.colSum),
                h('th', { style: styles.th, title: t.tipRelayAt }, t.colRelay),
                h('th', { style: styles.th, title: t.tipDiffAt }, t.colDiff),
              )),
              h('tbody', null,
                ...costRows.map(({ label, entry: row }) => h(EntryRow, { key: label, label, entry: row, t })),
              ),
            ),
          ),
          h(AtNote, { covered, uncovered, totalEntry, t }),
          h('div', { style: styles.faint },
            t.cumulativeNote.replace('{n}', String(maxSessions)),
            ` · ${t.retained.replace('{n}', String(retainedSessions)).replace('{max}', String(maxSessions))}`),
          entry
            ? h('div', { style: styles.faint },
                `${entry.calls ?? 0} ${t.callsUnit} · ${t.tokensIn} ${compact(entry.input)} · ${t.tokensCache} ${compact(entry.cacheRead)} · ${t.tokensOut} ${compact(entry.output)}`)
            : null,
          (unpriced > 0 || unpricedModels.length > 0)
            ? h('div', { style: { color: TOKEN.warn } },
                `⚠ ${unpricedModels.length ? unpricedModels.map((m) => m.model).join('、') : ''} ${t.unpriced}`)
            : null,
          h('hr', { style: styles.hr }),
          h('div', { style: styles.faint },
            `${t.priceSource}: ${data?.prices?.mode === 'new-api'
              ? `${t.newApiMode} · ${settings.newApiGroup ? `${t.groupSelected} ${settings.newApiGroup}` : t.groupPublic}`
              : `${t.legacyMode} · ${settings.priceSource === 'list' ? t.sourceList : t.sourcePlatform}`} · ${t.refreshed}: ${fetchedAt ? new Date(fetchedAt).toLocaleTimeString() : t.never}`,
            stale ? ` · ${t.stale}` : '',
            data?.prices?.error ? ` · ${String(data.prices.error)}` : ''),
          h('div', { style: styles.row },
            h('button', { className: 'drc-btn', style: styles.button, onClick: refresh, disabled: busy }, busy ? t.refreshing : t.refresh),
            h('span', { role: 'status', style: styles.muted }, note ?? ''),
            h('span', { style: styles.faint }, t.closeHint),
          ),
          models.length
            ? h('details', null,
                h('summary', { className: 'drc-summary', style: styles.muted }, t.detail),
                h('div', { className: 'drc-scroll' },
                  h('table', { style: styles.table },
                    h('thead', null, h('tr', null,
                      h('th', { style: styles.thFirst }, t.model),
                      h('th', { style: styles.th }, t.colOfficialPeak),
                      h('th', { style: styles.th }, t.listPrice),
                      h('th', { style: styles.th }, t.platformPrice),
                      h('th', { style: styles.th }, t.sourceLabel),
                    )),
                    h('tbody', null, models.map((row) => {
                      const listPrice = row.source === 'manual'
                        ? row.relay
                        : (row.list ?? (row.source === 'list' ? row.relay : null))
                      const platformPrice = row.source === 'manual'
                        ? null
                        : (row.platform ?? (row.source === 'platform' ? row.relay : null))
                      return h('tr', { key: row.model },
                        h('td', { style: styles.tdFirst }, row.model),
                        h('td', { style: styles.td }, `${row.officialPeak?.miss ?? '—'} / ${row.officialPeak?.out ?? '—'}`),
                        h('td', { style: styles.td }, `${listPrice?.input ?? '—'} / ${listPrice?.output ?? '—'}`),
                        h('td', { style: styles.td },
                          `${platformPrice?.input ?? '—'} / ${platformPrice?.output ?? '—'}${platformPrice?.discount ? ` (${platformPrice.discount}${discountUnit})` : ''}`),
                        h('td', { style: styles.td },
                          [sourceLabel(row.source, t), basisLabel(row.relayBasis, t)].filter(Boolean).join(' · ') || '—'),
                      )
                    })),
                  ),
                ),
              )
            : null,
          h('details', null,
            h('summary', { className: 'drc-summary', style: styles.muted }, t.settings),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' } },
              field(t.baseUrl, 'baseUrl', settings.baseUrl),
              field(t.relayProviders, 'relayProvidersText', (settings.relayProviders ?? []).join(',')),
              h('div', { style: styles.row },
                h('span', { style: { ...styles.muted, flex: '0 0 150px' } }, t.priceSourceLabel),
                h('select', {
                  className: 'drc-input',
                  style: styles.input,
                  value: settings.priceSource,
                  onChange: (event) => setDraft({ ...settings, priceSource: event.target.value }),
                },
                  h('option', { value: 'platform' }, t.sourcePlatform),
                  h('option', { value: 'list' }, t.sourceList),
                ),
              ),
              h('div', { style: styles.row },
                h('span', { style: { ...styles.muted, flex: '0 0 150px' } }, t.newApiGroup),
                h('select', {
                  className: 'drc-input',
                  style: styles.input,
                  value: settings.newApiGroup ?? '',
                  onChange: (event) => setDraft({ ...settings, newApiGroup: event.target.value }),
                },
                  h('option', { value: '' }, t.groupPublic),
                  ...(data?.prices?.newApi?.groups ?? []).map((group) => h('option', { key: group.name, value: group.name },
                    `${group.name} ×${group.ratio}${group.label ? ` · ${group.label}` : ''}`)),
                  settings.newApiGroup && !(data?.prices?.newApi?.groups ?? []).some((group) => group.name === settings.newApiGroup)
                    ? h('option', { value: settings.newApiGroup }, settings.newApiGroup)
                    : null,
                ),
              ),
              field(t.newApiRate, 'newApiExchangeRate', settings.newApiExchangeRate ?? '',
                { type: 'number', step: 'any', min: '0', placeholder: 'auto' }),
              field(t.refreshMinutes, 'refreshMinutes', String(settings.refreshMinutes ?? 30)),
              field(t.holidays, 'holidaysText', (settings.holidays ?? []).join(','),
                parseDates(settings.holidaysText ?? '').invalid.length
                  ? { 'aria-invalid': true, style: { ...styles.input, borderColor: TOKEN.error } }
                  : {}),
              h('div', { style: { ...styles.faint, marginTop: '4px' } }, t.manualTitle),
              h('div', { style: styles.faint }, t.manualHint),
              h('div', { className: 'drc-scroll' },
                h('div', { style: { minWidth: '620px', display: 'flex', flexDirection: 'column', gap: '4px' } },
                  h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(150px,1.6fr) repeat(4,minmax(68px,1fr)) 76px', gap: '4px', color: TOKEN.label2 } },
                    h('span', null, t.model),
                    h('span', null, t.tokenInput),
                    h('span', null, t.tokenCacheRead),
                    h('span', null, t.tokenCacheWrite),
                    h('span', null, t.tokenOutput),
                    h('span', null, ''),
                  ),
                  ...manualModels.map((model) => {
                    const row = modelByName.get(model)
                    const manual = manualPrices[model]
                    const fallback = row?.relay ?? {}
                    const valueOf = (field) => manual?.[field] ?? fallback?.[field] ?? ''
                    const update = (field) => (event) => {
                      const base = manual
                        ? { ...manual }
                        : {
                            input: fallback?.input ?? '',
                            cached: fallback?.cached ?? '',
                            cachedWrite: fallback?.cachedWrite ?? '',
                            output: fallback?.output ?? '',
                          }
                      setDraft({ ...settings, manualPrices: { ...manualPrices, [model]: { ...base, [field]: event.target.value } } })
                    }
                    const input = (field) => h('input', {
                      className: 'drc-input',
                      style: { ...styles.input, minWidth: '0', width: '100%', flex: '1 1 auto' },
                      type: 'number', step: 'any', min: '0',
                      value: valueOf(field),
                      onChange: update(field),
                    })
                    return h('div', { key: model, style: { display: 'grid', gridTemplateColumns: 'minmax(150px,1.6fr) repeat(4,minmax(68px,1fr)) 76px', gap: '4px', alignItems: 'center' } },
                      h('span', { style: { ...styles.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: model },
                        `${model}${manual ? ` · ${t.sourceManual}` : ''}`),
                      input('input'), input('cached'), input('cachedWrite'), input('output'),
                      h('button', {
                        className: 'drc-btn',
                        style: { ...styles.button, padding: '2px 6px' },
                        disabled: !manual || busy,
                        onClick: () => {
                          const next = { ...manualPrices }
                          delete next[model]
                          setDraft({ ...settings, manualPrices: next })
                        },
                      }, t.removeManual),
                    )
                  }),
                ),
              ),
              h('div', { style: styles.row },
                h('input', {
                  className: 'drc-input',
                  style: { ...styles.input, flex: '0 1 220px' },
                  value: newModel,
                  placeholder: t.manualModel,
                  onChange: (event) => setNewModel(event.target.value),
                }),
                h('button', {
                  className: 'drc-btn',
                  style: styles.button,
                  disabled: !newModel.trim() || busy,
                  onClick: () => {
                    const name = newModel.trim()
                    if (!name) return
                    const next = { ...manualPrices }
                    if (!next[name]) next[name] = { input: '', cached: '', cachedWrite: '', output: '' }
                    setDraft({ ...settings, manualPrices: next })
                    setNewModel('')
                  },
                }, t.addManual),
              ),
              h('div', { style: styles.row },
                h('button', { className: 'drc-btn', style: styles.button, onClick: save, disabled: busy }, t.save),
                draft ? h('button', { className: 'drc-btn', style: styles.button, onClick: () => setDraft(null), disabled: busy }, t.discard) : null,
                h('span', { role: 'status', style: styles.muted }, note ?? ''),
              ),
            ),
          ),
        ),
      )

      return h(React.Fragment, null, h('style', null, CSS), top, ReactDOM.createPortal(panel, document.body))
    }

    /**
     * 官方两个用量弹层都没有插件槽位：
     * - 回合后的「本轮用量」用 [data-turn-usage-details] 识别，轮次从展开的
     *   [data-turn-tail] 读取，避免把上一轮的费用挂到这一轮；
     * - 输入框下方的「总共用量」用 [data-session-stats-usage] 识别，不取轮次，
     *   也不请求 /turn。
     * 两种都把费用区块 portal 进同一个 dialog。
     */
    function EmbedHost(props) {
      const ctx = props.ctx
      const [host, setHost] = React.useState(null)

      React.useEffect(() => {
        let frame = 0
        const scan = () => {
          const turnDetails = document.querySelector('[data-turn-usage-details]')
          const sessionDetails = document.querySelector('[data-session-stats-usage]')
          const details = turnDetails ?? sessionDetails
          const dialog = details?.closest('[role="dialog"]') ?? null
          if (!dialog || !details?.parentNode) {
            // Keep the last host mounted: clicking inside the settings panel is outside the
            // official dialog and closes it, but must not unmount this panel mid-interaction.
            return
          }
          let turn = null
          if (turnDetails !== null) {
            for (const button of document.querySelectorAll('[data-turn-tail] button[aria-haspopup="dialog"][aria-expanded="true"]')) {
              const tail = button.closest('[data-turn-tail]')
              const value = Number(tail?.getAttribute('data-turn-tail'))
              if (Number.isFinite(value)) { turn = value; break }
            }
            if (turn === null) return
          }
          const mode = turnDetails !== null ? 'turn' : 'session'
          let container = dialog.querySelector('[data-drc-embed-host]')
          if (container === null) {
            container = document.createElement('div')
            container.setAttribute('data-drc-embed-host', '')
            details.parentNode.insertBefore(container, details.nextSibling)
          }
          setHost((prev) => (
            prev !== null && prev.container === container && prev.turn === turn && prev.mode === mode
              ? prev
              : { container, turn, mode }
          ))
        }
        const schedule = () => {
          if (frame) return
          frame = requestAnimationFrame(() => { frame = 0; scan() })
        }
        const observer = new MutationObserver(schedule)
        observer.observe(document.body, { childList: true, subtree: true })
        schedule()
        return () => {
          observer.disconnect()
          if (frame) cancelAnimationFrame(frame)
          document.querySelectorAll('[data-drc-embed-host]').forEach((node) => node.remove())
        }
      }, [])

      if (host === null) return null
      return ReactDOM.createPortal(
        h(Boundary, { locale: readLocale(ctx) },
          h(Widget, {
            ...props,
            ctx,
            embedded: true,
            turn: host.mode === 'turn' ? host.turn : null,
            key: `${host.mode}:${host.turn ?? ''}`
          })),
        host.container,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('relay-compare', 'zh', DICT.zh), 'relay-compare: zh dict')
        ctx.effect(() => ctx.locale.register('relay-compare', 'en', DICT.en), 'relay-compare: en dict')
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'relay-compare',
          order: 6,
        }, (props) => h(Boundary, { locale: readLocale(ctx) }, h(EmbedHost, { ...props, ctx }))))
      },
    }
  },
})
