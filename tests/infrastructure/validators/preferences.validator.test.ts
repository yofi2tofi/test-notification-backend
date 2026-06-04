import { describe, it, expect } from "vitest"
import { parseUpdatePreferences } from "@/infrastructure/validators/preferences.validator.js"
import { ValidationError } from "@/shared/errors.js"

describe("parseUpdatePreferences", () => {
  it("parses valid toggle body", () => {
    const result = parseUpdatePreferences({
      notificationType: "marketing_email",
      channel: "email",
      enabled: false,
    })
    expect(result).toEqual({
      notificationType: "marketing_email",
      channel: "email",
      enabled: false,
    })
  })

  it("parses valid quiet hours body", () => {
    const result = parseUpdatePreferences({
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "Europe/Moscow",
    })
    expect(result).toEqual({
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "Europe/Moscow",
    })
  })

  it("parses valid body with both groups", () => {
    const result = parseUpdatePreferences({
      notificationType: "transactional_sms",
      channel: "sms",
      enabled: true,
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "Europe/Moscow",
    })
    expect(result.notificationType).toBe("transactional_sms")
    expect(result.quietHoursStart).toBe("22:00")
  })

  it("rejects incomplete toggle group (missing channel)", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "marketing_email", enabled: false }),
    ).toThrow(ValidationError)
  })

  it("rejects incomplete toggle group (missing enabled)", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "marketing_email", channel: "email" }),
    ).toThrow(ValidationError)
  })

  it("rejects incomplete quiet hours group (missing timezone)", () => {
    expect(() =>
      parseUpdatePreferences({ quietHoursStart: "22:00", quietHoursEnd: "07:00" }),
    ).toThrow(ValidationError)
  })

  it("rejects empty body", () => {
    expect(() => parseUpdatePreferences({})).toThrow(ValidationError)
  })

  it("rejects invalid notificationType", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "bad_type", channel: "email", enabled: true }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid channel", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "marketing_email", channel: "fax", enabled: true }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid time format", () => {
    expect(() =>
      parseUpdatePreferences({ quietHoursStart: "25:00", quietHoursEnd: "07:00", timezone: "Europe/Moscow" }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid time format (missing colon)", () => {
    expect(() =>
      parseUpdatePreferences({ quietHoursStart: "2200", quietHoursEnd: "07:00", timezone: "Europe/Moscow" }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid timezone", () => {
    expect(() =>
      parseUpdatePreferences({ quietHoursStart: "22:00", quietHoursEnd: "07:00", timezone: "Not/A/Timezone" }),
    ).toThrow(ValidationError)
  })

  it("rejects mismatched notificationType and channel", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "transactional_email", channel: "sms", enabled: true }),
    ).toThrow(ValidationError)
  })

  it("rejects disabling transactional_email", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "transactional_email", channel: "email", enabled: false }),
    ).toThrow(ValidationError)
    expect(() =>
      parseUpdatePreferences({ notificationType: "transactional_email", channel: "email", enabled: false }),
    ).toThrow("Cannot disable transactional notifications")
  })

  it("rejects disabling transactional_sms", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "transactional_sms", channel: "sms", enabled: false }),
    ).toThrow(ValidationError)
  })

  it("rejects disabling transactional_push", () => {
    expect(() =>
      parseUpdatePreferences({ notificationType: "transactional_push", channel: "push", enabled: false }),
    ).toThrow(ValidationError)
  })

  it("allows enabling transactional_email", () => {
    const result = parseUpdatePreferences({ notificationType: "transactional_email", channel: "email", enabled: true })
    expect(result.enabled).toBe(true)
  })

  it("parses body with quietHoursEnabled: false", () => {
    const result = parseUpdatePreferences({ quietHoursEnabled: false })
    expect(result.quietHoursEnabled).toBe(false)
  })

  it("allows disabling marketing_email", () => {
    const result = parseUpdatePreferences({ notificationType: "marketing_email", channel: "email", enabled: false })
    expect(result.enabled).toBe(false)
  })
})
