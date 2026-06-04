import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTestApp } from "../helpers/create-test-app.js"
import { NotificationType, Channel, Region } from "@/domain/types.js"

const QUIET_HOURS = { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" }

function makePayload(overrides?: Record<string, string>) {
  return {
    userId: "user1",
    notificationType: NotificationType.MARKETING_EMAIL,
    channel: Channel.EMAIL,
    region: Region.EU,
    datetime: "2026-06-03T23:30:00+03:00",
    ...overrides,
  }
}

describe("Scenario 3: quiet hours block marketing, pass transactions", () => {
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

  it("denies marketing notification during quiet hours", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(mocks.userPrefsRepo.findByTypeAndChannel).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: true,
    })
    vi.mocked(mocks.userPrefsRepo.findQuietHours).mockResolvedValue(QUIET_HOURS)

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: makePayload(),
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "deny", reason: "blocked_by_quiet_hours" })
  })

  it("allows transactional notification during quiet hours", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(mocks.userPrefsRepo.findByTypeAndChannel).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.TRANSACTIONAL_EMAIL,
      channel: Channel.EMAIL,
      enabled: true,
    })
    vi.mocked(mocks.userPrefsRepo.findQuietHours).mockResolvedValue(QUIET_HOURS)

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: makePayload({
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
      }),
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "allow" })
  })
})
