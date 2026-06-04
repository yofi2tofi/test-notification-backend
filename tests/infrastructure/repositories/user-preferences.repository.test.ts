import { describe, it, expect, vi, beforeEach } from "vitest"
import { NotificationType, Channel } from "@/domain/types.js"

vi.mock("@/infrastructure/db/client.js", () => ({
  prisma: {
    userPreference: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
    quietHours: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
    },
    $transaction: vi.fn((fn: (tx: any) => Promise<unknown>) => fn({
      userPreference: {
        upsert: vi.fn(),
      },
      quietHours: {
        upsert: vi.fn(),
      },
    })),
  },
}))

import { prisma } from "@/infrastructure/db/client.js"
import { UserPreferencesRepository } from "@/infrastructure/repositories/user-preferences.repository.js"

describe("UserPreferencesRepository", () => {
  let repo: UserPreferencesRepository

  beforeEach(() => {
    vi.clearAllMocks()
    repo = new UserPreferencesRepository()
  })

  describe("findForUser", () => {
    it("returns all preferences for a user", async () => {
      vi.mocked(prisma.userPreference.findMany).mockResolvedValue([
        { id: "1", userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { id: "2", userId: "user1", notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: false },
      ])

      const result = await repo.findForUser("user1")

      expect(result).toEqual([
        { userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { userId: "user1", notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: false },
      ])
    })

    it("returns empty array when no preferences exist", async () => {
      vi.mocked(prisma.userPreference.findMany).mockResolvedValue([])

      const result = await repo.findForUser("user1")

      expect(result).toEqual([])
    })
  })

  describe("findByTypeAndChannel", () => {
    it("returns preference when found", async () => {
      vi.mocked(prisma.userPreference.findUnique).mockResolvedValue({
        id: "1", userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })

      const result = await repo.findByTypeAndChannel("user1", NotificationType.TRANSACTIONAL_EMAIL, Channel.EMAIL)

      expect(result).toEqual({
        userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })
    })

    it("returns null when not found", async () => {
      vi.mocked(prisma.userPreference.findUnique).mockResolvedValue(null)

      const result = await repo.findByTypeAndChannel("user1", NotificationType.MARKETING_EMAIL, Channel.EMAIL)

      expect(result).toBeNull()
    })
  })

  describe("upsert", () => {
    it("upserts preference and quiet hours when provided via transaction", async () => {
      const txUserPreferenceUpsert = vi.fn().mockResolvedValue({
        id: "1", userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false,
      })
      const txQuietHoursUpsert = vi.fn().mockResolvedValue({
        id: "1", userId: "user1", enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow",
      })

      vi.mocked(prisma.$transaction).mockImplementation(async (fn: (tx: any) => Promise<unknown>) => {
        const tx = {
          userPreference: { upsert: txUserPreferenceUpsert },
          quietHours: { upsert: txQuietHoursUpsert },
        }
        return fn(tx)
      })

      const result = await repo.upsert({
        userId: "user1",
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
        channel: Channel.EMAIL,
        enabled: false,
        quietHours: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
      })

      expect(result).toEqual({
        userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false,
      })
      expect(txUserPreferenceUpsert).toHaveBeenCalledWith({
        where: { userId_notificationType_channel: { userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL } },
        update: { enabled: false },
        create: { userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false },
      })
      expect(txQuietHoursUpsert).toHaveBeenCalledWith({
        where: { userId: "user1" },
        update: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
        create: { userId: "user1", enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
      })
    })

    it("upserts preference without quiet hours when not provided via transaction", async () => {
      const txUserPreferenceUpsert = vi.fn().mockResolvedValue({
        id: "1", userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })
      const txQuietHoursUpsert = vi.fn()

      vi.mocked(prisma.$transaction).mockImplementation(async (fn: (tx: any) => Promise<unknown>) => {
        const tx = {
          userPreference: { upsert: txUserPreferenceUpsert },
          quietHours: { upsert: txQuietHoursUpsert },
        }
        return fn(tx)
      })

      const result = await repo.upsert({
        userId: "user1",
        notificationType: NotificationType.TRANSACTIONAL_EMAIL,
        channel: Channel.EMAIL,
        enabled: true,
      })

      expect(result).toEqual({
        userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })
      expect(txQuietHoursUpsert).not.toHaveBeenCalled()
    })
  })

  describe("delete", () => {
    it("deletes preference by composite key", async () => {
      vi.mocked(prisma.userPreference.delete).mockResolvedValue({
        id: "1", userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })

      await repo.delete("user1", NotificationType.TRANSACTIONAL_EMAIL, Channel.EMAIL)

      expect(prisma.userPreference.delete).toHaveBeenCalledWith({
        where: { userId_notificationType_channel: { userId: "user1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL } },
      })
    })
  })

  describe("findQuietHours", () => {
    it("returns quiet hours when found", async () => {
      vi.mocked(prisma.quietHours.findUnique).mockResolvedValue({
        id: "1", userId: "user1", enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow",
      })

      const result = await repo.findQuietHours("user1")

      expect(result).toEqual({ enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" })
      expect(prisma.quietHours.findUnique).toHaveBeenCalledWith({ where: { userId: "user1" } })
    })

    it("returns null when no quiet hours exist", async () => {
      vi.mocked(prisma.quietHours.findUnique).mockResolvedValue(null)

      const result = await repo.findQuietHours("user1")

      expect(result).toBeNull()
    })
  })

  describe("setQuietHours", () => {
    it("upserts quiet hours via helper", async () => {
      vi.mocked(prisma.quietHours.upsert).mockResolvedValue({
        id: "1", userId: "user1", enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow",
      })

      await repo.setQuietHours("user1", { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" })

      expect(prisma.quietHours.upsert).toHaveBeenCalledWith({
        where: { userId: "user1" },
        update: { enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
        create: { userId: "user1", enabled: true, start: "22:00", end: "07:00", timezone: "Europe/Moscow" },
      })
    })
  })
})
