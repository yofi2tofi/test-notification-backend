import type { IUserRepository, IGlobalPoliciesRepository, IUserPreferencesRepository, IDefaultPreferencesRepository } from "@/domain/repositories.js"
import type { EvaluateRequest, EvaluateResponse } from "@/domain/types.js"
import type { IEvaluateRule } from "@/domain/rules.js"
import { NotFoundError } from "@/shared/errors.js"

export class EvaluateNotificationService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly globalPolicyRepo: IGlobalPoliciesRepository,
    private readonly userPrefsRepo: IUserPreferencesRepository,
    private readonly defaultPrefsRepo: IDefaultPreferencesRepository,
    private readonly rules: IEvaluateRule[],
  ) {}

  async execute(request: EvaluateRequest): Promise<EvaluateResponse> {
    const userExists = await this.userRepo.exists(request.userId)

    const [globalPolicy, userPref, quietHours] = await Promise.all([
      this.globalPolicyRepo.findMatching(request.notificationType, request.channel, request.region),
      userExists
        ? this.userPrefsRepo.findByTypeAndChannel(request.userId, request.notificationType, request.channel)
        : null,
      userExists
        ? this.userPrefsRepo.findQuietHours(request.userId)
        : null,
    ])

    const defaultPref = await this.defaultPrefsRepo.findByTypeAndChannel(
      request.notificationType,
      request.channel,
    )

    const preference = userPref ?? defaultPref ? {
      ...(userPref ?? defaultPref!),
      userId: request.userId,
    } : null

    if (!preference) {
      throw new NotFoundError("Preference", `${request.notificationType}/${request.channel}`)
    }

    const ctx = { request, preference, quietHours, globalPolicy }

    for (const rule of this.rules) {
      const result = rule.check(ctx)
      if (result) {
        return result
      }
    }

    return { decision: "allow" }
  }
}
