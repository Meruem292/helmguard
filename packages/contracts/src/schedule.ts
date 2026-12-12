import {
  DEFAULT_TIMEZONE,
  type BreakWindow,
  type ScheduleClassification,
  type ScheduleExceptionDoc,
  type WorkScheduleDoc,
} from "./schemas.js";

export interface ScheduleEvaluationResult {
  workDate: string; // YYYY-MM-DD in site timezone
  localTime: string; // HH:MM in site timezone
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  classification: ScheduleClassification;
  shouldAlertOnUnbuckle: boolean;
  reason: string;
  matchedBreakLabel?: string;
}

function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function isMinuteWithinRange(minute: number, start: number, end: number): boolean {
  if (start <= end) {
    return minute >= start && minute < end;
  }
  // Overnight window (e.g., 22:00 -> 06:00)
  return minute >= start || minute < end;
}

export function extractLocalDateParts(
  isoTimestamp: string,
  timeZone: string = DEFAULT_TIMEZONE
): { workDate: string; localTime: string; minutesSinceMidnight: number; dayOfWeek: number } {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO timestamp: ${isoTimestamp}`);
  }
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(get("minute"));
  const weekdayStr = get("weekday");

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dayOfWeek = weekdayMap[weekdayStr] ?? 0;

  return {
    workDate: `${year}-${month}-${day}`,
    localTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    minutesSinceMidnight: hour * 60 + minute,
    dayOfWeek,
  };
}

/**
 * Evaluates an attendance timestamp against the site's work schedule, breaks, holidays,
 * and date-specific exceptions in the site's local timezone.
 *
 * Unbuckling policy:
 * - During a break -> outside alert (time-out, no alert)
 * - Outside shift / holiday / non-working day -> time-out, no alert
 * - During working hours -> time-out AND web-only helmet-removal alert
 */
export function evaluateSiteSchedule(params: {
  recordedAtIso: string;
  schedule: WorkScheduleDoc;
  exceptions?: ScheduleExceptionDoc[];
}): ScheduleEvaluationResult {
  const { recordedAtIso, schedule, exceptions = [] } = params;
  const tz = schedule.timezone || DEFAULT_TIMEZONE;
  const local = extractLocalDateParts(recordedAtIso, tz);

  // 1. Check date-specific exception first
  const exception = exceptions.find(
    (ex) => ex.siteId === schedule.siteId && ex.date === local.workDate
  );

  if (exception && (exception.type === "holiday" || exception.type === "non_working")) {
    return {
      workDate: local.workDate,
      localTime: local.localTime,
      dayOfWeek: local.dayOfWeek,
      classification: "outside_shift",
      shouldAlertOnUnbuckle: false,
      reason: `Site exception (${exception.type}): ${exception.label}`,
    };
  }

  // 2. Check configured holidays if no custom_shift overrides it
  if (!exception && schedule.holidays.includes(local.workDate)) {
    return {
      workDate: local.workDate,
      localTime: local.localTime,
      dayOfWeek: local.dayOfWeek,
      classification: "outside_shift",
      shouldAlertOnUnbuckle: false,
      reason: "Scheduled site holiday",
    };
  }

  // 3. Determine active shift & breaks (either custom_shift exception or regular working day)
  let shiftStart = schedule.shiftStart;
  let shiftEnd = schedule.shiftEnd;
  let breaks: BreakWindow[] = schedule.breaks;

  if (exception && exception.type === "custom_shift") {
    shiftStart = exception.shiftStart ?? schedule.shiftStart;
    shiftEnd = exception.shiftEnd ?? schedule.shiftEnd;
    breaks = exception.breaks ?? schedule.breaks;
  } else if (!schedule.workingDays.includes(local.dayOfWeek)) {
    return {
      workDate: local.workDate,
      localTime: local.localTime,
      dayOfWeek: local.dayOfWeek,
      classification: "outside_shift",
      shouldAlertOnUnbuckle: false,
      reason: "Non-working day for site schedule",
    };
  }

  const shiftStartMin = parseHHMMToMinutes(shiftStart);
  const shiftEndMin = parseHHMMToMinutes(shiftEnd);

  if (!isMinuteWithinRange(local.minutesSinceMidnight, shiftStartMin, shiftEndMin)) {
    return {
      workDate: local.workDate,
      localTime: local.localTime,
      dayOfWeek: local.dayOfWeek,
      classification: "outside_shift",
      shouldAlertOnUnbuckle: false,
      reason: `Outside site shift (${shiftStart}-${shiftEnd} ${tz})`,
    };
  }

  // 4. Inside shift — check scheduled break windows
  for (const brk of breaks) {
    const bStart = parseHHMMToMinutes(brk.start);
    const bEnd = parseHHMMToMinutes(brk.end);
    if (isMinuteWithinRange(local.minutesSinceMidnight, bStart, bEnd)) {
      return {
        workDate: local.workDate,
        localTime: local.localTime,
        dayOfWeek: local.dayOfWeek,
        classification: "break",
        shouldAlertOnUnbuckle: false,
        reason: `Scheduled break: ${brk.label} (${brk.start}-${brk.end})`,
        matchedBreakLabel: brk.label,
      };
    }
  }

  // 5. Active working hours
  return {
    workDate: local.workDate,
    localTime: local.localTime,
    dayOfWeek: local.dayOfWeek,
    classification: "work",
    shouldAlertOnUnbuckle: true,
    reason: `Within active work hours (${shiftStart}-${shiftEnd} ${tz})`,
  };
}
