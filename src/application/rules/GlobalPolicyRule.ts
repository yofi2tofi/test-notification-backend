import type { IEvaluateRule, EvaluateContext, EvaluateResult } from "@/domain/rules.js"

export class GlobalPolicyRule implements IEvaluateRule {
  check(ctx: EvaluateContext): EvaluateResult | null {
    if (!ctx.globalPolicy) {
      return null
    }

    if (ctx.globalPolicy.action === "deny") {
      return { decision: "deny", reason: "blocked_by_global_policy" }
    }

    if (ctx.globalPolicy.action === "allow") {
      return { decision: "allow", reason: "allowed_by_global_policy" }
    }

    return null
  }
}
