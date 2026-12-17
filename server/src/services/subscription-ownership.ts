import { and, isNotNull, isNull, lte, type SQL } from 'drizzle-orm'
import { subscriptions } from '../db/schema.js'

/**
 * 订阅链接到期后「回落到邮箱管理」的宽限期（24h）。
 *
 * 与**客户业务周期到期**是两套完全独立的时钟：
 * - 客户是否到期只看 `customers.expire_at`，由 `customer-archive.ts` 判定；
 * - 订阅链接是否到期只看 `subscriptions.expire_at`，由本模块判定。
 *
 * 宽限期给续费留操作窗口，也避免上游同步轻微抖动导致记录在
 * 「订阅管理 ↔ 邮箱管理」之间反复跳转。订阅管理列表与邮箱管理列表
 * 必须共用本模块的判据，否则会出现两边都不显示的空窗 / 两边都显示的重叠。
 */
export const EMAIL_FALLBACK_GRACE_MS = 24 * 60 * 60 * 1000

/**
 * 判断订阅链接是否已到期（含宽限期），用于归档时预测订阅会落到哪一侧。
 *
 * `expireAt = null` 表示尚未从链接取到有效期，按「未到期」处理。
 */
export function isSubscriptionLinkExpired(
  expireAt: Date | null,
  now: Date = new Date()
): boolean {
  return expireAt !== null && expireAt.getTime() <= now.getTime() - EMAIL_FALLBACK_GRACE_MS
}

/**
 * 「订阅已回落邮箱管理」的 SQL 判据（纯展示派生，不写库）：
 * 订阅**无客户**（客户已到期归档 / 换链接解绑）且**订阅链接到期**已超宽限期。
 *
 * 两条件缺一不可：
 * - 仍有客户 ⇒ 客户业务周期尚在，订阅留在订阅管理；
 * - 链接未到期 ⇒ 即使客户已归档，订阅也留在订阅管理。
 *
 * `isNotNull(expireAt)` 必须显式写出：订阅管理列表对本判据取 `not()`，
 * 而 `expire_at IS NULL` 会让整个 AND 求值为 NULL、`NOT NULL` 仍为 NULL，
 * 结果该行会被列表漏掉。显式非空断言把 NULL 收敛成 false，取反后才是 true。
 */
export function fallbackToEmailCondition(now: Date = new Date()): SQL {
  const cutoff = new Date(now.getTime() - EMAIL_FALLBACK_GRACE_MS)
  return and(
    isNull(subscriptions.customerId),
    isNotNull(subscriptions.expireAt),
    lte(subscriptions.expireAt, cutoff)
  ) as SQL
}
