import { describe, it, expect, vi, beforeEach } from "vitest"
import { UpdateUserPreferencesService } from "@/application/UpdateUserPreferencesService.js"
import type { IUserRepository } from "@/domain/repositories.js"
import type { IUserPreferencesRepository } from "@/domain/repositories.js"
import { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import type { IDefaultPreferencesRepository } from "@/domain/repositories.js"
import { NotFoundError } from "@/shared/errors.js"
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

const GET_RESPONSE = {
  preferences: [
    { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
    { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false },
    { notificationType: NotificationType.TRANSACTIONAL_SMS, channel: Channel.SMS, enabled: true },
    { notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: true },
    { notificationType: NotificationType.TRANSACTIONAL_PUSH, channel: Channel.PUSH, enabled: true },
    { notificationType: NotificationType.MARKETING_PUSH, channel: Channel.PUSH, enabled: true },
  ],
  quietHours: null,
}

describe("UpdateUserPreferencesService", () => {
  let service: UpdateUserPreferencesService
  let userRepo: IUserRepository
  let userPrefsRepo: IUserPreferencesRepository
  let defaultPrefsRepo: IDefaultPreferencesRepository
  let getPrefsService: GetUserPreferencesService

  beforeEach(() => {
    vi.clearAllMocks()
    userRepo = createMockUserRepo()
    userPrefsRepo = createMockUserPrefsRepo()
    defaultPrefsRepo = createMockDefaultPrefsRepo()
    vi.mocked(defaultPrefsRepo.findAll).mockResolvedValue(GET_RESPONSE.preferences.map((p) => ({
      notificationType: p.notificationType,
      channel: p.channel,
      enabled: p.enabled,
    })))
    getPrefsService = new GetUserPreferencesService(userRepo, userPrefsRepo, defaultPrefsRepo)
    vi.mocked(userPrefsRepo.findForUser).mockResolvedValue([
      { userId: "user1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false },
    ])
    vi.mocked(userPrefsRepo.findQuietHours).mockResolvedValue(null)
    service = new UpdateUserPreferencesService(userRepo, userPrefsRepo, getPrefsService)
  })

  it("throws NotFoundError when user does not exist", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(false)

    await expect(
      service.execute("nonexistent", { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false }),
    ).rejects.toThrow(NotFoundError)
  })

  it("calls upsert when toggle group provided", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.upsert).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })

    await service.execute("user1", { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false })

    expect(userPrefsRepo.upsert).toHaveBeenCalledWith({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })
  })

  it("calls setQuietHours when quiet hours group provided", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)

    await service.execute("user1", {
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "Europe/Moscow",
    })

    expect(userPrefsRepo.setQuietHours).toHaveBeenCalledWith("user1", {
      enabled: true,
      start: "22:00",
      end: "07:00",
      timezone: "Europe/Moscow",
    })
  })

  it("disables quiet hours when quietHoursEnabled is false", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    const executeSpy = vi.spyOn(getPrefsService, "execute").mockResolvedValue(GET_RESPONSE)

    await service.execute("user1", { quietHoursEnabled: false })

    expect(userPrefsRepo.setQuietHours).toHaveBeenCalledWith("user1", {
      enabled: false,
      start: "00:00",
      end: "00:00",
      timezone: "UTC",
    })
    executeSpy.mockRestore()
  })

  it("handles both toggle and quiet hours in single request", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.upsert).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })

    await service.execute("user1", {
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "Europe/Moscow",
    })

    expect(userPrefsRepo.upsert).toHaveBeenCalled()
    expect(userPrefsRepo.setQuietHours).toHaveBeenCalled()
  })

  it("returns merged preferences via GetUserPreferencesService", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.upsert).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })

    const result = await service.execute("user1", {
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })

    expect(result.preferences).toHaveLength(6)
    expect(result).toEqual(expect.objectContaining(GET_RESPONSE))
  })

  it("is idempotent — repeated call produces same result", async () => {
    vi.mocked(userRepo.exists).mockResolvedValue(true)
    vi.mocked(userPrefsRepo.upsert).mockResolvedValue({
      userId: "user1",
      notificationType: NotificationType.MARKETING_EMAIL,
      channel: Channel.EMAIL,
      enabled: false,
    })

    const body = { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false }

    const result1 = await service.execute("user1", body)
    const result2 = await service.execute("user1", body)

    expect(result1).toEqual(result2)
  })
})
