import type { IEvaluateRule, EvaluateContext, EvaluateResult } from "@/domain/rules.js"

function toLocalTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
}

function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeStr.split(":").map(Number)
  return { hours, minutes }
}

function isTimeInRange(time: string, start: string, end: string): boolean {
  const { hours: h, minutes: m } = parseTime(time)
  const { hours: sh, minutes: sm } = parseTime(start)
  const { hours: eh, minutes: em } = parseTime(end)

  const timeMinutes = h * 60 + m
  const startMinutes = sh * 60 + sm
  const endMinutes = eh * 60 + em

  if (startMinutes < endMinutes) {
    // Normal range (e.g. 09:00-17:00)
    return timeMinutes >= startMinutes && timeMinutes < endMinutes
  } else {
    // Cross-midnight range (e.g. 22:00-06:00)
    return timeMinutes >= startMinutes || timeMinutes < endMinutes
  }
}

export class QuietHoursRule implements IEvaluateRule {
  check(ctx: EvaluateContext): EvaluateResult | null {
    const { quietHours } = ctx
    if (!quietHours || !quietHours.enabled) {
      return null
    }

    if (ctx.request.notificationType.startsWith("transactional_")) {
      return null
    }

    const date = new Date(ctx.request.datetime)
    const localTime = toLocalTime(date, quietHours.timezone)

    if (isTimeInRange(localTime, quietHours.start, quietHours.end)) {
      return { decision: "deny", reason: "blocked_by_quiet_hours" }
    }

    return null
  }
}
