import { describe, it, expect, vi, beforeEach } from "vitest"
import { NotificationType, Channel, PreferenceAction, Region } from "@/domain/types.js"

vi.mock("@/infrastructure/db/client.js", () => ({
  prisma: {
    user: {
      upsert: vi.fn(),
    },
    defaultPreference: {
      createMany: vi.fn(),
    },
    globalPolicy: {
      upsert: vi.fn(),
    },
  },
}))

import { prisma } from "@/infrastructure/db/client.js"
import { seedDefaults } from "@/infrastructure/db/seed-defaults.js"

describe("seedDefaults", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("inserts 6 default preferences with skipDuplicates", async () => {
    vi.mocked(prisma.defaultPreference.createMany).mockResolvedValue({ count: 6 })
    vi.mocked(prisma.globalPolicy.upsert).mockResolvedValue({
      id: "gp1",
      notificationType: "marketing_sms",
      channel: "sms",
      region: "EU",
      action: "deny",
    })

    await seedDefaults()

    expect(prisma.defaultPreference.createMany).toHaveBeenCalledWith({
      data: [
        { notificationType: "transactional_email", channel: "email", enabled: true },
        { notificationType: "marketing_email", channel: "email", enabled: false },
        { notificationType: "transactional_sms", channel: "sms", enabled: true },
        { notificationType: "marketing_sms", channel: "sms", enabled: false },
        { notificationType: "transactional_push", channel: "push", enabled: true },
        { notificationType: "marketing_push", channel: "push", enabled: false },
      ],
      skipDuplicates: true,
    })
  })

  it("is idempotent when defaults already exist", async () => {
    vi.mocked(prisma.defaultPreference.createMany).mockResolvedValue({ count: 0 })
    vi.mocked(prisma.globalPolicy.upsert).mockResolvedValue({
      id: "gp1",
      notificationType: "marketing_sms",
      channel: "sms",
      region: "EU",
      action: "deny",
    })

    await seedDefaults()

    expect(prisma.defaultPreference.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    )
    expect(prisma.globalPolicy.upsert).toHaveBeenCalledTimes(1)
  })

  it("seeds global policy denying marketing_sms in EU", async () => {
    vi.mocked(prisma.defaultPreference.createMany).mockResolvedValue({ count: 6 })
    vi.mocked(prisma.globalPolicy.upsert).mockResolvedValue({
      id: "gp1",
      notificationType: "marketing_sms",
      channel: "sms",
      region: "EU",
      action: "deny",
    })

    await seedDefaults()

    expect(prisma.globalPolicy.upsert).toHaveBeenCalledWith({
      where: {
        policy_uniqueness: {
          notificationType: NotificationType.MARKETING_SMS,
          channel: Channel.SMS,
          region: Region.EU,
        },
      },
      update: {},
      create: {
        notificationType: NotificationType.MARKETING_SMS,
        channel: Channel.SMS,
        region: Region.EU,
        action: PreferenceAction.DENY,
      },
    })
  })
})
