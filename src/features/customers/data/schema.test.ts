import type { Subscription } from '@shared/index'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CRON } from '@/features/subscriptions/data/schema'
import {
  buildSubscriptionInput,
  computeExpireAt,
  customerFormSchema,
  emptyCustomerForm,
  formatTrafficTotalGb,
  GB,
  randomDailyCronExpr,
  resolveAutoTrafficGb,
  resolveProviderName,
  subscriptionFieldsFrom,
  toCustomerForm,
  toCustomerInput,
} from './schema'

const base = emptyCustomerForm()

/** 构造一条订阅行（测试用） */
function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 7,
    name: 'sub-a',
    url: 'https://a.example/sub',
    customerId: 3,
    poolId: 5,
    // 2026-12-17 起输出 schema 的 email 为 string | null（不再 optional），
    // 夹具必须显式给默认值，否则 Partial 展开后 undefined 不满足类型
    email: 'sub@example.com',
    trafficUsed: 1024,
    trafficTotal: 50 * GB,
    expireAt: Date.UTC(2027, 0, 1),
    cronExpr: '0 */6 * * *',
    userAgent: 'clash.meta',
    headers: '{"Authorization":"Bearer x"}',
    skipTlsVerify: true,
    proxyUrl: 'http://127.0.0.1:7890',
    enabled: false,
    lastRunAt: null,
    nextRunAt: null,
    syncStatus: 'idle',
    lastError: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

describe('toCustomerInput', () => {
  it('把下拉「不设置」哨兵值 "0" 归一为 null（修复 "Too small: expected number to be >0"）', () => {
    const input = toCustomerInput({
      ...base,
      name: 'test',
      poolId: '0',
      plan: '0',
    })
    expect(input.poolId).toBeNull()
    expect(input.planId).toBeNull()
    expect(input.planTier).toBeNull()
  })

  it('空字符串同样归一为 null', () => {
    const input = toCustomerInput({ ...base, poolId: '', plan: '' })
    expect(input.poolId).toBeNull()
    expect(input.planId).toBeNull()
    expect(input.planTier).toBeNull()
  })

  it('真实 id 正常转为数字', () => {
    const input = toCustomerInput({ ...base, poolId: '3', plan: '12:monthly' })
    expect(input.poolId).toBe(3)
    expect(input.planId).toBe(12)
  })

  it('套餐组合值解析出档位（月付/季付/半年/年付）', () => {
    expect(toCustomerInput({ ...base, plan: '12:monthly' }).planTier).toBe(
      'monthly'
    )
    expect(toCustomerInput({ ...base, plan: '12:quarterly' }).planTier).toBe(
      'quarterly'
    )
    expect(toCustomerInput({ ...base, plan: '12:semiannual' }).planTier).toBe(
      'semiannual'
    )
    expect(toCustomerInput({ ...base, plan: '12:yearly' }).planTier).toBe(
      'yearly'
    )
  })

  it('套餐组合值缺档位或档位非法时 planTier 为 null，planId 仍保留', () => {
    const noTier = toCustomerInput({ ...base, plan: '12:' })
    expect(noTier.planId).toBe(12)
    expect(noTier.planTier).toBeNull()
    const badTier = toCustomerInput({ ...base, plan: '12:weekly' })
    expect(badTier.planId).toBe(12)
    expect(badTier.planTier).toBeNull()
  })

  it('月流量：留空为 null，填写值换算为字节', () => {
    expect(
      toCustomerInput({ ...base, trafficMonthlyGb: '' }).trafficTotal
    ).toBeNull()
    expect(
      toCustomerInput({ ...base, trafficMonthlyGb: '50' }).trafficTotal
    ).toBe(50 * GB)
  })

  it('手动流量上限：留空为 null，填写值换算为字节', () => {
    expect(
      toCustomerInput({ ...base, trafficManualCapGb: '' }).trafficManualCap
    ).toBeNull()
    expect(
      toCustomerInput({ ...base, trafficManualCapGb: '20' }).trafficManualCap
    ).toBe(20 * GB)
  })

  // TASK-041 注：本用例断言的是 `toCustomerInput` 这个**纯函数映射**的独立契约，
  // 与 UI 校验无关 —— 到期时间自 TASK-041 起改为必填后，**表单路径不再产生 `null`**
  // （打开历史 null 客户或直接新建时，保存会先被字段级 refine 拦住），
  // 故 `null → null` 这条分支**不再由表单触达**，仅作**防御性映射**保留。
  // 请勿因「必填了就没人传 null」而删除本用例：它锁定的是映射函数自身的行为。
  it('到期时间：Date 转 epoch 毫秒，null 保持 null', () => {
    const date = new Date('2026-10-14T00:00:00Z')
    expect(toCustomerInput({ ...base, expireAt: date }).expireAt).toBe(
      date.getTime()
    )
    expect(toCustomerInput({ ...base, expireAt: null }).expireAt).toBeNull()
  })

  it('购买时间：Date 转 epoch 毫秒，null 保持 null', () => {
    const date = new Date('2026-09-14T00:00:00Z')
    expect(toCustomerInput({ ...base, purchasedAt: date }).purchasedAt).toBe(
      date.getTime()
    )
    expect(
      toCustomerInput({ ...base, purchasedAt: null }).purchasedAt
    ).toBeNull()
  })

  it('订阅链接：去空白，空串归一为 null', () => {
    expect(
      toCustomerInput({ ...base, subscriptionUrl: '' }).subscriptionUrl
    ).toBeNull()
    expect(
      toCustomerInput({ ...base, subscriptionUrl: '  https://a.com  ' })
        .subscriptionUrl
    ).toBe('https://a.com')
  })

  it('订阅到期时间：Date 转 epoch 毫秒，null 保持 null', () => {
    const date = new Date('2027-01-01T00:00:00Z')
    expect(
      toCustomerInput({ ...base, subscriptionExpireAt: date })
        .subscriptionExpireAt
    ).toBe(date.getTime())
    expect(
      toCustomerInput({ ...base, subscriptionExpireAt: null })
        .subscriptionExpireAt
    ).toBeNull()
  })
})

describe('computeExpireAt', () => {
  it('购买时间 + 档位天数', () => {
    const purchased = new Date('2026-10-10T00:00:00Z')
    const expire = computeExpireAt(purchased, 30)
    expect(expire?.getTime()).toBe(purchased.getTime() + 30 * 86_400_000)
  })

  it('缺购买时间或天数时返回 null（退回手动选择）', () => {
    expect(computeExpireAt(null, 30)).toBeNull()
    expect(computeExpireAt(new Date(), null)).toBeNull()
    expect(computeExpireAt(new Date(), undefined)).toBeNull()
  })
})

describe('resolveAutoTrafficGb', () => {
  it('无套餐月流量时返回空串（调用方保留已存/已填值）', () => {
    expect(resolveAutoTrafficGb(null)).toBe('')
    expect(resolveAutoTrafficGb(undefined)).toBe('')
    expect(resolveAutoTrafficGb(0)).toBe('')
  })

  it('有套餐月流量时取套餐值（始终跟随的唯一来源）', () => {
    expect(resolveAutoTrafficGb(100 * GB)).toBe('100')
  })

  it('GB 换算保留两位小数（与 toCustomerForm 同口径）', () => {
    expect(resolveAutoTrafficGb(Math.round(1.5 * GB))).toBe('1.5')
    expect(resolveAutoTrafficGb(Math.round(2.25 * GB))).toBe('2.25')
    expect(resolveAutoTrafficGb(Math.round(0.5 * GB))).toBe('0.5')
  })
})

describe('toCustomerForm', () => {
  it('服务端 null 的关联 id 回显为空字符串', () => {
    const form = toCustomerForm({
      id: 1,
      name: 'test',
      email: null,
      poolId: null,
      planId: null,
      planTier: null,
      status: 'active',
      expireAt: null,
      purchasedAt: null,
      trafficUsed: 0,
      trafficTotal: null,
      trafficManualCap: null,
      subscriptionUrl: null,
      subscriptionExpireAt: null,
      remark: null,
      createdAt: 0,
      updatedAt: 0,
    })
    expect(form.poolId).toBe('')
    expect(form.plan).toBe('')
  })

  it('planId + planTier 回显为组合值 "id:tier"', () => {
    const form = toCustomerForm({
      id: 1,
      name: 'test',
      email: null,
      poolId: null,
      planId: 12,
      planTier: 'yearly',
      status: 'active',
      expireAt: null,
      purchasedAt: null,
      trafficUsed: 0,
      trafficTotal: null,
      trafficManualCap: null,
      subscriptionUrl: null,
      subscriptionExpireAt: null,
      remark: null,
      createdAt: 0,
      updatedAt: 0,
    })
    expect(form.plan).toBe('12:yearly')
  })

  it('老客户有 planId 无 planTier 时回显为 "id:"', () => {
    const form = toCustomerForm({
      id: 1,
      name: 'test',
      email: null,
      poolId: null,
      planId: 12,
      planTier: null,
      status: 'active',
      expireAt: null,
      purchasedAt: null,
      trafficUsed: 0,
      trafficTotal: null,
      trafficManualCap: null,
      subscriptionUrl: null,
      subscriptionExpireAt: null,
      remark: null,
      createdAt: 0,
      updatedAt: 0,
    })
    expect(form.plan).toBe('12:')
  })

  it('字节月流量回显为 GB 字符串', () => {
    const form = toCustomerForm({
      id: 1,
      name: 'test',
      email: null,
      poolId: null,
      planId: null,
      planTier: null,
      status: 'active',
      expireAt: null,
      purchasedAt: null,
      trafficUsed: 0,
      trafficTotal: 50 * GB,
      trafficManualCap: null,
      subscriptionUrl: null,
      subscriptionExpireAt: null,
      remark: null,
      createdAt: 0,
      updatedAt: 0,
    })
    expect(form.trafficMonthlyGb).toBe('50')
  })

  it('购买时间/手动上限/订阅链接/订阅到期时间回显', () => {
    const purchased = new Date('2026-09-14T00:00:00Z')
    const subExpire = new Date('2027-01-01T00:00:00Z')
    const form = toCustomerForm({
      id: 1,
      name: 'test',
      email: null,
      poolId: null,
      planId: null,
      planTier: null,
      status: 'active',
      expireAt: null,
      purchasedAt: purchased.getTime(),
      trafficUsed: 0,
      trafficTotal: null,
      trafficManualCap: 20 * GB,
      subscriptionUrl:
        'https://sub.example.com/api/v1/client/subscribe?token=abc',
      subscriptionExpireAt: subExpire.getTime(),
      remark: null,
      createdAt: 0,
      updatedAt: 0,
    })
    expect(form.purchasedAt?.getTime()).toBe(purchased.getTime())
    expect(form.trafficManualCapGb).toBe('20')
    expect(form.subscriptionUrl).toBe(
      'https://sub.example.com/api/v1/client/subscribe?token=abc'
    )
    expect(form.subscriptionExpireAt?.getTime()).toBe(subExpire.getTime())
  })
})

describe('subscriptionFieldsFrom', () => {
  it('订阅各配置字段映射到表单（含 GB 换算与 Date）', () => {
    const fields = subscriptionFieldsFrom(makeSub())
    expect(fields.subscriptionName).toBe('sub-a')
    expect(fields.subscriptionCronExpr).toBe('0 */6 * * *')
    expect(fields.subscriptionUserAgent).toBe('clash.meta')
    expect(fields.subscriptionHeaders).toBe('{"Authorization":"Bearer x"}')
    expect(fields.subscriptionProxyUrl).toBe('http://127.0.0.1:7890')
    expect(fields.subscriptionSkipTlsVerify).toBe(true)
    expect(fields.subscriptionEnabled).toBe(false)
    expect(fields.subscriptionTrafficTotalGb).toBe('50')
    expect(fields.subscriptionExpireAt?.getTime()).toBe(Date.UTC(2027, 0, 1))
  })

  it('null 字段回退为表单空值/默认', () => {
    const fields = subscriptionFieldsFrom(
      makeSub({
        name: null,
        userAgent: null,
        headers: null,
        proxyUrl: null,
        trafficTotal: null,
        expireAt: null,
      })
    )
    expect(fields.subscriptionName).toBe('')
    expect(fields.subscriptionUserAgent).toBe('')
    expect(fields.subscriptionHeaders).toBe('')
    expect(fields.subscriptionProxyUrl).toBe('')
    expect(fields.subscriptionTrafficTotalGb).toBe('')
    expect(fields.subscriptionExpireAt).toBeNull()
  })
})

describe('resolveProviderName', () => {
  const pools = [
    { id: 5, name: '机场A' },
    { id: 9, name: '机场B' },
  ]

  it('下拉值解析为供应商名称', () => {
    expect(resolveProviderName('5', pools)).toBe('机场A')
    expect(resolveProviderName('9', pools)).toBe('机场B')
  })

  it('哨兵 "0"/空串/未匹配返回 null', () => {
    expect(resolveProviderName('0', pools)).toBeNull()
    expect(resolveProviderName('', pools)).toBeNull()
    expect(resolveProviderName('99', pools)).toBeNull()
  })
})

describe('buildSubscriptionInput', () => {
  const customer = { id: 3, name: 'cust-a', poolId: 5 }

  it('名称留空且无供应商名时取客户名称，customerId 固定为当前客户', () => {
    const input = buildSubscriptionInput(
      { ...base, subscriptionUrl: ' https://a.example/sub ' },
      customer
    )
    expect(input.name).toBe('cust-a')
    expect(input.url).toBe('https://a.example/sub')
    expect(input.customerId).toBe(3)
  })

  it('名称优先级：订阅名称 → 供应商名 → 客户名称', () => {
    // 显式填写（去空白）优先，不拉取供应商名
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u', subscriptionName: ' 自定义订阅 ' },
        customer,
        null,
        '机场A'
      ).name
    ).toBe('自定义订阅')
    // 留空时默认拉取供应商名
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        customer,
        null,
        '机场A'
      ).name
    ).toBe('机场A')
    // 供应商名为空白 / null / 未传时回落客户名称
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        customer,
        null,
        '   '
      ).name
    ).toBe('cust-a')
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        customer,
        null,
        null
      ).name
    ).toBe('cust-a')
  })

  it('同步周期留空回落默认 cron', () => {
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u', subscriptionCronExpr: '  ' },
        customer
      ).cronExpr
    ).toBe('0 */6 * * *')
  })

  it('可空文本字段空串归一为 null', () => {
    const input = buildSubscriptionInput(
      { ...base, subscriptionUrl: 'u' },
      customer
    )
    expect(input.userAgent).toBeNull()
    expect(input.headers).toBeNull()
    expect(input.proxyUrl).toBeNull()
  })

  it('所属供应商跟随客户供应商；客户未设供应商时保留匹配订阅原供应商', () => {
    // 客户有供应商 → 所属供应商取客户供应商
    expect(
      buildSubscriptionInput({ ...base, subscriptionUrl: 'u' }, customer).poolId
    ).toBe(5)
    // 客户无供应商 + 匹配订阅原有池 → 保留，避免误清
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        { id: 3, name: 'x', poolId: null },
        makeSub({ poolId: 9 })
      ).poolId
    ).toBe(9)
    // 客户无供应商且无匹配订阅 → null
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        { id: 3, name: 'x', poolId: null }
      ).poolId
    ).toBeNull()
  })

  it('trafficUsed 透传匹配订阅原值（不覆盖同步引擎数据）', () => {
    const input = buildSubscriptionInput(
      { ...base, subscriptionUrl: 'u' },
      customer,
      makeSub({ trafficUsed: 2048 })
    )
    expect(input.trafficUsed).toBe(2048)
  })

  it('邮箱标识取客户邮箱；客户未填时保留匹配订阅原邮箱，两者都无则为 null', () => {
    // 客户有邮箱 → 订阅邮箱取客户邮箱
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        { id: 3, name: 'x', poolId: null, email: 'a@example.com' }
      ).email
    ).toBe('a@example.com')
    // 客户未填邮箱 + 匹配订阅原有邮箱 → 保留，避免误清
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        { id: 3, name: 'x', poolId: null, email: null },
        makeSub({ email: 'keep@example.com' })
      ).email
    ).toBe('keep@example.com')
    // 客户未填邮箱且无匹配订阅 → 省略键（email 已是创建必填 string，不再产 null；
    // 表单的条件必填已拦下「有链接无邮箱」，此分支不再由表单触达）
    expect(
      buildSubscriptionInput(
        { ...base, subscriptionUrl: 'u' },
        { id: 3, name: 'x', poolId: null }
      ).email
    ).toBeUndefined()
  })

  it('流量上限 GB → 字节；到期时间 Date → epoch ms', () => {
    const expire = new Date('2027-01-01T00:00:00Z')
    const input = buildSubscriptionInput(
      {
        ...base,
        subscriptionUrl: 'u',
        subscriptionTrafficTotalGb: '30',
        subscriptionExpireAt: expire,
      },
      customer
    )
    expect(input.trafficTotal).toBe(30 * GB)
    expect(input.expireAt).toBe(expire.getTime())
  })
})

describe('randomDailyCronExpr', () => {
  const DAILY_CRON = /^(\d{1,2}) (\d{1,2}) \* \* \*$/

  it('生成「分 时 * * *」五段表达式，段值在合法范围', () => {
    for (let i = 0; i < 300; i++) {
      const expr = randomDailyCronExpr()
      const matched = DAILY_CRON.exec(expr)
      expect(matched, `非法表达式：${expr}`).not.toBeNull()
      const minute = Number(matched![1])
      const hour = Number(matched![2])
      expect(minute).toBeGreaterThanOrEqual(0)
      expect(minute).toBeLessThanOrEqual(59)
      expect(hour).toBeGreaterThanOrEqual(0)
      expect(hour).toBeLessThanOrEqual(23)
      // 日/月/周三段恒为 *（每天执行）
      expect(expr.endsWith('* * *')).toBe(true)
    }
  })

  it('随机性：300 次采样覆盖足够多的小时/分钟组合，且不会等于默认每 6 小时表达式', () => {
    const hours = new Set<number>()
    const minutes = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const expr = randomDailyCronExpr()
      expect(expr).not.toBe(DEFAULT_CRON)
      const [, m, h] = DAILY_CRON.exec(expr)!
      hours.add(Number(h))
      minutes.add(Number(m))
    }
    // 均匀随机的合理下界：24 个小时至少出现一半以上，60 个分钟至少 1/4
    expect(hours.size).toBeGreaterThanOrEqual(12)
    expect(minutes.size).toBeGreaterThanOrEqual(15)
  })
})

describe('emptyCustomerForm 同步周期预填（TASK-020）', () => {
  it('新建客户预填「每天随机时间」而非固定每 6 小时', () => {
    // 每次调用都是一次新随机：约束形态（每日 cron）而非具体值
    for (let i = 0; i < 10; i++) {
      expect(emptyCustomerForm().subscriptionCronExpr).toMatch(
        /^(\d{1,2}) (\d{1,2}) \* \* \*$/
      )
    }
  })
})

describe('customerFormSchema.expireAt 必填（TASK-041，AC-1）', () => {
  it('expireAt 为 null 时被拒，且提示文案为「请选择到期时间」', () => {
    const result = customerFormSchema.safeParse({
      ...emptyCustomerForm(),
      name: '新客户',
      expireAt: null,
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('请选择到期时间')
  })

  it('expireAt 为合法 Date 时通过校验', () => {
    const expire = new Date('2027-01-01T00:00:00Z')
    const result = customerFormSchema.safeParse({
      ...emptyCustomerForm(),
      name: '新客户',
      expireAt: expire,
    })
    expect(result.success).toBe(true)
    expect(result.data?.expireAt?.getTime()).toBe(expire.getTime())
  })

  it('新建默认表单处于「无效初值」——未选到期时间即不可提交', () => {
    // 刻意代价 L1 的下界：初值仍是 `null`（类型诚实），而不是被悄悄填成某个日期
    expect(emptyCustomerForm().expireAt).toBeNull()
    expect(
      customerFormSchema.safeParse({
        ...emptyCustomerForm(),
        name: '新客户',
      }).success
    ).toBe(false)
  })

  it('过期时间（过去时刻）仍合法 —— 必填只约束非空，不要求晚于今天', () => {
    const past = new Date('2020-01-01T00:00:00Z')
    expect(
      customerFormSchema.safeParse({
        ...emptyCustomerForm(),
        name: '老客户',
        expireAt: past,
      }).success
    ).toBe(true)
  })

  it('其余可空日期字段未被波及：purchasedAt / subscriptionExpireAt 仍可为 null', () => {
    const result = customerFormSchema.safeParse({
      ...emptyCustomerForm(),
      name: '新客户',
      expireAt: new Date('2027-01-01T00:00:00Z'),
      purchasedAt: null,
      subscriptionExpireAt: null,
    })
    expect(result.success).toBe(true)
    expect(result.data?.purchasedAt).toBeNull()
  })
})

describe('customerFormSchema.email 条件必填（2026-12-17 人类裁决）', () => {
  const validBase = {
    ...emptyCustomerForm(),
    name: '新客户',
    expireAt: new Date('2027-01-01T00:00:00Z'),
  }

  it('填了订阅链接但邮箱为空串/纯空白 → 拒绝，提示挂在 email 字段', () => {
    // 空串命中 emptyOrEmail 的 z.literal('')，由对象级 superRefine 给出条件必填提示
    const empty = customerFormSchema.safeParse({
      ...validBase,
      subscriptionUrl: 'https://a.example/sub',
      email: '',
    })
    expect(empty.success).toBe(false)
    expect(
      empty.error?.issues.find((i) => i.path.includes('email'))?.message
    ).toBe('填写订阅链接时必须同时填写邮箱')
    // 纯空白不是合法邮箱，union 先报格式错误（同样被拒、同样挂在 email 字段）
    const blank = customerFormSchema.safeParse({
      ...validBase,
      subscriptionUrl: 'https://a.example/sub',
      email: '   ',
    })
    expect(blank.success).toBe(false)
    expect(
      blank.error?.issues.find((i) => i.path.includes('email'))?.message
    ).toBe('邮箱格式不正确')
  })

  it('填了订阅链接且邮箱合法 → 通过', () => {
    expect(
      customerFormSchema.safeParse({
        ...validBase,
        subscriptionUrl: 'https://a.example/sub',
        email: 'a@example.com',
      }).success
    ).toBe(true)
  })

  it('无订阅链接（仅注册态）邮箱可留空；纯空白链接不算「填了」', () => {
    expect(
      customerFormSchema.safeParse({ ...validBase, email: '' }).success
    ).toBe(true)
    expect(
      customerFormSchema.safeParse({
        ...validBase,
        subscriptionUrl: '   ',
        email: '',
      }).success
    ).toBe(true)
  })

  it('邮箱格式校验不受条件必填影响：非法邮箱仍报格式错误', () => {
    const result = customerFormSchema.safeParse({
      ...validBase,
      subscriptionUrl: 'https://a.example/sub',
      email: 'not-an-email',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('邮箱格式不正确')
  })
})

describe('formatTrafficTotalGb（TASK-022）', () => {
  it('null/undefined → 空串（表单留空 = 不限）', () => {
    expect(formatTrafficTotalGb(null)).toBe('')
    expect(formatTrafficTotalGb(undefined)).toBe('')
  })

  it('0 → "0"（订阅侧 0 字节是真实值，不当成无来源）', () => {
    expect(formatTrafficTotalGb(0)).toBe('0')
  })

  it('字节 → GB：整数、两位小数、舍去尾随零', () => {
    expect(formatTrafficTotalGb(10 * GB)).toBe('10')
    expect(formatTrafficTotalGb(1.54 * GB)).toBe('1.54')
    expect(formatTrafficTotalGb(2.5 * GB)).toBe('2.5')
    expect(formatTrafficTotalGb(Math.round(2.567 * GB))).toBe('2.57')
  })

  it('subscriptionFieldsFrom 的流量上限与本函数同口径（复用实证）', () => {
    expect(
      subscriptionFieldsFrom(makeSub({ trafficTotal: 1.54 * GB }))
        .subscriptionTrafficTotalGb
    ).toBe('1.54')
    expect(
      subscriptionFieldsFrom(makeSub({ trafficTotal: null }))
        .subscriptionTrafficTotalGb
    ).toBe('')
  })
})
