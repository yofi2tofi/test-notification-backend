import { describe, it, expect } from "vitest"
import { UserPreferenceRule } from "@/application/rules/UserPreferenceRule.js"
import { NotificationType, Channel, Region } from "@/domain/types.js"
import type { EvaluateContext } from "@/domain/rules.js"

function makeContext(overrides?: Partial<EvaluateContext>): EvaluateContext {
  return {
    request: {
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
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

describe("UserPreferenceRule", () => {
  const rule = new UserPreferenceRule()

  it("returns deny when user preference is disabled", () => {
    const ctx = makeContext({
      preference: {
        userId: "user1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        enabled: false,
      },
    })
    expect(rule.check(ctx)).toEqual({ decision: "deny", reason: "blocked_by_user_preference" })
  })

  it("returns null when user preference is enabled", () => {
    const ctx = makeContext({
      preference: {
        userId: "user1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        enabled: true,
      },
    })
    expect(rule.check(ctx)).toBeNull()
  })
})
