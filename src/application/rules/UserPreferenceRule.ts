import type { IEvaluateRule, EvaluateContext, EvaluateResult } from "@/domain/rules.js"

export class UserPreferenceRule implements IEvaluateRule {
  check(ctx: EvaluateContext): EvaluateResult | null {
    if (!ctx.preference.enabled) {
      return { decision: "deny", reason: "blocked_by_user_preference" }
    }
    return null
  }
}
