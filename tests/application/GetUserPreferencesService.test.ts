import { describe, it, expect, vi, beforeEach } from "vitest"
import { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import type { IUserRepository, IUserPreferencesRepository, IDefaultPreferencesRepository } from "@/domain/repositories.js"
import { NotificationType, Channel } from "@/domain/types.js"

function createMockUserRepo(): IUserRepository {
  return { exists: vi.fn() }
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

const ALL_DEFAULTS = [
  { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
  { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: true },
  { notificationType: NotificationType.TRANSACTIONAL_SMS, channel: Channel.SMS, enabled: true },
  { notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: true },
  { notificationType: NotificationType.TRANSACTIONAL_PUSH, channel: Channel.PUSH, enabled: true },
  { notificationType: NotificationType.MARKETING_PUSH, channel: Channel.PUSH, enabled: true },
]

describe("GetUserPreferencesService", () => {
  let service: GetUserPreferencesService
  let userRepo: IUserRepository
  let userPrefsRepo: IUserPreferencesRepository
  let defaultPrefsRepo: IDefaultPreferencesRepository

  beforeEach(() => {
    vi.clearAllMocks()
    userRepo = createMockUserRepo()
    userPrefsRepo = createMockUserPrefsRepo()
    defaultPrefsRepo = createMockDefaultPrefsRepo()
    service = new GetUserPreferencesService(userRepo, userPrefsRepo, defaultPrefsRepo)
    vi.mocked(defaultPrefsRepo.findAll).mockResolvedValue(ALL_DEFAULTS)
  })

  it("returns defaults when user does not exist (virtual user)", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(false)

    const result = await service.execute("nonexistent")

    expect(result.preferences).toHaveLength(6)
    expect(result.quietHours).toBeNull()
    expect(result.preferences).toEqual(
      expect.arrayContaining(ALL_DEFAULTS.map((d) => expect.objectContaining(d))),
    )
  })

  it("returns all defaults for new user (no user preferences)", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.findForUser).mockResolvedValue([])
    vi.mocked(userPrefsRepo.findQuietHours).mockResolvedValue(null)

    const result = await service.execute("newuser")

    expect(result.preferences).toHaveLength(6)
    expect(result.quietHours).toBeNull()
    expect(result.preferences).toEqual(
      expect.arrayContaining(ALL_DEFAULTS.map((d) => expect.objectContaining(d))),
    )
  })

  it("merges user overrides on top of defaults", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.findQuietHours).mockResolvedValue(null)
    vi.mocked(userPrefsRepo.findForUser).mockResolvedValue([
      {
        userId: "user1",
        notificationType: NotificationType.MARKETING_EMAIL,
        channel: Channel.EMAIL,
        enabled: false,
      },
    ])

    const result = await service.execute("user1")

    const marketingEmail = result.preferences.find(
      (p) => p.notificationType === NotificationType.MARKETING_EMAIL && p.channel === Channel.EMAIL,
    )
    expect(marketingEmail?.enabled).toBe(false)

    const transactionalEmail = result.preferences.find(
      (p) => p.notificationType === NotificationType.TRANSACTIONAL_EMAIL && p.channel === Channel.EMAIL,
    )
    expect(transactionalEmail?.enabled).toBe(true)
  })

  it("includes quietHours when user has them", async () => {
    const quietHours = { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" }
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.findForUser).mockResolvedValue([
      {
        userId: "user1",
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
        channel: Channel.EMAIL,
        enabled: true,
      },
    ])
    vi.mocked(userPrefsRepo.findQuietHours).mockResolvedValue(quietHours)

    const result = await service.execute("user1")

    expect(result.quietHours).toEqual(quietHours)
  })

  it("returns quietHours as null when user has no quiet hours", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.findForUser).mockResolvedValue([])
    vi.mocked(userPrefsRepo.findQuietHours).mockResolvedValue(null)

    const result = await service.execute("newuser")

    expect(result.quietHours).toBeNull()
  })
})
