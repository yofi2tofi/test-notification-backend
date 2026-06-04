import { prisma } from "@/infrastructure/db/client.js"
import { NotificationType, Channel } from "@/domain/types.js"
import type { UserPreference, QuietHours } from "@/domain/types.js"
import type { IUserPreferencesRepository, UpsertUserPreferenceData } from "@/domain/repositories.js"

type TransactionClient = {
  userPreference: typeof prisma.userPreference
  quietHours: typeof prisma.quietHours
}

export class UserPreferencesRepository implements IUserPreferencesRepository {
  async findForUser(userId: string): Promise<UserPreference[]> {
    const rows = await prisma.userPreference.findMany({
      where: { userId },
    })
    return rows.map(toDomain)
  }

  async findByTypeAndChannel(userId: string, notificationType: NotificationType, channel: Channel): Promise<UserPreference | null> {
    const row = await prisma.userPreference.findUnique({
      where: { userId_notificationType_channel: { userId, notificationType, channel } },
    })
    return row ? toDomain(row) : null
  }

  async upsert(data: UpsertUserPreferenceData): Promise<UserPreference> {
    const { userId, notificationType, channel, enabled, quietHours } = data

    const row = await prisma.$transaction(async (tx) => {
      const pref = await tx.userPreference.upsert({
        where: { userId_notificationType_channel: { userId, notificationType, channel } },
        update: { enabled },
        create: { userId, notificationType, channel, enabled },
      })

      if (quietHours) {
        await upsertQuietHours(tx, userId, quietHours)
      }

      return pref
    })

    return toDomain(row)
  }

  async delete(userId: string, notificationType: NotificationType, channel: Channel): Promise<void> {
    await prisma.userPreference.delete({
      where: { userId_notificationType_channel: { userId, notificationType, channel } },
    })
  }

  async findQuietHours(userId: string): Promise<QuietHours | null> {
    const row = await prisma.quietHours.findUnique({
      where: { userId },
    })
    if (!row) return null
    return { enabled: row.enabled, start: row.start, end: row.end, timezone: row.timezone }
  }

  async setQuietHours(userId: string, data: QuietHours): Promise<void> {
    await upsertQuietHours(prisma, userId, data)
  }
}

function toDomain(row: { userId: string; notificationType: string; channel: string; enabled: boolean }): UserPreference {
  return {
    userId: row.userId,
    notificationType: row.notificationType as NotificationType,
    channel: row.channel as Channel,
    enabled: row.enabled,
  }
}

function upsertQuietHours(
  client: TransactionClient,
  userId: string,
  data: QuietHours,
): Promise<unknown> {
  return client.quietHours.upsert({
    where: { userId },
    update: { enabled: data.enabled, start: data.start, end: data.end, timezone: data.timezone },
    create: { userId, enabled: data.enabled, start: data.start, end: data.end, timezone: data.timezone },
  })
}
