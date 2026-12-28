// Days are plain "YYYY-MM-DD" strings at the edges and whole numbers (days since
// 1970) inside, so no calculation ever touches a clock or a time zone.

const DAY_MS = 86_400_000;

export const toNumber = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
export const toIso = (number) => new Date(number * DAY_MS).toISOString().slice(0, 10);

/** 0 is Sunday. */
export const weekdayOf = (number) => (((number + 4) % 7) + 7) % 7;

export function format(number, options) {
  return new Date(number * DAY_MS).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
}

export const formatDay = (number) => format(number, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');

/** Today on the user's own calendar. */
export function today(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS;
}

export const WEEKENDS = {
  both: { label: 'every Saturday and Sunday', isOff: (weekday) => weekday === 0 || weekday === 6 },
  alternate: {
    label: 'Sundays, plus the second and fourth Saturdays',
    isOff: (weekday, dayOfMonth) => weekday === 0
      || (weekday === 6 && [2, 4].includes(Math.ceil(dayOfMonth / 7))),
  },
  sunday: { label: 'Sundays only', isOff: (weekday) => weekday === 0 },
};

export function isWeekend(number, kind) {
  return WEEKENDS[kind].isOff(weekdayOf(number), new Date(number * DAY_MS).getUTCDate());
}
