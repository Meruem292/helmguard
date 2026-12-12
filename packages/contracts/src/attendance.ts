import {
  DEFAULT_TIMEZONE,
  type AttendanceDailySummaryDoc,
  type AttendanceIntervalDoc,
  type WorkScheduleDoc,
} from "./schemas.js";
import { extractLocalDateParts } from "./schedule.js";

function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function computeDailyAttendanceSummary(params: {
  siteId: string;
  workerId: string;
  workDate: string;
  intervals: AttendanceIntervalDoc[];
  schedule?: WorkScheduleDoc | null;
  unscheduledRemovals?: number;
  nowIso?: string;
}): AttendanceDailySummaryDoc {
  const {
    siteId,
    workerId,
    workDate,
    intervals,
    schedule,
    unscheduledRemovals = 0,
    nowIso = new Date().toISOString(),
  } = params;

  const sorted = [...intervals].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  const summaryId = `${siteId}_${workerId}_${workDate}`;

  if (sorted.length === 0) {
    const isHoliday = schedule?.holidays.includes(workDate) ?? false;
    return {
      summaryId,
      siteId,
      workerId,
      workDate,
      firstTimeIn: null,
      lastTimeOut: null,
      workedMinutes: 0,
      breakMinutes: 0,
      intervalCount: 0,
      unscheduledRemovals,
      dailyStatus: isHoliday ? "holiday" : "absent",
      updatedAt: nowIso,
    };
  }

  const firstTimeIn = sorted[0].startedAt;
  const closedEnds = sorted
    .map((i) => i.endedAt)
    .filter((v): v is string => Boolean(v))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  const lastTimeOut = closedEnds.length > 0 ? closedEnds[closedEnds.length - 1] : null;
  const hasOpenInterval = sorted.some((i) => i.status === "open" || !i.endedAt);

  let workedMinutes = 0;
  for (const iv of sorted) {
    if (iv.endedAt) {
      const diffMs = Math.max(
        0,
        new Date(iv.endedAt).getTime() - new Date(iv.startedAt).getTime()
      );
      workedMinutes += Math.round(diffMs / 60000);
    } else {
      const diffMs = Math.max(
        0,
        new Date(nowIso).getTime() - new Date(iv.startedAt).getTime()
      );
      workedMinutes += Math.round(diffMs / 60000);
    }
  }

  // Gap between consecutive intervals counts as break duration
  let breakMinutes = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const prevEnd = sorted[i].endedAt;
    const nextStart = sorted[i + 1].startedAt;
    if (prevEnd) {
      const gapMs = Math.max(
        0,
        new Date(nextStart).getTime() - new Date(prevEnd).getTime()
      );
      breakMinutes += Math.round(gapMs / 60000);
    }
  }

  let dailyStatus: AttendanceDailySummaryDoc["dailyStatus"] = hasOpenInterval
    ? "on_shift"
    : "present";

  if (schedule && firstTimeIn) {
    const localStart = extractLocalDateParts(
      firstTimeIn,
      schedule.timezone || DEFAULT_TIMEZONE
    );
    const shiftStartMin = parseHHMMToMinutes(schedule.shiftStart);
    const grace = schedule.graceMinutes ?? 15;
    if (!hasOpenInterval && localStart.minutesSinceMidnight > shiftStartMin + grace) {
      dailyStatus = "late";
    }
  }

  return {
    summaryId,
    siteId,
    workerId,
    workDate,
    firstTimeIn,
    lastTimeOut,
    workedMinutes,
    breakMinutes,
    intervalCount: sorted.length,
    unscheduledRemovals,
    dailyStatus,
    updatedAt: nowIso,
  };
}
