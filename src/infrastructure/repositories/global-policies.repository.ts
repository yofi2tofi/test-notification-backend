import { prisma } from "@/infrastructure/db/client.js"
import { NotificationType, Channel, Region, PreferenceAction } from "@/domain/types.js"
import type { GlobalPolicy } from "@/domain/types.js"
import type { IGlobalPoliciesRepository } from "@/domain/repositories.js"
import { ValidationError } from "@/shared/errors.js"

export class GlobalPoliciesRepository implements IGlobalPoliciesRepository {
  async findAll(): Promise<GlobalPolicy[]> {
    const rows = await prisma.globalPolicy.findMany()
    return rows.map(toDomain)
  }

  async findMatching(notificationType: NotificationType, channel: Channel, region: Region): Promise<GlobalPolicy | null> {
    const exact = await prisma.globalPolicy.findFirst({
      where: { notificationType, channel, region },
    })
    if (exact) return toDomain(exact)

    const partialMatches = await prisma.globalPolicy.findMany({
      where: {
        OR: [
          { notificationType, channel, region: null },
          { notificationType, region, channel: null },
          { channel, region, notificationType: null },
          { notificationType, channel: null, region: null },
          { notificationType, region: null, channel: null },
          { channel, notificationType: null, region: null },
        ],
      },
    })

    const best = partialMatches
      .map((p) => ({ ...p, nullCount: [p.notificationType, p.channel, p.region].filter((v) => v === null).length }))
      .sort((a, b) => a.nullCount - b.nullCount)[0]

    if (best) return toDomain(best)

    const wildcard = await prisma.globalPolicy.findFirst({
      where: { notificationType: null, channel: null, region: null },
    })
    return wildcard ? toDomain(wildcard) : null
  }

  async upsert(data: Omit<GlobalPolicy, "id">): Promise<GlobalPolicy> {
    if (data.notificationType === null || data.channel === null || data.region === null) {
      throw new ValidationError("Cannot upsert a global policy with null fields — use a wildcard policy instead")
    }
    const row = await prisma.globalPolicy.upsert({
      where: { policy_uniqueness: { notificationType: data.notificationType, channel: data.channel, region: data.region } },
      update: { action: data.action },
      create: { notificationType: data.notificationType, channel: data.channel, region: data.region, action: data.action },
    })
    return toDomain(row)
  }

  async delete(id: string): Promise<void> {
    await prisma.globalPolicy.delete({ where: { id } })
  }
}

function toDomain(row: { id: string; notificationType: string | null; channel: string | null; region: string | null; action: string }): GlobalPolicy {
  return {
    id: row.id,
    notificationType: row.notificationType as NotificationType | null,
    channel: row.channel as Channel | null,
    region: row.region as Region | null,
    action: row.action as PreferenceAction,
  }
}
