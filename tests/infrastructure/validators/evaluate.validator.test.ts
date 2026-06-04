import { describe, it, expect } from "vitest"
import { parseEvaluateRequest } from "@/infrastructure/validators/evaluate.validator.js"
import { ValidationError } from "@/shared/errors.js"

describe("parseEvaluateRequest", () => {
  it("parses valid request with all fields", () => {
    const result = parseEvaluateRequest({
      userId: "user1",
      notificationType: "marketing_email",
      channel: "email",
      region: "EU",
      datetime: "2026-06-03T14:30:00+03:00",
    })
    expect(result).toEqual({
      userId: "user1",
      notificationType: "marketing_email",
      channel: "email",
      region: "EU",
      datetime: "2026-06-03T14:30:00+03:00",
    })
  })

  it("parses valid request with UTC datetime", () => {
    const result = parseEvaluateRequest({
      userId: "user1",
      notificationType: "transactional_sms",
      channel: "sms",
      region: "US",
      datetime: "2026-06-03T14:30:00Z",
    })
    expect(result.datetime).toBe("2026-06-03T14:30:00Z")
  })

  it("rejects missing userId", () => {
    expect(() =>
      parseEvaluateRequest({
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects missing notificationType", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid notificationType", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "invalid_type",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid channel", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "marketing_email",
        channel: "fax",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid region", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "AFRICA",
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects invalid datetime format", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "not-a-date",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects empty body", () => {
    expect(() => parseEvaluateRequest({})).toThrow(ValidationError)
  })

  it("rejects datetime without offset", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00",
      }),
    ).toThrow(ValidationError)
  })

  it("rejects extra fields", () => {
    expect(() =>
      parseEvaluateRequest({
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
        extraField: "value",
      }),
    ).toThrow(ValidationError)
  })
})
