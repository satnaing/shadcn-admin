/**
 * 邮箱绑定「强绑定」规则的独立验证脚本（TASK-052，TASK-053 重写迁移相关场景）。
 *
 * 用法：
 *   pnpm --filter server email-binding-check
 *
 * **为什么单独写脚本**：本次改动的核心语义（旧邮箱记录「跟不跟着客户走」）**只在服务端**
 * 判定，前端测试（`customers-action-dialog.test.tsx`）只能锁住调用序列，锁不住落库结果；
 * 而 routes 层此前**没有任何自动化测试基建**（TASK-052 Known Issue #4 长期挂账）。
 * 本脚本用临时库直接驱动真实路由处理器，把下列规则变成可重复执行的断言。
 *
 * 验证的规则（与 `docs/technical/api-contract.md` 的语义表逐条对应）：
 *   ① 换邮箱 + 换链接：新邮箱落在新订阅上，旧邮箱记录**原样保留**指向旧订阅（读出来是「未分配」）
 *      —— TASK-053 删除 previousEmail 迁移机制，旧记录不再被改名迁走；
 *   ② 只换邮箱不换链接（同一订阅出现第二个邮箱）→ **409 拒绝**，两边记录都不动；
 *   ③ 本次未落订阅（subscriptionId: null）→ 不 upsert，旧记录原样保留；
 *   ④ 链接重置（邮箱不变）→ 同键改绑到新订阅，不新增行；
 *   ⑤ 客户邮箱唯一性按「供应商」维度：同供应商撞他人邮箱 409，跨供应商放行；
 *   ⑥ 邮箱管理列表只承载「仅注册」与「到期回落（超 24h）」，其余归订阅管理（归属派生）；
 *   ⑦ 客户到期自动归档：删客户行、订阅转未分配、三要素绑定不变；
 *   ⑧ 邮箱大小写变体（`a@x.com` → `A@X.COM`）不绕过唯一性：同一订阅只改绑、不新增行
 *      （TASK-053 R1：守卫用 lower() 比较，upsert 定位必须用同一口径）；
 *   ⑨ `/email-bindings` 的 CRUD 写入（PATCH / POST）同样按 trim + lower 判重：
 *      同供应商下的大小写变体 409、跨供应商仍放行（TASK-054：唯一索引区分大小写，
 *      必须由 `beforeWrite` 兜住，邮箱管理页「编辑」保存正走这条路径）。
 *   ⑩ 判重以「本次改动后的身份是否变化」为准：PATCH 只改 `poolId` 挪进别人的格子仍 409（N1）；
 *      存量重复行只改 `remark` 等非身份字段则放行，不再恒 409（N2）；
 *   ⑪ 客户到期后的双时钟流转：客户到期只看业务周期 `customers.expire_at`——
 *      到期 + 订阅链接未到期 ⇒ 归档后订阅只留订阅管理；
 *      到期 + 订阅链接也到期 ⇒ 回落邮箱管理且订阅管理不再显示；
 *      未到期 + 订阅链接到期 ⇒ 不归档（不被订阅时钟误导）；
 *      另覆盖 expire_at 为 NULL、24h 宽限期内、同客户多订阅混合到期与续费回流边界；
 *   ⑫ 订阅 email 创建必填（人类裁决 2026-12-17）：POST 缺失/null/空串/非法 → 400，
 *      PATCH 经 .partial() 可省略但禁止清空成 null/空串（场景 17）。
 *
 * 隔离：库文件位于 `AI_DATA_DIR ?? E:/AiData` 下的临时目录，**不触碰** `server/data/app.db`；
 * 目录末尾打印、**不自动删**（供人工复查，与 `restore-apply-check.ts` 一致）。
 */

import { mkdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = process.env.AI_DATA_DIR ?? 'E:/AiData'
const WORK = join(ROOT, `task052-email-binding-check-${Date.now()}`)
const DB_PATH = join(WORK, 'data', 'app.db')
mkdirSync(dirname(DB_PATH), { recursive: true })

// 必须在动态 import 项目模块**之前**设置：`db/index.ts` 在模块求值期读取 DATABASE_URL，
// 且 `env.ts` 的 loadDotEnv 只填补**未设置**的键（不全量覆盖），故此处设置可生效。
process.env.DATABASE_URL = DB_PATH
process.env.RESTORE_AUTO_EXIT = 'false'

const here = dirname(fileURLToPath(import.meta.url))
const migrationsFolder = resolve(here, '..', 'drizzle')

let passed = 0
let failed = 0

function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.error(`  ✗ ${name}${detail === undefined ? '' : ` → ${JSON.stringify(detail)}`}`)
  }
}

async function main() {
  const { db, sqlite } = await import('../src/db/index.js')
  const { migrate } = await import('drizzle-orm/better-sqlite3/migrator')
  const { eq } = await import('drizzle-orm')
  const { customers, emailBindings, subscriptionPool, subscriptions } = await import(
    '../src/db/schema.js'
  )
  const { runCustomerArchiveScan } = await import('../src/services/customer-archive.js')
  const { resourceRoutes } = await import('../src/routes/resources.js')

  sqlite.pragma('foreign_keys = OFF')
  try {
    migrate(db, { migrationsFolder })
  } finally {
    sqlite.pragma('foreign_keys = ON')
  }
  console.log(`[email-binding-check] 临时库：${DB_PATH}\n`)

  /** 清空业务表（保留迁移结构），使每个场景互相独立 */
  function reset() {
    db.delete(emailBindings).run()
    db.delete(subscriptions).run()
    db.delete(customers).run()
    db.delete(subscriptionPool).run()
  }

  function seedPool(name = 'P1') {
    return db
      .insert(subscriptionPool)
      .values({ name, url: `https://pool.example/${name}` })
      .returning()
      .get().id as number
  }

  function seedCustomer(name: string, email: string | null, poolId: number) {
    return db.insert(customers).values({ name, email, poolId }).returning().get().id as number
  }

  function seedSubscription(
    customerId: number | null,
    poolId: number,
    url: string,
    expireAt: number | null = null
  ) {
    return db
      .insert(subscriptions)
      // expire_at 是 timestamp_ms 列：drizzle 的编码器要求 Date，直接给毫秒数会抛
      // `value.getTime is not a function`（运行期才暴露）
      .values({
        customerId,
        poolId,
        url,
        name: url,
        expireAt: expireAt === null ? null : new Date(expireAt),
      })
      .returning()
      .get()
      .id as number
  }

  function seedBinding(email: string, poolId: number, subscriptionId: number | null) {
    return db.insert(emailBindings).values({ email, poolId, subscriptionId }).returning().get().id
  }

  function bindingOf(email: string, poolId: number) {
    return db
      .select()
      .from(emailBindings)
      .where(eq(emailBindings.email, email))
      .all()
      .find((row) => (row.poolId ?? null) === poolId)
  }

  function subOwner(subscriptionId: number) {
    return (
      db
        .select({ customerId: subscriptions.customerId })
        .from(subscriptions)
        .where(eq(subscriptions.id, subscriptionId))
        .get()?.customerId ?? null
    )
  }

  async function sync(body: Record<string, unknown>) {
    const res = await resourceRoutes.request('/email-bindings/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }

  async function postJson(path: string, body: Record<string, unknown>) {
    const res = await resourceRoutes.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }

  async function patchJson(path: string, body: Record<string, unknown>) {
    const res = await resourceRoutes.request(path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }

  function setCustomerExpire(customerId: number, expireAt: number) {
    db.update(customers)
      .set({ expireAt: new Date(expireAt) })
      .where(eq(customers.id, customerId))
      .run()
  }

  /** 订阅管理列表可见的订阅 id（走真实 GET / 的归属过滤） */
  async function listedSubscriptionIds(includeFallenBack = false): Promise<number[]> {
    const res = await resourceRoutes.request(
      `/subscriptions?page=1&pageSize=200&includeFallenBack=${includeFallenBack}`
    )
    const json = (await res.json()) as { items?: { id: number }[] }
    return (json.items ?? []).map((row) => row.id)
  }

  /** 邮箱管理列表可见的邮箱（走真实 GET / 的归属过滤） */
  async function listedEmails(): Promise<string[]> {
    const res = await resourceRoutes.request('/email-bindings?page=1&pageSize=200')
    const json = (await res.json()) as { items?: { email: string }[] }
    return (json.items ?? []).map((row) => row.email)
  }

  // —— 场景 1：同时换邮箱与换链接（需求主场景）——
  console.log('场景 1：换邮箱 B→BB + 换链接 C→CC')
  {
    reset()
    const poolId = seedPool()
    const custA = seedCustomer('客户A', 'B@x.com', poolId)
    const oldSub = seedSubscription(custA, poolId, 'https://c.example/1')
    seedBinding('B@x.com', poolId, oldSub)

    // 前端保存流：改客户邮箱 → 换链接（旧订阅解绑、新订阅归属本客户）
    const patched = await patchJson(`/customers/${custA}`, { email: 'BB@x.com' })
    check('客户邮箱已更新为 BB', patched.status === 200 && patched.json.email === 'BB@x.com')
    db.update(subscriptions).set({ customerId: null }).where(eq(subscriptions.id, oldSub)).run()
    const newSub = seedSubscription(custA, poolId, 'https://cc.example/2')

    const res = await sync({
      email: 'BB@x.com',
      poolId,
      subscriptionId: newSub,
    })

    check('同步返回 200', res.status === 200, res)
    check('响应不再含迁移计数（TASK-053 删除该字段）', !('migrated' in res.json), res.json)
    const oldBinding = bindingOf('B@x.com', poolId)
    check('旧邮箱绑定**保留**且仍指向旧订阅 C', oldBinding?.subscriptionId === oldSub, oldBinding)
    const newBinding = bindingOf('BB@x.com', poolId)
    check('新邮箱绑定落在新订阅 CC', newBinding?.subscriptionId === newSub, newBinding)
    check('旧订阅 C 处于未分配（customerId = null）', subOwner(oldSub) === null)
    check('邮箱管理：B 行读到 subscriptionId = C ⇒ 页面显示「未分配」', oldBinding?.subscriptionId === oldSub)
    check('客户 A 名下只剩新订阅 CC（旧订阅不再出现）', subOwner(newSub) === custA && subOwner(oldSub) === null)
  }

  // —— 场景 2：只换邮箱不换链接 → 服务端 409 拒绝（R2 守卫）——
  console.log('\n场景 2：只换邮箱 B→BB（链接不变）⇒ 409 拒绝')
  {
    reset()
    const poolId = seedPool()
    const custA = seedCustomer('客户A', 'B@x.com', poolId)
    const sub = seedSubscription(custA, poolId, 'https://c.example/1')
    seedBinding('B@x.com', poolId, sub)

    const res = await sync({
      email: 'BB@x.com',
      poolId,
      subscriptionId: sub,
    })

    check('同一订阅已挂别的邮箱 → 409', res.status === 409, res)
    check(
      '提示里点名冲突邮箱',
      typeof res.json.message === 'string' && res.json.message.includes('B@x.com'),
      res.json.message
    )
    check('旧邮箱绑定原样保留（未被改名）', bindingOf('B@x.com', poolId)?.subscriptionId === sub)
    check('未新建新邮箱的绑定行', bindingOf('BB@x.com', poolId) === undefined)
    check('绑定总条数不变', db.select().from(emailBindings).all().length === 1)
  }

  // —— 场景 3：本次未落订阅 ——
  console.log('\n场景 3：本次未落订阅（subscriptionId: null）')
  {
    reset()
    const poolId = seedPool()
    seedCustomer('客户A', 'B@x.com', poolId)
    const sub = seedSubscription(null, poolId, 'https://c.example/1')
    seedBinding('B@x.com', poolId, sub)

    const res = await sync({
      email: 'BB@x.com',
      poolId,
      subscriptionId: null,
    })

    check('响应 action / binding 均为 null', res.json.action === null && res.json.binding === null, res.json)
    check('旧邮箱绑定保留原位', bindingOf('B@x.com', poolId)?.subscriptionId === sub)
    check('未凭空新建新邮箱的绑定行', bindingOf('BB@x.com', poolId) === undefined)
    check('绑定总条数不变', db.select().from(emailBindings).all().length === 1)
  }

  // —— 场景 4：邮箱不变、只重置链接 → 同键改绑（不新增行）——
  console.log('\n场景 4：链接重置（邮箱不变）⇒ 同键改绑到新订阅')
  {
    reset()
    const poolId = seedPool()
    const custA = seedCustomer('客户A', 'B@x.com', poolId)
    const oldSub = seedSubscription(custA, poolId, 'https://c.example/1')
    seedBinding('B@x.com', poolId, oldSub)

    // 前端保存流：旧订阅解绑 → 新链接落新订阅
    db.update(subscriptions).set({ customerId: null }).where(eq(subscriptions.id, oldSub)).run()
    const newSub = seedSubscription(custA, poolId, 'https://cc.example/2')

    const res = await sync({
      email: 'B@x.com',
      poolId,
      subscriptionId: newSub,
    })

    check('同步返回 200', res.status === 200, res)
    check('动作是改绑（updated）', res.json.action === 'updated', res.json.action)
    check('绑定改指新订阅', bindingOf('B@x.com', poolId)?.subscriptionId === newSub)
    check(
      '同 (邮箱, 供应商) 仍只有一条',
      db.select().from(emailBindings).all().length === 1
    )
    check('旧订阅转未分配', subOwner(oldSub) === null)
  }

  // —— 场景 5：客户邮箱在同一供应商内唯一（跨供应商不视为重复）——
  console.log('\n场景 5：邮箱唯一性按「供应商」维度（409 / 跨供应商放行）')
  {
    reset()
    const poolId = seedPool()
    const otherPoolId = seedPool('P2')
    const custX = seedCustomer('客户X', 'dup@x.com', poolId)
    const custY = seedCustomer('客户Y', 'other@x.com', poolId)

    // 到期时间为必填（TASK-041 / ADR-005），故造数据须带上
    const created = await postJson('/customers', {
      name: '客户Z',
      email: 'dup@x.com',
      poolId,
      expireAt: Date.now() + 30 * 24 * 3600 * 1000,
    })
    check('同供应商下撞他人邮箱 → 409', created.status === 409, created)
    check(
      '提示含占用者姓名',
      typeof created.json.message === 'string' && created.json.message.includes('客户X'),
      created.json.message
    )

    const crossPool = await postJson('/customers', {
      name: '客户W',
      email: 'dup@x.com',
      poolId: otherPoolId,
      expireAt: Date.now() + 30 * 24 * 3600 * 1000,
    })
    check('同一邮箱注册到**另一个供应商** → 201（跨供应商不算重复）', crossPool.status === 201, crossPool)

    const patchedDup = await patchJson(`/customers/${custY}`, { email: 'DUP@x.com' })
    check('改邮箱为同供应商下他人邮箱（大小写不同）→ 409', patchedDup.status === 409, patchedDup)

    const patchedSelf = await patchJson(`/customers/${custX}`, { email: 'dup@x.com' })
    check('保存自己原有邮箱 → 200（排除自身）', patchedSelf.status === 200, patchedSelf)

    const patchedOther = await patchJson(`/customers/${custY}`, { name: '客户Y2' })
    check('只改其它字段 → 200（不误伤）', patchedOther.status === 200, patchedOther)

    const patchedFree = await patchJson(`/customers/${custY}`, { email: 'new@x.com' })
    check('改用未占用邮箱 → 200', patchedFree.status === 200, patchedFree)

    const cleared = await patchJson(`/customers/${custX}`, { email: null })
    check('清空邮箱（null）→ 200，不受唯一校验影响', cleared.status === 200, cleared)
  }

  // —— 场景 6：邮箱管理的归属派生（TASK-053）——
  console.log('\n场景 6：邮箱管理只承载「仅注册」与「到期回落（超 24h）」')
  {
    reset()
    const poolId = seedPool()
    const custA = seedCustomer('客户A', 'a@x.com', poolId)
    const HOUR = 3600 * 1000

    seedBinding('e1@x.com', poolId, null) // E1 仅注册
    const e2Sub = seedSubscription(null, poolId, 'https://e2.example/1', Date.now() + 24 * HOUR)
    seedBinding('e2@x.com', poolId, e2Sub) // E2 待分配、未到期
    const e4Sub = seedSubscription(null, poolId, 'https://e4.example/1', Date.now() - 25 * HOUR)
    seedBinding('e4@x.com', poolId, e4Sub) // E4 到期超 24h、无客户 ⇒ 回落
    const graceSub = seedSubscription(null, poolId, 'https://grace.example/1', Date.now() - HOUR)
    seedBinding('grace@x.com', poolId, graceSub) // 到期未满 24h ⇒ 仍留在订阅管理
    const e3Sub = seedSubscription(custA, poolId, 'https://e3.example/1', Date.now() - 999 * HOUR)
    seedBinding('e3@x.com', poolId, e3Sub) // E3 已分配客户 ⇒ 不回落

    const res = await resourceRoutes.request('/email-bindings')
    const json = (await res.json()) as {
      items?: { email: string }[]
      total?: number
    }
    const emails = (json.items ?? []).map((item) => item.email).sort()
    check(
      '列表只含 E1 与 E4（其余归订阅管理）',
      JSON.stringify(emails) === JSON.stringify(['e1@x.com', 'e4@x.com']),
      emails
    )
    check('total 与列表条数一致', json.total === 2, json.total)
  }

  // —— 场景 7：客户到期自动归档（TASK-053）——
  console.log('\n场景 7：客户到期自动归档（订阅转未分配，绑定不动）')
  {
    reset()
    const poolId = seedPool()
    const HOUR = 3600 * 1000
    const expiredCustomer = seedCustomer('到期客户', 'exp@x.com', poolId)
    db.update(customers)
      .set({ expireAt: new Date(Date.now() - HOUR) })
      .where(eq(customers.id, expiredCustomer))
      .run()
    const subId = seedSubscription(expiredCustomer, poolId, 'https://exp.example/1')
    seedBinding('exp@x.com', poolId, subId)

    const liveCustomer = seedCustomer('未到期客户', 'ok@x.com', poolId)
    db.update(customers)
      .set({ expireAt: new Date(Date.now() + 24 * HOUR) })
      .where(eq(customers.id, liveCustomer))
      .run()

    const result = runCustomerArchiveScan()
    check('归档 1 个到期客户', result.archived === 1, result)
    check(
      '到期客户行已删除',
      db.select().from(customers).all().every((row) => row.id !== expiredCustomer)
    )
    check(
      '未到期客户保留',
      db.select().from(customers).all().some((row) => row.id === liveCustomer)
    )
    check('订阅转「未分配」（customerId = null）', subOwner(subId) === null)
    check(
      '三要素绑定不变（绑定仍指向该订阅）',
      bindingOf('exp@x.com', poolId)?.subscriptionId === subId
    )
  }

  // —— 场景 8：邮箱大小写变体不得绕过唯一性判定（TASK-053 R1）——
  // 缺陷形态：守卫用 lower(email) 比较（`A@X.COM` 与 `a@x.com` 视为同一个 → 放行），
  // 但 upsert 的定位用 eq(email, …) 精确匹配（匹配不到 → 走 insert）。
  // 两者口径不一致的净效果是「状态码 200、绑定行数悄悄 +1」，故断言落在**行数**上。
  console.log('\n场景 8：同一订阅 + 邮箱大小写变体 ⇒ 不得新建绑定行')
  {
    reset()
    const poolId = seedPool()
    const custA = seedCustomer('客户A', 'a@x.com', poolId)
    const sub = seedSubscription(custA, poolId, 'https://case.example/1')
    seedBinding('a@x.com', poolId, sub)

    const countBindings = () => db.select().from(emailBindings).all().length
    const before = countBindings()
    console.log(`  调用前 email_bindings 行数=${before}`)

    const res = await sync({ email: 'A@X.COM', poolId, subscriptionId: sub })

    const after = countBindings()
    console.log(`  调用后 email_bindings 行数=${after}`)

    check('同步返回 200（大小写变体不算「另一个邮箱」）', res.status === 200, res)
    check('email_bindings 行数不变（未新建第二条绑定）', after === before, { before, after })
    // 逐字比对而非「不区分大小写筛出 1 行」：本设计承诺「只影响比较口径、不改写存量」，
    // 落库值必须仍是原样 `a@x.com`；一旦哪天顺手做了小写化/改名，这条断言才会失败。
    const kept = db
      .select()
      .from(emailBindings)
      .all()
      .filter((row) => row.email === 'a@x.com')
    check('落库值逐字保留 a@x.com（未按入参改写成大写）', kept.length === 1, {
      emails: db
        .select()
        .from(emailBindings)
        .all()
        .map((row) => row.email),
    })
    check('绑定仍指向原订阅', bindingOf('a@x.com', poolId)?.subscriptionId === sub)
  }

  // —— 场景 9：CRUD 写入入口的唯一性（TASK-054 同根缺陷第三个门）——
  // 缺陷形态：`/email-bindings` 的 CRUD 原先只靠索引 `uq_email_bindings_email_pool`，
  // 而 SQLite 的文本比较区分大小写 ⇒ `PATCH` 把邮箱改成大小写变体（邮箱管理页「编辑」
  // 保存走这条）能落出第二行。修复是在 CRUD 上加 `beforeWrite`（trim + lower），
  // 故这里必须同时验证「拦得住」与「没拦过头」。
  console.log('\n场景 9：CRUD 的 PATCH 大小写变体 ⇒ 409；跨供应商 POST 仍放行')
  {
    reset()
    const poolId = seedPool()
    const otherPoolId = seedPool('P2')
    const sub = seedSubscription(null, poolId, 'https://crud.example/1')
    seedBinding('a@x.com', poolId, sub)
    // 被编辑的是**另一条**绑定（邮箱管理页「编辑」保存走 CRUD 的 PATCH）：
    // 只有存在另一行 `a@x.com` 时，把它改成 `A@X.COM` 才会「落出第二行」。
    const otherSub = seedSubscription(null, poolId, 'https://crud.example/2')
    const bindingId = seedBinding('b@x.com', poolId, otherSub)

    const countBindings = () => db.select().from(emailBindings).all().length
    const before = countBindings()
    console.log(`  调用前 email_bindings 行数=${before}`)

    const res = await patchJson(`/email-bindings/${bindingId}`, { email: 'A@X.COM' })

    const after = countBindings()
    console.log(`  调用后 email_bindings 行数=${after}`)

    check('PATCH 改成大小写变体 → 409', res.status === 409, res)
    check(
      '提示沿用 EMAIL_BINDING_UNIQUE_HINT（与 bundle 同文案）',
      typeof res.json.message === 'string' && res.json.message.includes('已绑定同一供应商'),
      res.json.message
    )
    check('email_bindings 行数不变（未落出第二行）', after === before, { before, after })
    check(
      '被拦下的行逐字保持 b@x.com（写入未落库）',
      db
        .select()
        .from(emailBindings)
        .all()
        .some((row) => row.id === bindingId && row.email === 'b@x.com'),
      db
        .select()
        .from(emailBindings)
        .all()
        .map((row) => row.email)
    )
    check(
      '既有行逐字保留 a@x.com（未被顺带改写）',
      db
        .select()
        .from(emailBindings)
        .all()
        .filter((row) => row.email === 'a@x.com').length === 1
    )

    // 反例：唯一性的判定单元是 `(邮箱, 供应商)`，同一邮箱换供应商必须仍能新建。
    const crossPool = await postJson('/email-bindings', {
      email: 'a@x.com',
      poolId: otherPoolId,
    })
    const afterCross = countBindings()
    console.log(`  跨供应商 POST 后 email_bindings 行数=${afterCross}`)

    check('同一邮箱在另一个供应商下 POST → 201', crossPool.status === 201, crossPool)
    check('行数 +1（跨供应商不算重复）', afterCross === after + 1, { after, afterCross })
    check(
      '新行落在 P2（供应商维度而非全局唯一）',
      db
        .select()
        .from(emailBindings)
        .all()
        .some((row) => row.email === 'a@x.com' && row.poolId === otherPoolId)
    )
  }

  // —— 场景 10：PATCH 只改 poolId（不带 email）也必须判重（TASK-054 N1）——
  // 缺陷形态：守卫第一句是「values.email 不是字符串就放行」，故只改 `poolId` 时直接越过判重，
  // 把一行挪进另一行的格子（同供应商下出现同邮箱两行）。断言行数与落库值都要对得上。
  console.log('\n场景 10：PATCH 只改 poolId，把行挪进另一行的格子 ⇒ 409')
  {
    reset()
    const poolId = seedPool()
    const otherPoolId = seedPool('P2')
    seedBinding('a@x.com', poolId, null)
    // 第二行同邮箱、另一供应商：只改 poolId 就会与第一行撞成「同供应商 + 同邮箱」
    const targetId = seedBinding('A@X.COM', otherPoolId, null)

    const countBindings = () => db.select().from(emailBindings).all().length
    const before = countBindings()
    console.log(`  调用前 email_bindings 行数=${before}`)

    const res = await patchJson(`/email-bindings/${targetId}`, { poolId })

    const after = countBindings()
    console.log(`  调用后 email_bindings 行数=${after}`)

    check('只改 poolId（不带 email）挪进同供应商同邮箱 → 409', res.status === 409, res)
    check('email_bindings 行数不变（未落出同格第二行）', after === before, { before, after })
    check(
      '被拦下的行仍留在原供应商（写入未落库）',
      db
        .select()
        .from(emailBindings)
        .all()
        .some((row) => row.id === targetId && row.poolId === otherPoolId && row.email === 'A@X.COM'),
      db
        .select()
        .from(emailBindings)
        .all()
        .map((row) => [row.email, row.poolId])
    )
  }

  // —— 场景 11：存量重复行改非身份字段不得恒 409（TASK-054 N2）——
  // 缺陷形态：`ne(id)` 只排除自己，另一条重复行仍在 ⇒ 存量重复行哪怕只改 remark 也必然命中判重，
  // 脏数据在 UI 里改不动、只能删。修复是「身份未变即放行」，这里锁住该语义。
  console.log('\n场景 11：存量重复行只改 remark ⇒ 200（身份未变不判重）')
  {
    reset()
    const poolId = seedPool()
    // 模拟上轮缺陷的产物：同供应商下同邮箱两条（大小写变体，索引区分大小写故能共存）
    const firstId = seedBinding('a@x.com', poolId, null)
    seedBinding('A@X.COM', poolId, null)

    const countBindings = () => db.select().from(emailBindings).all().length
    const before = countBindings()
    console.log(`  调用前 email_bindings 行数=${before}`)

    const res = await patchJson(`/email-bindings/${firstId}`, { remark: '存量重复行' })

    const after = countBindings()
    console.log(`  调用后 email_bindings 行数=${after}`)

    check('只改 remark（身份不动）→ 200', res.status === 200, res)
    check('email_bindings 行数仍为 2（未删也未新增）', before === 2 && after === 2, { before, after })
    check(
      'remark 已更新且邮箱逐字未改',
      db
        .select()
        .from(emailBindings)
        .all()
        .some((row) => row.id === firstId && row.remark === '存量重复行' && row.email === 'a@x.com'),
      db
        .select()
        .from(emailBindings)
        .all()
        .map((row) => [row.email, row.remark])
    )
  }

  // —— 场景 12：PATCH 不存在的 id ⇒ 404 而非 409（TASK-055 AC-7）——
  // 缺陷形态：beforeWrite 先于 notFound 执行，PATCH 一个不存在的 id 时若携带着一个
  // 撞车邮箱，会先命中判重返回 409，把「记录不存在」误报成「邮箱冲突」。
  // 修复是 beforeWrite 在「id 非空且按 id 查不到本行」时直接放行，让 CRUD 走到自己的 404。
  //
  // **本用例必须携带撞车的 poolId**（TASK-055 M-1 整改）：PATCH 只带 email 时，
  // beforeWrite 里 poolId 会因「poolId 不在 values 且 current 为 null」而解析成 null，
  // 判重查询随即按 `pool_id IS NULL` 查找，永远匹配不上种子行（其 pool_id 非空），
  // 于是即使没有修复也直接放行 —— 用例会全绿但不具区分力。
  // 带上 poolId 后，未修复代码会在此处返回 409，用例才真正能挡住该回退。
  console.log('\n场景 12：PATCH 不存在的 id（带撞车邮箱）→ 404，行数不变')
  {
    reset()
    const poolId = seedPool()
    const existingId = seedBinding('owner@x.com', poolId, null)

    const countBindings = () => db.select().from(emailBindings).all().length
    const before = countBindings()
    console.log(`  调用前 email_bindings 行数=${before}`)

    // 999999 一定不存在；email + poolId 都撞上种子行 ⇒ 未修复代码会在此处返回 409。
    // poolId 必须显式携带：缺了它判重会按 pool_id IS NULL 查找而匹配不上种子行（见上方注释）。
    const res = await patchJson(`/email-bindings/999999`, { email: 'owner@x.com', poolId })

    const after = countBindings()
    console.log(`  调用后 email_bindings 行数=${after}`)

    check('状态码为 404（不是 409）', res.status === 404, res)
    // 文案来自 crud.ts 的 notFound(c, `${name} 不存在`)，name 为「邮箱绑定」
    check('message 为「邮箱绑定 不存在」', res.json.message === '邮箱绑定 不存在', res.json.message)
    check('email_bindings 行数不变', after === before, { before, after })
    check(
      '未新建任何行（原绑定仍在）',
      db.select().from(emailBindings).all().some((r) => r.id === existingId)
    )

    // 对照组：PATCH 一个**存在**的 id 且撞别人邮箱 ⇒ 仍应是 409（本次修复未削弱判重）
    seedBinding('other@x.com', poolId, null)
    const withOther = countBindings()
    const dup = await patchJson(`/email-bindings/${existingId}`, { email: 'other@x.com' })
    check('对照组：PATCH 存在的 id 撞别人邮箱 → 仍为 409', dup.status === 409, dup)
    check('对照组：409 时 email_bindings 行数不变', countBindings() === withOther, {
      after409: countBindings(),
      expected: withOther,
    })
    check(
      '对照组：409 文案仍为既有 uniqueHint',
      dup.json.message === '该邮箱已绑定同一供应商下的订阅，请直接编辑已有绑定',
      dup.json.message
    )
  }

  // —— 场景 13～16：客户到期后的双时钟状态流转 ——
  // 客户到期只按 customers.expire_at（业务周期）；订阅链接到期只按 subscriptions.expire_at。
  // 两者独立判断形成的四种组合 + NULL / 宽限期 / 续费回流边界，全部落在两个列表的可见性上。
  const HOUR = 3600 * 1000

  console.log('\n场景 13：客户业务周期到期 + 订阅链接未到期 ⇒ 归档，订阅只留在订阅管理')
  {
    reset()
    const poolId = seedPool()
    const cust = seedCustomer('客户-链接未到期', 'live@x.com', poolId)
    setCustomerExpire(cust, Date.now() - HOUR)
    const sub = seedSubscription(cust, poolId, 'https://live.example/1', Date.now() + 24 * HOUR)
    seedBinding('live@x.com', poolId, sub)

    const result = runCustomerArchiveScan()
    check(
      '归档计数：1 个客户，订阅计入「留订阅管理」而非「回落」',
      result.archived === 1 &&
        result.keptInSubscriptions === 1 &&
        result.fallbackToEmails === 0,
      result
    )
    check('客户行已归档删除', !db.select().from(customers).all().some((r) => r.id === cust))
    check('订阅解除客户归属', subOwner(sub) === null)
    check('订阅仍在订阅管理列表', (await listedSubscriptionIds()).includes(sub))
    check('邮箱不出现在邮箱管理列表', !(await listedEmails()).includes('live@x.com'))
    check('三要素绑定未被改写', bindingOf('live@x.com', poolId)?.subscriptionId === sub)
  }

  console.log('\n场景 14：客户业务周期到期 + 订阅链接也到期 ⇒ 回落邮箱管理，订阅管理不再显示')
  {
    reset()
    const poolId = seedPool()
    const cust = seedCustomer('客户-链接已到期', 'fallback@x.com', poolId)
    setCustomerExpire(cust, Date.now() - HOUR)
    const sub = seedSubscription(cust, poolId, 'https://fallback.example/1', Date.now() - 48 * HOUR)
    seedBinding('fallback@x.com', poolId, sub)

    const result = runCustomerArchiveScan()
    check(
      '归档计数：1 个客户，订阅计入「回落邮箱管理」',
      result.archived === 1 &&
        result.fallbackToEmails === 1 &&
        result.keptInSubscriptions === 0,
      result
    )
    check('客户行已归档删除', !db.select().from(customers).all().some((r) => r.id === cust))
    check('订阅解除客户归属', subOwner(sub) === null)
    check('订阅不再出现在订阅管理列表', !(await listedSubscriptionIds()).includes(sub))
    check(
      '全量查找逃生口可用（下拉/URL 匹配不丢回落订阅）',
      (await listedSubscriptionIds(true)).includes(sub)
    )
    check('对应邮箱出现在邮箱管理列表', (await listedEmails()).includes('fallback@x.com'))
    check(
      'GET /subscriptions/:id 仍可访问（归属过滤只作用于列表）',
      (await resourceRoutes.request(`/subscriptions/${sub}`)).status === 200
    )
    check('绑定 subscription_id 未被改写', bindingOf('fallback@x.com', poolId)?.subscriptionId === sub)
  }

  console.log('\n场景 15：客户业务周期未到期 + 订阅链接已到期 ⇒ 不归档，订阅仍归客户且在订阅管理')
  {
    reset()
    const poolId = seedPool()
    const cust = seedCustomer('客户-业务周期未到期', 'active@x.com', poolId)
    setCustomerExpire(cust, Date.now() + 24 * HOUR)
    const sub = seedSubscription(cust, poolId, 'https://active.example/1', Date.now() - 48 * HOUR)
    seedBinding('active@x.com', poolId, sub)

    const result = runCustomerArchiveScan()
    check(
      '不因订阅链接到期而误判客户到期（归档 0，回落 0）',
      result.archived === 0 && result.fallbackToEmails === 0,
      result
    )
    check('客户行保留', db.select().from(customers).all().some((r) => r.id === cust))
    check('订阅仍归属该客户', subOwner(sub) === cust)
    check('订阅仍在订阅管理列表', (await listedSubscriptionIds()).includes(sub))
    check('邮箱不回落', !(await listedEmails()).includes('active@x.com'))
  }

  console.log('\n场景 16：边界——NULL / 24h 宽限期 / 同客户多订阅混合到期 / 续费回流')
  {
    reset()
    const poolId = seedPool()
    const cust = seedCustomer('客户-多订阅', 'multi@x.com', poolId)
    setCustomerExpire(cust, Date.now() - HOUR)
    // 同一客户下三条订阅：expire_at 为 NULL、宽限期内（1h）、已超宽限（48h）
    const subNull = seedSubscription(cust, poolId, 'https://null.example/1', null)
    const subGrace = seedSubscription(cust, poolId, 'https://grace.example/1', Date.now() - HOUR)
    const subOld = seedSubscription(cust, poolId, 'https://old.example/1', Date.now() - 48 * HOUR)
    seedBinding('null@x.com', poolId, subNull)
    seedBinding('grace@x.com', poolId, subGrace)
    seedBinding('old@x.com', poolId, subOld)

    const result = runCustomerArchiveScan()
    check(
      '一个客户的多条订阅按链接时钟独立分流（留 2 / 回落 1）',
      result.archived === 1 && result.keptInSubscriptions === 2 && result.fallbackToEmails === 1,
      result
    )
    const visibleSubs = await listedSubscriptionIds()
    const visibleEmails = await listedEmails()
    check(
      'NULL 与宽限期内的订阅仍在订阅管理',
      visibleSubs.includes(subNull) && visibleSubs.includes(subGrace),
      visibleSubs
    )
    check(
      'NULL 与宽限期内的邮箱不回落（与订阅管理无空窗/重叠）',
      !visibleEmails.includes('null@x.com') && !visibleEmails.includes('grace@x.com'),
      visibleEmails
    )
    check('已超宽限的订阅从订阅管理消失', !visibleSubs.includes(subOld), visibleSubs)
    check('已超宽限的邮箱出现在邮箱管理', visibleEmails.includes('old@x.com'), visibleEmails)

    // 续费：把已回落的订阅 expire_at 更新到未来 ⇒ 自动回到订阅管理、从邮箱管理消失
    const renewed = await patchJson(`/subscriptions/${subOld}`, {
      expireAt: Date.now() + 48 * HOUR,
    })
    check('续费 PATCH 成功', renewed.status === 200, renewed)
    check('续费后订阅自动回到订阅管理', (await listedSubscriptionIds()).includes(subOld))
    check('续费后邮箱自动从邮箱管理消失', !(await listedEmails()).includes('old@x.com'))
  }

  // —— 场景 17：订阅 email 创建必填（人类裁决 2026-12-17：所有订阅都关联邮箱）——
  // 走真实 CRUD 校验：POST 缺失/null/空串/非法 → 400；合法 → 201；
  // PATCH 经 .partial() 可省略 email，但显式 null/空串/非法仍 400（禁止清空）。
  console.log('\n场景 17：订阅 email 必填契约（POST 拒缺失/null，PATCH 禁清空）')
  {
    reset()
    const poolId = seedPool()
    const base = { url: 'https://required.example/1', poolId }

    const missing = await postJson('/subscriptions', base)
    check(
      '创建缺 email → 400「邮箱不能为空」',
      missing.status === 400 && missing.json.message === '邮箱不能为空',
      missing
    )
    const nullEmail = await postJson('/subscriptions', { ...base, email: null })
    check(
      '创建 email=null → 400「邮箱不能为空」',
      nullEmail.status === 400 && nullEmail.json.message === '邮箱不能为空',
      nullEmail
    )
    const emptyEmail = await postJson('/subscriptions', { ...base, email: '' })
    check(
      '创建 email 空串 → 400「邮箱格式不正确」',
      emptyEmail.status === 400 && emptyEmail.json.message === '邮箱格式不正确',
      emptyEmail
    )
    const badEmail = await postJson('/subscriptions', { ...base, email: 'not-an-email' })
    check(
      '创建 email 非法 → 400「邮箱格式不正确」',
      badEmail.status === 400 && badEmail.json.message === '邮箱格式不正确',
      badEmail
    )
    const ok = await postJson('/subscriptions', { ...base, email: 'required@x.com' })
    check(
      '创建带合法 email → 201 且回显',
      ok.status === 201 && ok.json.email === 'required@x.com',
      ok
    )
    const subId = ok.json.id as number

    // PATCH 省略 email：只改其它字段照常成功（.partial() 对必填字段降级为可选）
    const rename = await patchJson(`/subscriptions/${subId}`, { name: '改名' })
    check(
      'PATCH 省略 email → 200，邮箱保持原值',
      rename.status === 200 && rename.json.email === 'required@x.com',
      rename
    )
    const clearNull = await patchJson(`/subscriptions/${subId}`, { email: null })
    check(
      'PATCH email=null → 400（禁止清空）',
      clearNull.status === 400 && clearNull.json.message === '邮箱不能为空',
      clearNull
    )
    const clearEmpty = await patchJson(`/subscriptions/${subId}`, { email: '' })
    check(
      'PATCH email 空串 → 400（禁止清空）',
      clearEmpty.status === 400 && clearEmpty.json.message === '邮箱格式不正确',
      clearEmpty
    )
    const changeBad = await patchJson(`/subscriptions/${subId}`, { email: 'bad' })
    check(
      'PATCH email 非法 → 400',
      changeBad.status === 400 && changeBad.json.message === '邮箱格式不正确',
      changeBad
    )
    const changeOk = await patchJson(`/subscriptions/${subId}`, { email: 'changed@x.com' })
    check(
      'PATCH 合法新邮箱 → 200 且回显',
      changeOk.status === 200 && changeOk.json.email === 'changed@x.com',
      changeOk
    )
  }

  console.log(`\n[email-binding-check] 通过 ${passed} / 失败 ${failed}`)
  console.log(`[email-binding-check] 临时目录（未自动删除，供复查）：${WORK}`)
  sqlite.close()
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error('[email-binding-check] 执行失败：', err)
  process.exit(1)
})
