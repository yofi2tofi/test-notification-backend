import { prisma } from "@/infrastructure/db/client.js"
import { NotificationType, Channel } from "@/domain/types.js"
import type { DefaultPreference } from "@/domain/types.js"
import type { IDefaultPreferencesRepository } from "@/domain/repositories.js"

export class DefaultPreferencesRepository implements IDefaultPreferencesRepository {
  async findAll(): Promise<DefaultPreference[]> {
    const rows = await prisma.defaultPreference.findMany()
    return rows.map(toDomain)
  }

  async findByTypeAndChannel(notificationType: NotificationType, channel: Channel): Promise<DefaultPreference | null> {
    const row = await prisma.defaultPreference.findUnique({
      where: { notificationType_channel: { notificationType, channel } },
    })
    return row ? toDomain(row) : null
  }

  async upsert(data: DefaultPreference): Promise<DefaultPreference> {
    const row = await prisma.defaultPreference.upsert({
      where: { notificationType_channel: { notificationType: data.notificationType, channel: data.channel } },
      update: { enabled: data.enabled },
      create: { notificationType: data.notificationType, channel: data.channel, enabled: data.enabled },
    })
    return toDomain(row)
  }

  async delete(notificationType: NotificationType, channel: Channel): Promise<void> {
    await prisma.defaultPreference.delete({
      where: { notificationType_channel: { notificationType, channel } },
    })
  }
}

function toDomain(row: { notificationType: string; channel: string; enabled: boolean }): DefaultPreference {
  return {
    notificationType: row.notificationType as NotificationType,
    channel: row.channel as Channel,
    enabled: row.enabled,
  }
}
