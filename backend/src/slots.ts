import type { MeetingType, TimeSlot } from "./generated/types.gen.ts";

const OWNER_TIME_ZONE = "Europe/Moscow";
const BOOKING_WINDOW_DAYS = 14;
const WORKING_DAY_START_MINUTE = 9 * 60;
const WORKING_DAY_END_MINUTE = 18 * 60;
const SLOT_START_STEP_MINUTES = 15;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function getZonedDateTimeParts(date: Date, timeZone: string): number[] {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return ["year", "month", "day", "hour", "minute", "second"].map((type) => {
    const value = parts.find((part) => part.type === type)?.value;
    return Number(value);
  });
}

function formatDateKey(date: Date, timeZone: string): string {
  const [year, month, day] = getZonedDateTimeParts(date, timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dateKeyToUtc(dateKey: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return undefined;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return timestamp;
}

function localDateTimeToUtc(dateKey: string, minuteOfDay: number): number {
  const date = dateKeyToUtc(dateKey);
  if (date === undefined) throw new RangeError("Invalid calendar date");

  const targetUtc = date + minuteOfDay * 60 * 1000;
  let timestamp = targetUtc;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const [year, month, day, hour, minute, second] = getZonedDateTimeParts(
      new Date(timestamp),
      OWNER_TIME_ZONE,
    );
    const representedAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    timestamp = targetUtc - (representedAsUtc - timestamp);
  }

  return timestamp;
}

function isWorkingDay(dateKey: string): boolean {
  const date = dateKeyToUtc(dateKey);
  if (date === undefined) return false;
  const weekday = new Date(date).getUTCDay();
  return weekday >= 1 && weekday <= 5;
}

export function createAvailableSlots(
  meetingType: MeetingType,
  dateKey: string,
  now: Date,
): TimeSlot[] {
  const requestedDate = dateKeyToUtc(dateKey);
  const today = dateKeyToUtc(formatDateKey(now, OWNER_TIME_ZONE));

  if (
    requestedDate === undefined ||
    today === undefined ||
    !isWorkingDay(dateKey) ||
    (requestedDate - today) / MILLISECONDS_PER_DAY < 0 ||
    (requestedDate - today) / MILLISECONDS_PER_DAY >= BOOKING_WINDOW_DAYS
  ) {
    return [];
  }

  const lastStartMinute = WORKING_DAY_END_MINUTE - meetingType.durationMinutes;
  const slots: TimeSlot[] = [];

  for (
    let minuteOfDay = WORKING_DAY_START_MINUTE;
    minuteOfDay <= lastStartMinute;
    minuteOfDay += SLOT_START_STEP_MINUTES
  ) {
    const startsAt = localDateTimeToUtc(dateKey, minuteOfDay);
    if (startsAt <= now.getTime()) continue;

    slots.push({
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(startsAt + meetingType.durationMinutes * 60 * 1000).toISOString(),
    });
  }

  return slots;
}
