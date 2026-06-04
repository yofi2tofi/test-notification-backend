import { describe, it, expect } from "vitest"
import { GlobalPolicyRule } from "@/application/rules/GlobalPolicyRule.js"
import { NotificationType, Channel, Region, PreferenceAction } from "@/domain/types.js"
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

describe("GlobalPolicyRule", () => {
  const rule = new GlobalPolicyRule()

  it("returns deny when global policy action is deny", () => {
    const ctx = makeContext({
      globalPolicy: {
        id: "gp1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        region: Region.EU,
        action: PreferenceAction.DENY,
      },
    })
    const result = rule.check(ctx)
    expect(result).toEqual({ decision: "deny", reason: "blocked_by_global_policy" })
  })

  it("returns allow when global policy action is allow", () => {
    const ctx = makeContext({
      globalPolicy: {
        id: "gp1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        region: Region.EU,
        action: PreferenceAction.ALLOW,
      },
    })
    expect(rule.check(ctx)).toEqual({ decision: "allow", reason: "allowed_by_global_policy" })
  })

  it("returns null when no global policy exists", () => {
    const ctx = makeContext({ globalPolicy: null })
    expect(rule.check(ctx)).toBeNull()
  })
})
