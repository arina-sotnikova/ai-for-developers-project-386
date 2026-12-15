const OWNER_TIME_ZONE = "Europe/Moscow";
const BOOKING_WINDOW_DAYS = 14;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function getOwnerDateKey(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: OWNER_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function getBookingDates(now = new Date()): string[] {
  const today = getOwnerDateKey(now);
  const [year, month, day] = today.split("-").map(Number);
  const firstDay = Date.UTC(year, month - 1, day);

  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, index) => {
    const date = new Date(firstDay + index * MILLISECONDS_PER_DAY);
    return [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");
  });
}

export function isWorkingDay(dateKey: string): boolean {
  const [year, month, day] = dateKey.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday >= 1 && weekday <= 5;
}

export function formatBookingDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: OWNER_TIME_ZONE,
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function formatGuestTime(startsAt: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(startsAt));
}

export function formatGuestDate(startsAt: string): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
  }).format(new Date(startsAt));
}

export function formatOwnerDate(startsAt: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: OWNER_TIME_ZONE,
  }).format(new Date(startsAt));
}

export function formatOwnerTime(startsAt: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: OWNER_TIME_ZONE,
  }).format(new Date(startsAt));
}
