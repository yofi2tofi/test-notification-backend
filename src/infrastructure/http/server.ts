import Fastify from "fastify"
import { config } from "@/infrastructure/config.js"
import { AppError } from "@/shared/errors.js"
import { preferencesRoutes } from "@/infrastructure/http/routes/preferences.routes.js"
import { evaluateRoutes } from "@/infrastructure/http/routes/evaluate.routes.js"
import { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import { UpdateUserPreferencesService } from "@/application/UpdateUserPreferencesService.js"
import { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"
import { UserRepository } from "@/infrastructure/repositories/user.repository.js"
import { UserPreferencesRepository } from "@/infrastructure/repositories/user-preferences.repository.js"
import { DefaultPreferencesRepository } from "@/infrastructure/repositories/default-preferences.repository.js"
import { GlobalPoliciesRepository } from "@/infrastructure/repositories/global-policies.repository.js"
import { GlobalPolicyRule } from "@/application/rules/GlobalPolicyRule.js"
import { UserPreferenceRule } from "@/application/rules/UserPreferenceRule.js"
import { QuietHoursRule } from "@/application/rules/QuietHoursRule.js"

export async function buildApp() {
  const app = Fastify({
    logger: true,
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.code(error.statusCode).send({ error: error.message, statusCode: error.statusCode })
      return
    }
    request.log.error(error)
    reply.code(500).send({ error: "Internal server error", statusCode: 500 })
  })

  app.get("/health", async () => {
    return { status: "ok" }
  })

  const userRepo = new UserRepository()
  const defaultPrefsRepo = new DefaultPreferencesRepository()
  const userPrefsRepo = new UserPreferencesRepository()
  const getUserPreferencesService = new GetUserPreferencesService(userRepo, userPrefsRepo, defaultPrefsRepo)
  const updatePreferencesService = new UpdateUserPreferencesService(userRepo, userPrefsRepo, getUserPreferencesService)

  const globalPolicyRepo = new GlobalPoliciesRepository()
  const globalPolicyRule = new GlobalPolicyRule()
  const userPreferenceRule = new UserPreferenceRule()
  const quietHoursRule = new QuietHoursRule()
  const evaluateService = new EvaluateNotificationService(
    userRepo, globalPolicyRepo, userPrefsRepo, defaultPrefsRepo,
    [globalPolicyRule, userPreferenceRule, quietHoursRule],
  )

  await app.register(evaluateRoutes, { service: evaluateService })

  await app.register(preferencesRoutes, {
    service: getUserPreferencesService,
    updateService: updatePreferencesService,
  })

  return app
}

export async function startServer() {
  const app = await buildApp()
  await app.listen({ port: config.port, host: "0.0.0.0" })

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Received shutdown signal")
    await app.close()
    process.exit(0)
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"))
  process.on("SIGINT", () => shutdown("SIGINT"))

  return app
}
