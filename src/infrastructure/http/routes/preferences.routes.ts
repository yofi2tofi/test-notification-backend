import type { FastifyInstance } from "fastify"
import type { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import type { UpdateUserPreferencesService } from "@/application/UpdateUserPreferencesService.js"
import { parseUpdatePreferences } from "@/infrastructure/validators/preferences.validator.js"

interface PreferencesRoutesOptions {
  service: GetUserPreferencesService
  updateService: UpdateUserPreferencesService
}

export async function preferencesRoutes(app: FastifyInstance, options: PreferencesRoutesOptions) {
  const { service, updateService } = options

  app.get("/users/:id/preferences", async (request, reply) => {
    const { id } = request.params as { id: string }
    const result = await service.execute(id)
    return reply.code(200).send(result)
  })

  app.post("/users/:id/preferences", async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = parseUpdatePreferences(request.body)

    const result = await updateService.execute(id, body)

    request.log.info({
      event: "preference_updated",
      userId: id,
      notificationType: body.notificationType,
      channel: body.channel,
      enabled: body.enabled,
      quietHours: body.quietHoursStart
        ? { start: body.quietHoursStart, end: body.quietHoursEnd, timezone: body.timezone }
        : undefined,
    }, "User preferences updated")

    return reply.code(200).send(result)
  })
}
