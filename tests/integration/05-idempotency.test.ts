import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTestApp } from "../helpers/create-test-app.js"
import { NotificationType, Channel } from "@/domain/types.js"

describe("Scenario 5: idempotency — repeated update produces same result", () => {
  let app: ReturnType<typeof createTestApp>["app"]
  let mocks: ReturnType<typeof createTestApp>["mocks"]

  beforeEach(async () => {
    vi.clearAllMocks()
    const testApp = createTestApp()
    app = testApp.app
    mocks = testApp.mocks
    await app.ready()
  })

  afterEach(async () => {
    await app.close()
  })

  it("returns identical response on repeated POST with same body", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.userPrefsRepo.upsert).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })
    vi.mocked(mocks.userPrefsRepo.findForUser).mockResolvedValue([
      {
        userId: "user1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        enabled: false,
      },
    ])

    const body = {
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    }

    const res1 = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: body,
    })
    const res2 = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: body,
    })

    expect(res1.statusCode).toBe(200)
    expect(res2.statusCode).toBe(200)
    expect(res1.json()).toEqual(res2.json())
    expect(mocks.userPrefsRepo.upsert).toHaveBeenCalledTimes(2)
  })
})
