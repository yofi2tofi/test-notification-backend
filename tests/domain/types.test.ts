import { describe, it, expect } from "vitest"
import {
  NotificationType,
  Channel,
  Region,
  PreferenceAction,
} from "@/domain/types.js"

describe("Domain Types", () => {
  it("has all 6 notification types", () => {
    const values = Object.values(NotificationType)
    expect(values).toHaveLength(6)
    expect(values).toContain("transactional_email")
    expect(values).toContain("marketing_email")
    expect(values).toContain("transactional_sms")
    expect(values).toContain("marketing_sms")
    expect(values).toContain("transactional_push")
    expect(values).toContain("marketing_push")
  })

  it("has 3 channels", () => {
    expect(Object.values(Channel)).toEqual(["email", "sms", "push"])
  })

  it("has 3 regions", () => {
    expect(Object.values(Region)).toEqual(["EU", "US", "ASIA"])
  })

  it("has allow/deny preference actions", () => {
    expect(Object.values(PreferenceAction)).toEqual(["allow", "deny"])
  })

  it("PreferenceAction has correct individual values", () => {
    expect(PreferenceAction.ALLOW).toBe("allow")
    expect(PreferenceAction.DENY).toBe("deny")
  })
})
