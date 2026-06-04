import { z } from "zod"
import { ValidationError } from "@/shared/errors.js"
import { NotificationType, Channel, Region } from "@/domain/types.js"
import type { EvaluateRequest } from "@/domain/types.js"

const evaluateRequestSchema = z.object({
  userId: z.string().min(1),
  notificationType: z.nativeEnum(NotificationType),
  channel: z.nativeEnum(Channel),
  region: z.nativeEnum(Region),
  datetime: z.string().datetime({ offset: true }),
}).strict()

export type ParsedEvaluateRequest = EvaluateRequest

export function parseEvaluateRequest(body: unknown): ParsedEvaluateRequest {
  const result = evaluateRequestSchema.safeParse(body)
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((i) => i.message).join("; "))
  }
  return result.data
}
