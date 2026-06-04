import { describe, it, expect } from "vitest"
import { QuietHoursRule } from "@/application/rules/QuietHoursRule.js"
import { NotificationType, Channel, Region } from "@/domain/types.js"
import type { EvaluateContext } from "@/domain/rules.js"

function makeContext(overrides?: Partial<EvaluateContext>): EvaluateContext {
  return {
    request: {
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T23:30:00+03:00",
    },
    preference: {
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: true,
    },
    quietHours: null,
    globalPolicy: null,
    ...overrides,
  }
}

describe("QuietHoursRule", () => {
  const rule = new QuietHoursRule()

  it("returns deny when marketing notification is in quiet hours", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        notificationType: NotificationType.MARKETING_EMAIL,
        datetime: "2026-06-03T23:30:00+03:00", // 23:30 in Europe/Moscow (UTC+3)
      },
      quietHours: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toEqual({ decision: "deny", reason: "blocked_by_quiet_hours" })
  })

  it("returns null when notification is outside quiet hours", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        notificationType: NotificationType.MARKETING_EMAIL,
        datetime: "2026-06-03T14:00:00+03:00", // 14:00 in Europe/Moscow
      },
      quietHours: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toBeNull()
  })

  it("returns null when quiet hours is null", () => {
    const ctx = makeContext({
      quietHours: null,
    })
    expect(rule.check(ctx)).toBeNull()
  })

  it("returns null when quiet hours is disabled", () => {
    const ctx = makeContext({
      quietHours: { enabled: false, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toBeNull()
  })

  it("returns null for transactional notification inside quiet hours", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
        datetime: "2026-06-03T23:30:00+03:00",
      },
      preference: {
        userId: "user1",
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
        channel: Channel.EMAIL,
        enabled: true,
      },
      quietHours: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toBeNull()
  })

  it("handles cross-midnight quiet hours (22:00-06:00) — time at 23:00", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        datetime: "2026-06-03T20:00:00Z", // 23:00 in Europe/Moscow (UTC+3)
      },
      quietHours: { enabled: true, start: "22:00", end: "06:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toEqual({ decision: "deny", reason: "blocked_by_quiet_hours" })
  })

  it("handles cross-midnight quiet hours (22:00-06:00) — time at 05:00", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        datetime: "2026-06-03T02:00:00Z", // 05:00 in Europe/Moscow (UTC+3)
      },
      quietHours: { enabled: true, start: "22:00", end: "06:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toEqual({ decision: "deny", reason: "blocked_by_quiet_hours" })
  })

  it("handles cross-midnight quiet hours (22:00-06:00) — time at 12:00 is outside", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        datetime: "2026-06-03T09:00:00Z", // 12:00 in Europe/Moscow (UTC+3)
      },
      quietHours: { enabled: true, start: "22:00", end: "06:00", timezone: "Europe/Moscow" },
    })
    expect(rule.check(ctx)).toBeNull()
  })

  it("handles different timezone (America/New_York)", () => {
    const ctx = makeContext({
      request: {
        ...makeContext().request,
        datetime: "2026-06-03T02:00:00Z", // 22:00 in America/New_York (UTC-4 in June, EDT)
      },
      quietHours: { enabled: true, start: "22:00", end: "06:00", timezone: "America/New_York" },
    })
    expect(rule.check(ctx)).toEqual({ decision: "deny", reason: "blocked_by_quiet_hours" })
  })
})
