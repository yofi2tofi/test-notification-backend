import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTestApp } from "../helpers/create-test-app.js"
import { NotificationType, Channel } from "@/domain/types.js"

describe("Scenario 2: update preferences reflects in response", () => {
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

  it("disables marketing_email and returns merged preferences", async () => {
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

    const res = await app.inject({
      method: "POST",
      url: "/users/user1/preferences",
      payload: {
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        enabled: false,
      },
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.preferences).toHaveLength(6)

    const mkEmail = body.preferences.find((p: { notificationType: string; channel: string }) => p.notificationType === "marketing_email" && p.channel === "email")
    expect(mkEmail?.enabled).toBe(false)

    const txEmail = body.preferences.find((p: { notificationType: string; channel: string }) => p.notificationType === "transactional_email" && p.channel === "email")
    expect(txEmail?.enabled).toBe(true)
  })
})
