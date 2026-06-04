import { describe, it, expect } from "vitest"
import { ValidationError, AppError } from "@/shared/errors.js"

describe("ValidationError", () => {
  it("is an instance of AppError", () => {
    const err = new ValidationError("invalid input")
    expect(err).toBeInstanceOf(AppError)
  })

  it("has status code 422", () => {
    const err = new ValidationError("invalid input")
    expect(err.statusCode).toBe(422)
  })

  it("has correct message", () => {
    const err = new ValidationError("invalid input")
    expect(err.message).toBe("invalid input")
  })

  it("has name 'ValidationError'", () => {
    const err = new ValidationError("invalid input")
    expect(err.name).toBe("ValidationError")
  })
})