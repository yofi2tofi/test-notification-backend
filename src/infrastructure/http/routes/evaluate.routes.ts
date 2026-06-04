import type { FastifyInstance } from "fastify"
import type { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"
import { parseEvaluateRequest } from "@/infrastructure/validators/evaluate.validator.js"

interface EvaluateRoutesOptions {
  service: EvaluateNotificationService
}

export async function evaluateRoutes(app: FastifyInstance, options: EvaluateRoutesOptions) {
  const { service } = options

  app.post("/evaluate", async (request, reply) => {
    const body = parseEvaluateRequest(request.body)

    const result = await service.execute(body)

    request.log.info({
      event: "evaluate_decision",
      userId: body.userId,
      notificationType: body.notificationType,
      channel: body.channel,
      region: body.region,
      decision: result.decision,
      reason: result.reason ?? undefined,
    }, "Evaluate decision")

    return reply.code(200).send(result)
  })
}
