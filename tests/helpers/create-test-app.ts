import { vi } from "vitest"
import Fastify, { type FastifyInstance } from "fastify"
import { NotificationType, Channel } from "@/domain/types.js"
import { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import { UpdateUserPreferencesService } from "@/application/UpdateUserPreferencesService.js"
import { EvaluateNotificationService } from "@/application/EvaluateNotificationService.js"
import { GlobalPolicyRule } from "@/application/rules/GlobalPolicyRule.js"
import { QuietHoursRule } from "@/application/rules/QuietHoursRule.js"
import { UserPreferenceRule } from "@/application/rules/UserPreferenceRule.js"
import { preferencesRoutes } from "@/infrastructure/http/routes/preferences.routes.js"
import { evaluateRoutes } from "@/infrastructure/http/routes/evaluate.routes.js"
import { NotFoundError, ValidationError } from "@/shared/errors.js"
import type { IUserRepository, IUserPreferencesRepository, IDefaultPreferencesRepository, IGlobalPoliciesRepository } from "@/domain/repositories.js"

const SYSTEM_DEFAULTS = [
  { notificationType: NotificationType.TRANSACTIONAL_EMAIL, channel: Channel.EMAIL, enabled: true },
  { notificationType: NotificationType.MARKETING_EMAIL, channel: Channel.EMAIL, enabled: false },
  { notificationType: NotificationType.TRANSACTIONAL_SMS, channel: Channel.SMS, enabled: true },
  { notificationType: NotificationType.MARKETING_SMS, channel: Channel.SMS, enabled: false },
  { notificationType: NotificationType.TRANSACTIONAL_PUSH, channel: Channel.PUSH, enabled: true },
  { notificationType: NotificationType.MARKETING_PUSH, channel: Channel.PUSH, enabled: false },
]

export interface TestMocks {
  userRepo: IUserRepository
  userPrefsRepo: IUserPreferencesRepository
  defaultPrefsRepo: IDefaultPreferencesRepository
  globalPolicyRepo: IGlobalPoliciesRepository
}

export interface TestApp {
  app: FastifyInstance
  mocks: TestMocks
}

export function createTestApp(): TestApp {
  const userRepo: IUserRepository = { exists: vi.fn() }
  const userPrefsRepo: IUserPreferencesRepository = {
    findForUser: vi.fn(),
    findByTypeAndChannel: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
    findQuietHours: vi.fn(),
    setQuietHours: vi.fn(),
  }
  const defaultPrefsRepo: IDefaultPreferencesRepository = {
    findAll: vi.fn().mockResolvedValue(SYSTEM_DEFAULTS),
    findByTypeAndChannel: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  }
  const globalPolicyRepo: IGlobalPoliciesRepository = {
    findAll: vi.fn(),
    findMatching: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  }

  const getPrefsService = new GetUserPreferencesService(userRepo, userPrefsRepo, defaultPrefsRepo)
  const updatePrefsService = new UpdateUserPreferencesService(userRepo, userPrefsRepo, getPrefsService)
  const evaluateService = new EvaluateNotificationService(
    userRepo,
    globalPolicyRepo,
    userPrefsRepo,
    defaultPrefsRepo,
    [new GlobalPolicyRule(), new UserPreferenceRule(), new QuietHoursRule()],
  )

  const app = Fastify()
  app.register(preferencesRoutes, { service: getPrefsService, updateService: updatePrefsService })
  app.register(evaluateRoutes, { service: evaluateService })
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof NotFoundError) {
      reply.code(404).send({ error: error.message, statusCode: 404 })
      return
    }
    if (error instanceof ValidationError) {
      reply.code(422).send({ error: error.message, statusCode: 422 })
      return
    }
    reply.send(error)
  })

  return { app, mocks: { userRepo, userPrefsRepo, defaultPrefsRepo, globalPolicyRepo } }
}
