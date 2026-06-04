import type { IUserRepository, IUserPreferencesRepository } from "@/domain/repositories.js"
import type { UpdatePreferencesRequest, PreferencesResponse } from "@/domain/types.js"
import type { GetUserPreferencesService } from "@/application/GetUserPreferencesService.js"
import { NotFoundError } from "@/shared/errors.js"

export class UpdateUserPreferencesService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly userPrefsRepo: IUserPreferencesRepository,
    private readonly getPrefsService: GetUserPreferencesService,
  ) {}

  async execute(userId: string, body: UpdatePreferencesRequest): Promise<PreferencesResponse> {
    const userExists = await this.userRepo.exists(userId)
    if (!userExists) {
      throw new NotFoundError("User", userId)
    }

    if (body.notificationType && body.channel && body.enabled !== undefined) {
      await this.userPrefsRepo.upsert({
        userId,
        notificationType: body.notificationType,
        channel: body.channel,
        enabled: body.enabled,
      })
    }

    if (body.quietHoursEnabled === false) {
      await this.userPrefsRepo.setQuietHours(userId, {
        enabled: false,
        start: "00:00",
        end: "00:00",
        timezone: "UTC",
      })
    } else if (body.quietHoursStart && body.quietHoursEnd && body.timezone) {
      await this.userPrefsRepo.setQuietHours(userId, {
        enabled: body.quietHoursEnabled ?? true,
        start: body.quietHoursStart,
        end: body.quietHoursEnd,
        timezone: body.timezone,
      })
    }

    return this.getPrefsService.execute(userId)
  }
}
