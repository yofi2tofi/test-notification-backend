import { describe, it, expect, vi, beforeEach } from "vitest"
import { NotificationType, Channel } from "@/domain/types.js"

vi.mock("@/infrastructure/db/client.js", () => ({
  prisma: {
    defaultPreference: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
  },
}))

import { prisma } from "@/infrastructure/db/client.js"
import { DefaultPreferencesRepository } from "@/infrastructure/repositories/default-preferences.repository.js"

describe("DefaultPreferencesRepository", () => {
  let repo: DefaultPreferencesRepository

  beforeEach(() => {
    vi.clearAllMocks()
    repo = new DefaultPreferencesRepository()
  })

  describe("findAll", () => {
    it("returns all default preferences mapped to domain types", async () => {
      vi.mocked(prisma.defaultPreference.findMany).mockResolvedValue([
        { id: "1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { id: "2", notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: false },
      ])

      const result = await repo.findAll()

      expect(result).toEqual([
        { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
        { notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: false },
      ])
      expect(prisma.defaultPreference.findMany).toHaveBeenCalledOnce()
    })

    it("returns empty array when no defaults exist", async () => {
      vi.mocked(prisma.defaultPreference.findMany).mockResolvedValue([])

      const result = await repo.findAll()

      expect(result).toEqual([])
    })
  })

  describe("findByTypeAndChannel", () => {
    it("returns matching default preference", async () => {
      vi.mocked(prisma.defaultPreference.findUnique).mockResolvedValue({
        id: "1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })

      const result = await repo.findByTypeAndChannel(NotificationType.TRANSACTIONAL_EMAIL, Channel.EMAIL)

      expect(result).toEqual({ notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true })
      expect(prisma.defaultPreference.findUnique).toHaveBeenCalledWith({
        where: { notificationType_channel: { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL } },
      })
    })

    it("returns null when no match found", async () => {
      vi.mocked(prisma.defaultPreference.findUnique).mockResolvedValue(null)

      const result = await repo.findByTypeAndChannel(NotificationType.MARKETING_EMAIL, Channel.EMAIL)

      expect(result).toBeNull()
    })
  })

  describe("upsert", () => {
    it("creates new default preference when it does not exist", async () => {
      vi.mocked(prisma.defaultPreference.upsert).mockResolvedValue({
        id: "1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })

      const result = await repo.upsert({ notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true })

      expect(result).toEqual({ notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true })
      expect(prisma.defaultPreference.upsert).toHaveBeenCalledWith({
        where: { notificationType_channel: { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL } },
        update: { enabled: true },
        create: { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
      })
    })

    it("updates existing default preference", async () => {
      vi.mocked(prisma.defaultPreference.upsert).mockResolvedValue({
        id: "1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false,
      })

      const result = await repo.upsert({ notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false })

      expect(result).toEqual({ notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: false })
    })
  })

  describe("delete", () => {
    it("deletes by composite key", async () => {
      vi.mocked(prisma.defaultPreference.delete).mockResolvedValue({
        id: "1", notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true,
      })

      await repo.delete(NotificationType.TRANSACTIONAL_EMAIL, Channel.EMAIL)

      expect(prisma.defaultPreference.delete).toHaveBeenCalledWith({
        where: { notificationType_channel: { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL } },
      })
    })
  })
})
