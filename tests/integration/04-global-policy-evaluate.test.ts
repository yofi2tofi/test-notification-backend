import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createTestApp } from "../helpers/create-test-app.js"
import { PreferenceAction, NotificationType, Channel, Region } from "@/domain/types.js"

const EU_DENY_POLICY = {
  id: "gp1",
  notificationType: NotificationType.MARKETING_SMS,
  channel: Channel.SMS,
  region: Region.EU,
  action: PreferenceAction.DENY,
}

const EVALUATE_REQUEST = {
  userId: "user1",
  notificationType: NotificationType.MARKETING_SMS,
  channel: Channel.SMS,
  region: Region.EU,
  datetime: "2026-06-03T14:30:00+03:00",
}

function makePref(enabled: boolean) {
  return {
    userId: "user1",
    notificationType: NotificationType.MARKETING_SMS,
    channel: Channel.SMS,
    enabled,
  }
}

describe("Scenario 4: global policy by region blocks sending", () => {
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

  it("denies marketing_sms in EU due to global policy", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.globalPolicyRepo.findMatching).mockResolvedValue(EU_DENY_POLICY)
    vi.mocked(mocks.userPrefsRepo.findByTypeAndChannel).mockResolvedValue(makePref(true))

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: EVALUATE_REQUEST,
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "deny", reason: "blocked_by_global_policy" })
  })

  it("allows marketing_sms in US when no global policy exists", async () => {
    vi.mocked(mocks.userRepo.exists).mockResolvedValue(true)
    vi.mocked(mocks.globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(mocks.userPrefsRepo.findByTypeAndChannel).mockResolvedValue(makePref(true))

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: { ...EVALUATE_REQUEST, region: Region.US },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ decision: "allow" })
  })
})
