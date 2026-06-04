import { describe, it, expect, vi, beforeEach } from "vitest"
import { NotificationType, Channel, Region, PreferenceAction } from "@/domain/types.js"
import { ValidationError } from "@/shared/errors.js"

vi.mock("@/infrastructure/db/client.js", () => ({
  prisma: {
    globalPolicy: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
  },
}))

import { prisma } from "@/infrastructure/db/client.js"
import { GlobalPoliciesRepository } from "@/infrastructure/repositories/global-policies.repository.js"

describe("GlobalPoliciesRepository", () => {
  let repo: GlobalPoliciesRepository

  beforeEach(() => {
    vi.clearAllMocks()
    repo = new GlobalPoliciesRepository()
  })

  describe("findAll", () => {
    it("returns all policies mapped to domain types", async () => {
      vi.mocked(prisma.globalPolicy.findMany).mockResolvedValue([
        { id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY },
        { id: "2", notificationType: null, channel: null, region: null, action: PreferenceAction.ALLOW },
      ])

      const result = await repo.findAll()

      expect(result).toEqual([
        { id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY },
        { id: "2", notificationType: null, channel: null, region: null, action: PreferenceAction.ALLOW },
      ])
    })
  })

  describe("findMatching", () => {
    it("returns exact match when found", async () => {
      vi.mocked(prisma.globalPolicy.findFirst).mockResolvedValueOnce({
        id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY,
      })

      const result = await repo.findMatching(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)

      expect(result).toEqual({ id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY })
      expect(prisma.globalPolicy.findFirst).toHaveBeenCalledTimes(1)
    })

    it("falls back to best partial match when no exact match exists", async () => {
      vi.mocked(prisma.globalPolicy.findFirst).mockResolvedValueOnce(null)

      vi.mocked(prisma.globalPolicy.findMany).mockResolvedValueOnce([
        { id: "3", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: null, action: PreferenceAction.DENY },
        { id: "4", notificationType: null, channel: null, region: null, action: PreferenceAction.ALLOW },
      ])

      const result = await repo.findMatching(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)

      expect(result).toEqual({ id: "3", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: null, action: PreferenceAction.DENY })
      expect(prisma.globalPolicy.findFirst).toHaveBeenCalledTimes(1)
      expect(prisma.globalPolicy.findMany).toHaveBeenCalledTimes(1)
    })

    it("selects partial match with fewest null fields", async () => {
      vi.mocked(prisma.globalPolicy.findFirst).mockResolvedValueOnce(null)

      vi.mocked(prisma.globalPolicy.findMany).mockResolvedValueOnce([
        { id: "5", notificationType: null, channel: null, region: Region.EU, action: PreferenceAction.DENY },
        { id: "6", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: null, action: PreferenceAction.DENY },
      ])

      const result = await repo.findMatching(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)

      // id:6 has 1 null field, id:5 has 2 null fields — should pick id:6
      expect(result).toEqual({ id: "6", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: null, action: PreferenceAction.DENY })
    })

    it("falls back to wildcard (all-null) policy when no exact or partial match", async () => {
      vi.mocked(prisma.globalPolicy.findFirst)
        .mockResolvedValueOnce(null) // exact match
        .mockResolvedValueOnce({  // wildcard
          id: "2", notificationType: null, channel: null, region: null, action: PreferenceAction.ALLOW,
        })

      vi.mocked(prisma.globalPolicy.findMany).mockResolvedValueOnce([])

      const result = await repo.findMatching(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)

      expect(result).toEqual({ id: "2", notificationType: null, channel: null, region: null, action: PreferenceAction.ALLOW })
      expect(prisma.globalPolicy.findFirst).toHaveBeenCalledTimes(2)
      expect(prisma.globalPolicy.findFirst).toHaveBeenLastCalledWith({
        where: { notificationType: null, channel: null, region: null },
      })
    })

    it("returns null when no policy matches at all", async () => {
      vi.mocked(prisma.globalPolicy.findFirst).mockResolvedValueOnce(null)
      vi.mocked(prisma.globalPolicy.findMany).mockResolvedValueOnce([])
      vi.mocked(prisma.globalPolicy.findFirst).mockResolvedValueOnce(null)

      const result = await repo.findMatching(NotificationType.MARKETING_EMAIL, Channel.EMAIL, Region.EU)

      expect(result).toBeNull()
    })
  })

  describe("upsert", () => {
    it("creates or updates a policy", async () => {
      vi.mocked(prisma.globalPolicy.upsert).mockResolvedValue({
        id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY,
      })

      const result = await repo.upsert({
        notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY,
      })

      expect(result).toEqual({ id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY })
      expect(prisma.globalPolicy.upsert).toHaveBeenCalledWith({
        where: { policy_uniqueness: { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU } },
        update: { action: PreferenceAction.DENY },
        create: { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY },
      })
    })

    it("throws ValidationError when any field is null", async () => {
      await expect(repo.upsert({
        notificationType: null, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY,
      })).rejects.toThrow(ValidationError)

      await expect(repo.upsert({
        notificationType: NotificationType.MARKETING_EMAIL, channel: null, region: Region.EU, action: PreferenceAction.DENY,
      })).rejects.toThrow(ValidationError)

      await expect(repo.upsert({
        notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: null, action: PreferenceAction.DENY,
      })).rejects.toThrow(ValidationError)
    })
  })

  describe("delete", () => {
    it("deletes policy by id", async () => {
      vi.mocked(prisma.globalPolicy.delete).mockResolvedValue({
        id: "1", notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, region: Region.EU, action: PreferenceAction.DENY,
      })

      await repo.delete("1")

      expect(prisma.globalPolicy.delete).toHaveBeenCalledWith({ where: { id: "1" } })
    })
  })
})
