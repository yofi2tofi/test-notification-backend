export enum NotificationType {
  TRANSACTIONAL_EMAIL = "transactional_email",
  MARKETING_EMAIL = "marketing_email",
  TRANSACTIONAL_SMS = "transactional_sms",
  MARKETING_SMS = "marketing_sms",
  TRANSACTIONAL_PUSH = "transactional_push",
  MARKETING_PUSH = "marketing_push",
}

export enum Channel {
  EMAIL = "email",
  SMS = "sms",
  PUSH = "push",
}

export enum Region {
  EU = "EU",
  US = "US",
  ASIA = "ASIA",
}

export interface QuietHours {
  enabled: boolean
  start: string
  end: string
  timezone: string
}

export interface EvaluateRequest {
  userId: string
  notificationType: NotificationType
  channel: Channel
  region: Region
  datetime: string
}

export interface EvaluateResponse {
  decision: "allow" | "deny"
  reason?: string
}

export enum PreferenceAction {
  ALLOW = "allow",
  DENY = "deny",
}

export interface DefaultPreference {
  notificationType: NotificationType
  channel: Channel
  enabled: boolean
}

export interface UserPreference extends DefaultPreference {
  userId: string
}

export interface GlobalPolicy {
  id: string
  notificationType: NotificationType | null
  channel: Channel | null
  region: Region | null
  action: PreferenceAction
}

export interface PreferenceItem {
  notificationType: NotificationType
  channel: Channel
  enabled: boolean
}

export interface PreferencesResponse {
  preferences: PreferenceItem[]
  quietHours: QuietHours | null
}

export interface UpdatePreferencesRequest {
  notificationType?: NotificationType
  channel?: Channel
  enabled?: boolean
  quietHoursStart?: string
  quietHoursEnd?: string
  timezone?: string
  quietHoursEnabled?: boolean
}
