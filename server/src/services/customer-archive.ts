import { and, eq, isNotNull, lte } from 'drizzle-orm'
import { db } from '../db/index.js'
import { customers, subscriptions } from '../db/schema.js'
import { writeLog } from './logger.js'
import { isSubscriptionLinkExpired } from './subscription-ownership.js'

/**
 * 客户到期自动归档：客户是否到期**只按业务周期到期时间** `customers.expire_at` 判定，
 * 与订阅链接到期时间 `subscriptions.expire_at` 完全无关（两套独立时钟）。
 *
 * 归档动作对到期客户一视同仁：`customer_id` 置空（订阅保留）再删除客户行，
 * 不引入软删。之后由**订阅链接**时钟决定订阅落在哪一页：
 *
 * | 客户业务周期 | 订阅链接 | 结果 |
 * |---|---|---|
 * | 到期 | 未到期 | 客户归档，订阅「未分配」留在**订阅管理**，不进邮箱管理 |
 * | 到期 | 已到期 | 客户归档，订阅回落到**邮箱管理**，订阅管理不再显示 |
 *
 * 分流是**展示派生**（见 `resources.ts` 两个列表共用的 `fallbackToEmailCondition()`），
 * 不写库、不删订阅：链接日后续费把 `expire_at` 更新到未来，订阅会自动回到订阅管理。
 *
 * 安全阀：`CUSTOMER_AUTO_ARCHIVE=false` 可整体停用本任务——每日定时任务会执行删除，
 * 留一个无需重启即可止血的开关。手动归档接口不受此开关影响。
 */
export type CustomerArchiveResult = {
  /** 归档（删除）的客户数 */
  archived: number
  /** 解除客户归属、保留下来的订阅条数（两路合计） */
  subscriptionsKept: number
  /** 其中订阅链接未到期 ⇒ 归档后仍留在订阅管理 */
  keptInSubscriptions: number
  /** 其中订阅链接已到期 ⇒ 归档后回落到邮箱管理（订阅管理不再显示） */
  fallbackToEmails: number
}

export function runCustomerArchiveScan(now: Date = new Date()): CustomerArchiveResult {
  if (process.env.CUSTOMER_AUTO_ARCHIVE?.trim().toLowerCase() === 'false') {
    return {
      archived: 0,
      subscriptionsKept: 0,
      keptInSubscriptions: 0,
      fallbackToEmails: 0,
    }
  }

  const expired = db
    .select({ id: customers.id })
    .from(customers)
    // 客户到期判据：只看业务周期 expire_at；不读 subscriptions.expire_at
    .where(and(isNotNull(customers.expireAt), lte(customers.expireAt, now)))
    .all()

  let archived = 0
  let subscriptionsKept = 0
  let keptInSubscriptions = 0
  let fallbackToEmails = 0
  for (const row of expired) {
    // 归档前先按「订阅链接」时钟把该客户的订阅分成两路，仅用于统计/日志。
    // 归档动作本身对两路完全相同；实际分流由两个列表的归属条件完成。
    const subs = db
      .select({ expireAt: subscriptions.expireAt })
      .from(subscriptions)
      .where(eq(subscriptions.customerId, row.id))
      .all()
    for (const sub of subs) {
      if (isSubscriptionLinkExpired(sub.expireAt, now)) fallbackToEmails++
      else keptInSubscriptions++
    }

    const kept = db.transaction((tx) => {
      const res = tx
        .update(subscriptions)
        .set({ customerId: null })
        .where(eq(subscriptions.customerId, row.id))
        .run()
      tx.delete(customers).where(eq(customers.id, row.id)).run()
      return res.changes
    })
    archived++
    subscriptionsKept += kept
  }

  if (archived > 0) {
    void writeLog(
      'info',
      'archive',
      `客户到期自动归档：归档 ${archived} 个客户，保留订阅 ${subscriptionsKept} 条` +
        `（链接未到期留订阅管理 ${keptInSubscriptions} 条 / 链接已到期回落邮箱管理 ${fallbackToEmails} 条）`
    )
  }
  return { archived, subscriptionsKept, keptInSubscriptions, fallbackToEmails }
}
