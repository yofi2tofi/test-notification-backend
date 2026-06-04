import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import Fastify, { type FastifyInstance } from "fastify"
import { NotFoundError, ValidationError } from "@/shared/errors.js"
import { evaluateRoutes } from "@/infrastructure/http/routes/evaluate.routes.js"
import type { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"

function createMockService(): EvaluateNotificationService {
  return {
    execute: vi.fn(),
  } as unknown as EvaluateNotificationService
}

describe("POST /evaluate", () => {
  let app: FastifyInstance
  let mockService: ReturnType<typeof createMockService>

  beforeEach(async () => {
    app = Fastify()
    mockService = createMockService()
    app.register(evaluateRoutes, { service: mockService })
    app.setErrorHandler((error, request, reply) => {
      if (error instanceof NotFoundError) {
        reply.code(404).send({ error: error.message, statusCode: 404 })
        return
      }
      if (error instanceof ValidationError) {
        reply.code(422).send({ error: error.message, statusCode: 422 })
        return
      }
      reply.send(error)
    })
    await app.ready()
  })

  afterEach(async () => {
    await app.close()
  })

  it("returns 200 with deny decision", async () => {
    vi.mocked(mockService.execute).mockResolvedValue({
      decision: "deny",
      reason: "blocked_by_global_policy",
    })

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: {
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "deny", reason: "blocked_by_global_policy" })
  })

  it("returns 200 with allow decision (no reason field)", async () => {
    vi.mocked(mockService.execute).mockResolvedValue({ decision: "allow" })

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: {
        userId: "user1",
        notificationType: "transactional_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "allow" })
    expect(res.json()).not.toHaveProperty("reason")
  })

  it("returns 422 for missing fields", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: { userId: "user1" },
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 422 for invalid notificationType", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: {
        userId: "user1",
        notificationType: "invalid_type",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      },
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 422 for empty body", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: {},
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 404 for nonexistent user", async () => {
    vi.mocked(mockService.execute).mockRejectedValue(new NotFoundError("User", "nonexistent"))

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: {
        userId: "nonexistent",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      },
    })

    expect(res.statusCode).toBe(404)
    expect(res.json()).toEqual({
      error: "User with id 'nonexistent' not found",
      statusCode: 404,
    })
  })

  it("logs evaluate_decision event", async () => {
    const logEntries: unknown[] = []
    const stream = {
      write: (data: string) => {
        logEntries.push(JSON.parse(data))
      },
    } as NodeJS.WritableStream
    const logApp = Fastify({
      logger: { level: "info", stream },
    })

    const logService = createMockService()
    vi.mocked(logService.execute).mockResolvedValue({
      decision: "deny",
      reason: "blocked_by_quiet_hours",
    })
    logApp.register(evaluateRoutes, { service: logService })
    logApp.setErrorHandler((error, request, reply) => {
      if (error instanceof NotFoundError) {
        reply.code(404).send({ error: error.message, statusCode: 404 })
        return
      }
      if (error instanceof ValidationError) {
        reply.code(422).send({ error: error.message, statusCode: 422 })
        return
      }
      reply.send(error)
    })
    await logApp.ready()

    await logApp.inject({
      method: "POST",
      url: "/evaluate",
      payload: {
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        datetime: "2026-06-03T14:30:00+03:00",
      },
    })

    expect(logEntries).toContainEqual(
      expect.objectContaining({
        event: "evaluate_decision",
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        region: "EU",
        decision: "deny",
        reason: "blocked_by_quiet_hours",
      }),
    )

    await logApp.close()
  })
})
