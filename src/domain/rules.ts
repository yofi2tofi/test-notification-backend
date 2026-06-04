import type { EvaluateRequest, UserPreference, GlobalPolicy, QuietHours } from "@/domain/types.js"

export type EvaluateResult = { decision: "allow" | "deny"; reason?: string }

export interface EvaluateContext {
  request: EvaluateRequest
  preference: UserPreference
  quietHours: QuietHours | null
  globalPolicy: GlobalPolicy | null
}

export interface IEvaluateRule {
  check(ctx: EvaluateContext): EvaluateResult | null
}
