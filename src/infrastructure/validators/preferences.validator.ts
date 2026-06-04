import { z } from "zod"
import { ValidationError } from "@/shared/errors.js"
import { NotificationType, Channel } from "@/domain/types.js"
import type { UpdatePreferencesRequest } from "@/domain/types.js"

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/

const updatePreferencesSchema = z
  .object({
    notificationType: z.nativeEnum(NotificationType).optional(),
    channel: z.nativeEnum(Channel).optional(),
    enabled: z.boolean().optional(),
    quietHoursStart: z.string().regex(timeRegex).optional(),
    quietHoursEnd: z.string().regex(timeRegex).optional(),
    timezone: z.string().refine(
      (tz) => {
        try {
          return Intl.supportedValuesOf("timeZone").includes(tz as string)
        } catch {
          return false
        }
      },
      { message: "Invalid timezone" },
    ).optional(),
    quietHoursEnabled: z.boolean().optional(),
  })
  .refine(
    (data) => {
      const hasAny = data.notificationType !== undefined || data.channel !== undefined || data.enabled !== undefined
      if (!hasAny) return true
      return (
        data.notificationType !== undefined &&
        data.channel !== undefined &&
        data.enabled !== undefined
      )
    },
    { message: "notificationType, channel and enabled must be provided together" },
  )
  .refine(
    (data) => {
      const hasAny = data.quietHoursStart !== undefined || data.quietHoursEnd !== undefined || data.timezone !== undefined
      if (!hasAny && data.quietHoursEnabled === undefined) return true
      if (data.quietHoursEnabled === false) return true
      return (
        data.quietHoursStart !== undefined &&
        data.quietHoursEnd !== undefined &&
        data.timezone !== undefined
      )
    },
    { message: "quietHoursStart, quietHoursEnd and timezone must be provided together (unless disabling)" },
  )
  .refine(
    (data) =>
      data.notificationType !== undefined || data.quietHoursStart !== undefined || data.quietHoursEnabled !== undefined,
    { message: "Provide either notification preferences or quiet hours" },
  )
  .refine(
    (data) => {
      if (!data.notificationType || !data.channel) return true
      const typeSuffix = data.notificationType.split("_").pop()
      return typeSuffix === data.channel
    },
    { message: "channel must match notificationType (e.g. transactional_email requires channel 'email')" },
  )
  .refine(
    (data) => {
      if (!data.notificationType || data.enabled === undefined) return true
      if (data.notificationType.startsWith("transactional") && !data.enabled) return false
      return true
    },
    { message: "Cannot disable transactional notifications" },
  )

export type ParsedUpdatePreferences = UpdatePreferencesRequest

export function parseUpdatePreferences(body: unknown): ParsedUpdatePreferences {
  const result = updatePreferencesSchema.safeParse(body)
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((i) => i.message).join("; "))
  }
  return result.data
}
