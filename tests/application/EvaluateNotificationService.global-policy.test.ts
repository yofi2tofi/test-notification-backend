import { describe, it, expect, vi } from "vitest"
import { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"
import { GlobalPolicyRule } from "@/application/rules/GlobalPolicyRule.js"
import { UserPreferenceRule } from "@/application/rules/UserPreferenceRule.js"
import type { IUserRepository, IGlobalPoliciesRepository, IUserPreferencesRepository, IDefaultPreferencesRepository } from "@/domain/repositories.js"
import type { UserPreference, GlobalPolicy } from "@/domain/types.js"
import { NotificationType, Channel, Region, PreferenceAction } from "@/domain/types.js"

function createMockUserRepo(exists = true): IUserRepository {
  return { exists: vi.fn().mockResolvedValue(exists) }
}

function createMockGlobalPolicyRepo(policy: GlobalPolicy | null): IGlobalPoliciesRepository {
  return {
    findAll: vi.fn(),
    findMatching: vi.fn().mockResolvedValue(policy),
    upsert: vi.fn(),
    delete: vi.fn(),
  }
}

function createMockUserPrefsRepo(pref: UserPreference | null): IUserPreferencesRepository {
  return {
    findForUser: vi.fn(),
    findByTypeAndChannel: vi.fn().mockResolvedValue(pref),
    upsert: vi.fn(),
    delete: vi.fn(),
    findQuietHours: vi.fn().mockResolvedValue(null),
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

const EU_DENY_POLICY: GlobalPolicy = {
  id: "gp1",
  notificationType: NotificationType.MARKETING_SMS,
  channel: Channel.SMS,
  region: Region.EU,
  action: PreferenceAction.DENY,
}

function makePref(enabled: boolean, type: NotificationType = NotificationType.MARKETING_SMS, channel: Channel = Channel.SMS): UserPreference {
  return { userId: "user1", notificationType: type, channel, enabled }
}

const REQUEST = {
  userId: "user1",
  notificationType: NotificationType.MARKETING_SMS,
  channel: Channel.SMS,
  region: Region.EU,
  datetime: "2026-06-03T14:30:00+03:00",
}

describe("EvaluateNotificationService — global policy scenarios", () => {
  const rules = [new GlobalPolicyRule(), new UserPreferenceRule()]

  it("denies marketing_sms in EU even when user has it enabled (global policy wins)", async () => {
    const service = new EvaluateNotificationService(
      createMockUserRepo(true),
      createMockGlobalPolicyRepo(EU_DENY_POLICY),
      createMockUserPrefsRepo(makePref(true)),
      createMockDefaultPrefsRepo(),
      rules,
    )

    const result = await service.execute(REQUEST)

    expect(result).toEqual({ decision: "deny", reason: "blocked_by_global_policy" })
  })

  it("allows marketing_sms in US when user has it enabled (no global policy)", async () => {
    const service = new EvaluateNotificationService(
      createMockUserRepo(true),
      createMockGlobalPolicyRepo(null),
      createMockUserPrefsRepo(makePref(true)),
      createMockDefaultPrefsRepo(),
      rules,
    )

    const result = await service.execute({ ...REQUEST, region: Region.US })

    expect(result).toEqual({ decision: "allow" })
  })

  it("denies marketing_sms in US when user has it disabled (no global policy, user pref)", async () => {
    const service = new EvaluateNotificationService(
      createMockUserRepo(true),
      createMockGlobalPolicyRepo(null),
      createMockUserPrefsRepo(makePref(false)),
      createMockDefaultPrefsRepo(),
      rules,
    )

    const result = await service.execute({ ...REQUEST, region: Region.US })

    expect(result).toEqual({ decision: "deny", reason: "blocked_by_user_preference" })
  })

  it("denies marketing_sms in EU when user also has it disabled (both agree)", async () => {
    const service = new EvaluateNotificationService(
      createMockUserRepo(true),
      createMockGlobalPolicyRepo(EU_DENY_POLICY),
      createMockUserPrefsRepo(makePref(false)),
      createMockDefaultPrefsRepo(),
      rules,
    )

    const result = await service.execute(REQUEST)

    expect(result).toEqual({ decision: "deny", reason: "blocked_by_global_policy" })
  })

  it("allows transactional_email in EU when user has it enabled (no matching global policy)", async () => {
    const service = new EvaluateNotificationService(
      createMockUserRepo(true),
      createMockGlobalPolicyRepo(null),
      createMockUserPrefsRepo(makePref(true, NotificationType.TRANSACTIONAL_EMAIL, Channel.EMAIL)),
      createMockDefaultPrefsRepo(),
      rules,
    )

    const result = await service.execute({
      ...REQUEST,
      notificationType: NotificationType.TRANSACTIONAL_EMAIL,
      channel: Channel.EMAIL,
    })

    expect(result).toEqual({ decision: "allow" })
  })
})
