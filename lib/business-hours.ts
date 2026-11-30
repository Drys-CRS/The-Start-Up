import { BUSINESS_HOURS } from "./pricing";

// When a reply is due, counted in business hours only.
//
// The plans promise a response in business hours and never out of hours, so the
// due time has to skip evenings, weekends and US federal holidays. Vercel runs
// in UTC, so local time is worked out with Intl, which also handles daylight
// saving. Opening hours and time zone live in lib/pricing with the promise.

const MINUTE = 60_000;
const DAY = 86_400_000;

type Local = { y: number; m: number; d: number; minutes: number };

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_HOURS.timeZone,
  hourCycle: "h23",
  year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
});

function local(at: number): Local {
  const p: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(at))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return { y: p.year, m: p.month, d: p.day, minutes: p.hour * 60 + p.minute };
}

// The instant at which the business's clock reads this local date and time.
function instant(y: number, m: number, d: number, minutes: number): number {
  const wanted = Date.UTC(y, m - 1, d, 0, minutes);
  let guess = wanted;
  // Two passes settle the UTC offset, including on a day the clocks change.
  for (let i = 0; i < 2; i++) {
    const l = local(guess);
    guess += wanted - Date.UTC(l.y, l.m - 1, l.d, 0, l.minutes);
  }
  return guess;
}

const utcDay = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const key = (t: number) => new Date(t).toISOString().slice(0, 10);

// The nth weekday of a month (0 is Sunday), or the last one when n is -1.
function nth(y: number, m: number, weekday: number, n: number): number {
  if (n > 0) return Date.UTC(y, m - 1, 1 + ((weekday - utcDay(y, m, 1) + 7) % 7) + (n - 1) * 7);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Date.UTC(y, m - 1, last - ((utcDay(y, m, last) - weekday + 7) % 7));
}

// A fixed-date holiday is observed on Friday if it falls on a Saturday, and on
// Monday if it falls on a Sunday.
function observed(y: number, m: number, d: number): number {
  const t = Date.UTC(y, m - 1, d);
  const weekday = new Date(t).getUTCDay();
  return weekday === 6 ? t - DAY : weekday === 0 ? t + DAY : t;
}

function holidaysFor(y: number): number[] {
  return [
    observed(y, 1, 1),    // New Year's Day
    nth(y, 1, 1, 3),      // Martin Luther King Jr. Day
    nth(y, 2, 1, 3),      // Washington's Birthday
    nth(y, 5, 1, -1),     // Memorial Day
    observed(y, 6, 19),   // Juneteenth
    observed(y, 7, 4),    // Independence Day
    nth(y, 9, 1, 1),      // Labor Day
    nth(y, 10, 1, 2),     // Columbus Day
    observed(y, 11, 11),  // Veterans Day
    nth(y, 11, 4, 4),     // Thanksgiving
    observed(y, 12, 25),  // Christmas Day
  ];
}

export function isBusinessDay(y: number, m: number, d: number): boolean {
  const weekday = utcDay(y, m, d);
  if (weekday === 0 || weekday === 6) return false;
  const today = key(Date.UTC(y, m - 1, d));
  // Next year too: when 1 January is a Saturday it is observed on 31 December.
  return ![...holidaysFor(y), ...holidaysFor(y + 1)].some(t => key(t) === today);
}

/** The moment `hours` business hours after `from`. */
export function addBusinessHours(from: Date, hours: number): Date {
  const open = BUSINESS_HOURS.openHour * 60;
  const close = BUSINESS_HOURS.closeHour * 60;

  let left = Math.round(hours * 60);
  let { y, m, d, minutes } = local(from.getTime());

  for (;;) {
    if (isBusinessDay(y, m, d) && minutes < close) {
      const start = Math.max(minutes, open);
      if (left <= close - start) {
        // Keep the seconds only when counting started inside opening hours.
        const seconds = start === minutes ? from.getTime() % MINUTE : 0;
        return new Date(instant(y, m, d, start + left) + seconds);
      }
      left -= close - start;
    }
    const next = new Date(Date.UTC(y, m - 1, d) + DAY);
    y = next.getUTCFullYear();
    m = next.getUTCMonth() + 1;
    d = next.getUTCDate();
    minutes = 0;
    from = new Date(0); // past the first day, so no leftover seconds to carry
  }
}
