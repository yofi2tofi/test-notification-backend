import { prisma } from "@/infrastructure/db/client.js"
import { NotificationType, Channel, PreferenceAction, Region } from "@/domain/types.js"

const DEFAULTS: Array<{ notificationType: string; channel: string }> = [
  { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL },
  { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL },
  { notificationType: NotificationType.TRANSACTIONAL_SMS, channel: Channel.SMS },
  { notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS },
  { notificationType: NotificationType.TRANSACTIONAL_PUSH, channel: Channel.PUSH },
  { notificationType: NotificationType.MARKETING_PUSH, channel: Channel.PUSH },
]

const DEFAULT_USER_ID = process.env.SEED_USER_ID ?? "test-user-1"

export async function seedDefaults(): Promise<void> {
  await prisma.user.upsert({
    where: { id: DEFAULT_USER_ID },
    update: {},
    create: { id: DEFAULT_USER_ID },
  })

  await prisma.defaultPreference.createMany({
    data: DEFAULTS.map((d) => ({
      ...d,
      enabled: d.notificationType.startsWith("transactional"),
    })),
    skipDuplicates: true,
  })

  await prisma.globalPolicy.upsert({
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
}
