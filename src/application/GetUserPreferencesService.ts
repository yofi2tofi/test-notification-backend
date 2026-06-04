import type {
  IUserRepository,
  IUserPreferencesRepository,
  IDefaultPreferencesRepository,
} from "@/domain/repositories.js"
import type { PreferencesResponse, PreferenceItem } from "@/domain/types.js"

export class GetUserPreferencesService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly userPrefsRepo: IUserPreferencesRepository,
    private readonly defaultPrefsRepo: IDefaultPreferencesRepository,
  ) {}

  async execute(userId: string): Promise<PreferencesResponse> {
    const userExists = await this.userRepo.exists(userId)

    if (userExists) {
      const [userPrefs, defaultPrefs, quietHours] = await Promise.all([
        this.userPrefsRepo.findForUser(userId),
        this.defaultPrefsRepo.findAll(),
        this.userPrefsRepo.findQuietHours(userId),
      ])

      const prefsMap = new Map<string, PreferenceItem>()
      for (const def of defaultPrefs) {
        prefsMap.set(`${def.notificationType}_${def.channel}`, {
          notificationType: def.notificationType,
          channel: def.channel,
          enabled: def.enabled,
        })
      }
      for (const up of userPrefs) {
        prefsMap.set(`${up.notificationType}_${up.channel}`, {
          notificationType: up.notificationType,
          channel: up.channel,
          enabled: up.enabled,
        })
      }

      return {
        preferences: Array.from(prefsMap.values()),
        quietHours,
      }
    }

    // Virtual user: return defaults without persisting
    const defaultPrefs = await this.defaultPrefsRepo.findAll()
    return {
      preferences: defaultPrefs.map((d) => ({
        notificationType: d.notificationType,
        channel: d.channel,
        enabled: d.enabled,
      })),
      quietHours: null,
    }
  }
}
