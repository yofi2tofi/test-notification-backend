import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTestApp } from "../helpers/create-test-app.js"

describe("Scenario 1: default preferences for new user", () => {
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

  it("returns system defaults for existing user with no saved preferences", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.userPrefsRepo.findForUser).mockResolvedValue([])
    vi.mocked(mocks.userPrefsRepo.findQuietHours).mockResolvedValue(null)

    const res = await app.inject({
      method: "GET",
      url: "/users/newuser/preferences",
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.preferences).toHaveLength(6)
    expect(body.quietHours).toBeNull()

    const txEmail = body.preferences.find((p: { notificationType: string; channel: string }) => p.notificationType === "transactional_email" && p.channel === "email")
    expect(txEmail?.enabled).toBe(true)

    const mkEmail = body.preferences.find((p: { notificationType: string; channel: string }) => p.notificationType === "marketing_email" && p.channel === "email")
    expect(mkEmail?.enabled).toBe(false)
  })

  it("returns system defaults for nonexistent user (virtual user)", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(false)

    const res = await app.inject({
      method: "GET",
      url: "/users/ghost/preferences",
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.preferences).toHaveLength(6)
    expect(body.quietHours).toBeNull()
  })
})
