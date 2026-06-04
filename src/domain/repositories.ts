import type { DefaultPreference, UserPreference, GlobalPolicy, QuietHours, NotificationType, Channel, Region } from "@/domain/types.js"

export interface IDefaultPreferencesRepository {
  findAll(): Promise<DefaultPreference[]>
  findByTypeAndChannel(notificationType: NotificationType, channel: Channel): Promise<DefaultPreference | null>
  upsert(data: DefaultPreference): Promise<DefaultPreference>
  delete(notificationType: NotificationType, channel: Channel): Promise<void>
}

export interface UpsertUserPreferenceData {
  userId: string
  notificationType: NotificationType
  channel: Channel
  enabled: boolean
  quietHours?: QuietHours | null
}

export interface IUserPreferencesRepository {
  findForUser(userId: string): Promise<UserPreference[]>
  findByTypeAndChannel(userId: string, notificationType: NotificationType, channel: Channel): Promise<UserPreference | null>
  upsert(data: UpsertUserPreferenceData): Promise<UserPreference>
  delete(userId: string, notificationType: NotificationType, channel: Channel): Promise<void>
  findQuietHours(userId: string): Promise<QuietHours | null>
  setQuietHours(userId: string, data: QuietHours): Promise<void>
}

export interface IGlobalPoliciesRepository {
  findAll(): Promise<GlobalPolicy[]>
  findMatching(notificationType: NotificationType, channel: Channel, region: Region): Promise<GlobalPolicy | null>
  upsert(data: Omit<GlobalPolicy, "id">): Promise<GlobalPolicy>
  delete(id: string): Promise<void>
}

export interface IUserRepository {
  exists(id: string): Promise<boolean>
}
