import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import Fastify, { type FastifyInstance } from "fastify"
import { NotFoundError, ValidationError } from "@/shared/errors.js"
import { preferencesRoutes } from "@/infrastructure/http/routes/preferences.routes.js"
import type { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import type { UpdateUserPreferencesService } from "@/application/UpdateUserPreferencesService.js"
import type { PreferencesResponse } from "@/domain/types.js"
import { NotificationType, Channel } from "@/domain/types.js"

function createMockService() {
  return {
    execute: vi.fn(),
  } as unknown as GetUserPreferencesService
}

function createMockUpdateService() {
  return {
    execute: vi.fn(),
  } as unknown as UpdateUserPreferencesService
}

describe("GET /users/:id/preferences", () => {
  let app: FastifyInstance
  let mockService: ReturnType<typeof createMockService>

  beforeEach(async () => {
    app = Fastify()
    mockService = createMockService()
    app.register(preferencesRoutes, {
      service: mockService,
      updateService: createMockUpdateService(),
    })
    app.setErrorHandler((error, request, reply) => {
      if (error instanceof NotFoundError) {
        reply.code(404).send({ error: error.message, statusCode: 404 })
        return
      }
      reply.send(error)
    })
    await app.ready()
  })

  afterEach(async () => {
    await app.close()
  })

  it("returns 200 with preferences for valid user", async () => {
    const response: PreferencesResponse = {
      preferences: [
        { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: true },
      ],
      quietHours: null,
    }
    vi.mocked(mockService.execute).mockResolvedValue(response)

    const res = await app.inject({
      method: "GET",
      url: "/users/user1/preferences",
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(response)
    expect(mockService.execute).toHaveBeenCalledWith("user1")
  })

  it("returns 200 with defaults for unknown user (virtual user)", async () => {
    const response: PreferencesResponse = {
      preferences: [
        { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false },
      ],
      quietHours: null,
    }
    vi.mocked(mockService.execute).mockResolvedValue(response)

    const res = await app.inject({
      method: "GET",
      url: "/users/nonexistent/preferences",
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(response)
  })

  it("passes id param to service and returns result", async () => {
    const response: PreferencesResponse = {
      preferences: [],
      quietHours: null,
    }
    vi.mocked(mockService.execute).mockResolvedValue(response)

    const res = await app.inject({
      method: "GET",
      url: "/users/some-user-id/preferences",
    })

    expect(res.statusCode).toBe(200)
    expect(mockService.execute).toHaveBeenCalledWith("some-user-id")
  })
})

describe("POST /users/:id/preferences", () => {
  let app: FastifyInstance
  let mockGetService: ReturnType<typeof createMockService>
  let mockUpdateService: ReturnType<typeof createMockUpdateService>

  beforeEach(async () => {
    app = Fastify()
    mockGetService = createMockService()
    mockUpdateService = createMockUpdateService()
    app.register(preferencesRoutes, {
      service: mockGetService,
      updateService: mockUpdateService,
    })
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

  it("returns 200 with updated preferences for valid toggle", async () => {
    const response: PreferencesResponse = {
      preferences: [
        { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false },
      ],
      quietHours: null,
    }
    vi.mocked(mockUpdateService.execute).mockResolvedValue(response)

    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: {
        notificationType: "marketing_email",
        channel: "email",
        enabled: false,
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(response)
  })

  it("returns 200 with updated preferences for valid quiet hours", async () => {
    const response: PreferencesResponse = {
      preferences: [],
      quietHours: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
    }
    vi.mocked(mockUpdateService.execute).mockResolvedValue(response)

    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: {
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        timezone: "Europe/Moscow",
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(response)
  })

  it("returns 422 for incomplete toggle group", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: { notificationType: "marketing_email", enabled: false },
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 422 for invalid notificationType", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: { notificationType: "bad_type", channel: "email", enabled: true },
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 422 for invalid time format", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: { quietHoursStart: "25:00", quietHoursEnd: "07:00", timezone: "Europe/Moscow" },
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 422 for empty body", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: {},
    })

    expect(res.statusCode).toBe(422)
  })

  it("returns 404 for non-existent user", async () => {
    vi.mocked(mockUpdateService.execute).mockRejectedValue(new NotFoundError("User", "nonexistent"))

    const res = await app.inject({
      method: "POST",
      url: "/users/nonexistent/preferences",
      payload: {
        notificationType: "marketing_email",
        channel: "email",
        enabled: false,
      },
    })

    expect(res.statusCode).toBe(404)
    expect(res.json()).toEqual({
      error: "User with id 'nonexistent' not found",
      statusCode: 404,
    })
  })

  it("logs preference_updated event for toggle", async () => {
    const logEntries: unknown[] = []
    // Use a writable stream to capture pino log output
    const stream = {
      write: (data: string) => {
        const parsed = JSON.parse(data)
        logEntries.push(parsed)
      },
    } as NodeJS.WritableStream
    const logApp = Fastify({
      logger: {
        level: 'info',
        stream,
      },
    })

    const logGetService = createMockService()
    const logUpdateService = createMockUpdateService()
    logApp.register(preferencesRoutes, {
      service: logGetService,
      updateService: logUpdateService,
    })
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

    vi.mocked(logUpdateService.execute).mockResolvedValue({
      preferences: [
        { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
      ],
      quietHours: null,
    })

    await logApp.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: { notificationType: "marketing_email", channel: "email", enabled: false },
    })

    expect(logEntries).toContainEqual(
      expect.objectContaining({
        event: "preference_updated",
        userId: "user1",
        notificationType: "marketing_email",
        channel: "email",
        enabled: false,
      })
    )

    await logApp.close()
  })
})
