import { describe, it, expect, vi, beforeEach } from "vitest"
import { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"
import type { IEvaluateRule, EvaluateContext, EvaluateResult } from "@/domain/rules.js"
import type { IUserRepository, IGlobalPoliciesRepository, IUserPreferencesRepository, IDefaultPreferencesRepository } from "@/domain/repositories.js"
import type { UserPreference, DefaultPreference, GlobalPolicy } from "@/domain/types.js"
import { PreferenceAction, NotificationType, Channel, Region } from "@/domain/types.js"
import { NotFoundError } from "@/shared/errors.js"

function createMockUserRepo(): IUserRepository {
  return { exists: vi.fn() }
}

function createMockGlobalPolicyRepo(): IGlobalPoliciesRepository {
  return { findAll: vi.fn(), findMatching: vi.fn(), upsert: vi.fn(), delete: vi.fn() }
}

function createMockUserPrefsRepo(): IUserPreferencesRepository {
  return {
    findForUser: vi.fn(),
    findByTypeAndChannel: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
    findQuietHours: vi.fn(),
    setQuietHours: vi.fn(),
  }
}

function createMockDefaultPrefsRepo(): IDefaultPreferencesRepository {
  return {
    findAll: vi.fn(),
    findByTypeAndChannel: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  }
}

class MockRule implements IEvaluateRule {
  constructor(private readonly result: EvaluateResult | null) {}
  check(_ctx: EvaluateContext): EvaluateResult | null {
    return this.result
  }
}

const DEFAULT_PREF: DefaultPreference = {
  notificationType: NotificationType.MARKETING_EMAIL,
  channel: Channel.EMAIL,
  enabled: true,
}

const USER_PREF: UserPreference = {
  userId: "user1",
  notificationType: NotificationType.MARKETING_EMAIL,
  channel: Channel.EMAIL,
  enabled: true,
}

const DENY_POLICY: GlobalPolicy = {
  id: "gp1",
  notificationType: NotificationType.MARKETING_EMAIL,
  channel: Channel.EMAIL,
  region: Region.EU,
  action: PreferenceAction.DENY,
}

describe("EvaluateNotificationService", () => {
  let userRepo: IUserRepository
  let globalPolicyRepo: IGlobalPoliciesRepository
  let userPrefsRepo: IUserPreferencesRepository
  let defaultPrefsRepo: IDefaultPreferencesRepository
  let service: EvaluateNotificationService

  beforeEach(() => {
    vi.clearAllMocks()
    userRepo = createMockUserRepo()
    globalPolicyRepo = createMockGlobalPolicyRepo()
    userPrefsRepo = createMockUserPrefsRepo()
    defaultPrefsRepo = createMockDefaultPrefsRepo()
  })

  it("allows virtual user with default preferences when user does not exist", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(false)
    vi.mocked(defaultPrefsRepo.findByTypeAndChannel).mockResolvedValue(DEFAULT_PREF)

    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [])
    const result = await service.execute({
      userId: "nonexistent",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(result).toEqual({ decision: "allow" })
  })

  it("short-circuits on first deny (global policy)", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(globalPolicyRepo.findMatching).mockResolvedValue(DENY_POLICY)
    vi.mocked(userPrefsRepo.findByTypeAndChannel).mockResolvedValue(USER_PREF)

    const denyRule = new MockRule({ decision: "deny", reason: "test_deny" })
    const neverCalledRule = new MockRule({ decision: "deny", reason: "should_not_reach" })
    const spy = vi.spyOn(neverCalledRule, "check")

    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [denyRule, neverCalledRule])
    const result = await service.execute({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(result).toEqual({ decision: "deny", reason: "test_deny" })
    expect(spy).not.toHaveBeenCalled()
  })

  it("returns allow when all rules pass", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(userPrefsRepo.findByTypeAndChannel).mockResolvedValue(USER_PREF)

    const passRule = new MockRule(null)

    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [passRule, passRule])
    const result = await service.execute({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(result).toEqual({ decision: "allow" })
  })

  it("returns deny with correct reason from specific rule", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(userPrefsRepo.findByTypeAndChannel).mockResolvedValue(USER_PREF)

    const passRule = new MockRule(null)
    const denyRule = new MockRule({ decision: "deny", reason: "blocked_by_user_preference" })

    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [passRule, denyRule])
    const result = await service.execute({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(result).toEqual({ decision: "deny", reason: "blocked_by_user_preference" })
  })

  it("fetches global policy and user preference in parallel", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(userPrefsRepo.findByTypeAndChannel).mockResolvedValue(USER_PREF)

    const passRule = new MockRule(null)
    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [passRule])

    await service.execute({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(globalPolicyRepo.findMatching).toHaveBeenCalledWith(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)
    expect(userPrefsRepo.findByTypeAndChannel).toHaveBeenCalledWith("user1", NotificationType.MARKETING_EMAIL, Channel.EMAIL)
  })

  it("throws NotFoundError when no default preference exists for virtual user", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(false)
    vi.mocked(defaultPrefsRepo.findByTypeAndChannel).mockResolvedValue(null)

    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [])
    await expect(
      service.execute({
        userId: "nonexistent",
        notificationType: "unknown_type" as NotificationType,
        channel: "email" as Channel,
        region: "EU" as Region,
        datetime: "2026-06-03T14:30:00+03:00",
      }),
    ).rejects.toThrow(NotFoundError)
  })

  it("falls back to default preference when user has no preference", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(globalPolicyRepo.findMatching).mockResolvedValue(null)
    vi.mocked(userPrefsRepo.findByTypeAndChannel).mockResolvedValue(null)
    vi.mocked(defaultPrefsRepo.findByTypeAndChannel).mockResolvedValue(DEFAULT_PREF)

    const passRule = new MockRule(null)
    service = new EvaluateNotificationService(userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo, [passRule])

    const result = await service.execute({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      region: Region.EU,
      datetime: "2026-06-03T14:30:00+03:00",
    })

    expect(result).toEqual({ decision: "allow" })
    expect(defaultPrefsRepo.findByTypeAndChannel).toHaveBeenCalledWith(NotificationType.MARKETING_EMAIL, Channel.EMAIL)
  })
})
