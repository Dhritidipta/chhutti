import { isWeekend } from './dates.js';

// Total days off are the same wherever leave is taken, so what a plan is judged
// on is how the days join up. Each style says how long a break may be and what
// a break of a given length is worth.
export const STYLES = {
  short: { label: 'plenty of long weekends', longest: 5, worth: (days) => (days < 3 ? 0 : 6 + days) },
  mixed: { label: 'a mix of short and long breaks', longest: 10, worth: (days) => (days < 3 ? 0 : days ** 1.6) },
  long: { label: 'a few proper trips', longest: 17, worth: (days) => (days < 3 ? 0 : days ** 2.1) },
};

/** Working days to leave between two breaks, so the plan doesn't bunch up. */
const DAYS_BETWEEN_BREAKS = 12;

const isFree = (person, day) => person.holidays.has(day) || isWeekend(day, person.weekend);

/**
 * The days taken from a person's leave when they stay away on `days`, in order.
 * Days that are free anyway cost nothing, unless the office has the "sandwich
 * rule": then the free days between two days of leave are counted as well.
 */
export function chargedDays(person, days) {
  const taken = [...days].filter((day) => !isFree(person, day)).sort((a, b) => a - b);
  if (!person.sandwich) return taken;
  return taken.flatMap((day, i) => {
    const charged = [day];
    if (i === taken.length - 1) return charged;
    for (let next = day + 1; next < taken[i + 1]; next += 1) {
      // They were at work in between, so these are two separate absences.
      if (!isFree(person, next)) return [day];
      charged.push(next);
    }
    return charged;
  });
}

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/**
 * Finds the best way for one person, or two together, to spend their leave
 * between `from` and `to` (inclusive). A day counts as off when everybody is off.
 *
 *   people    one or two of { leave, holidays, weekend, sandwich }: the days of
 *             leave they have, a Set of day numbers that are off anyway, a key of
 *             WEEKENDS, and whether free days between two days of leave count
 *   style     a key of STYLES
 *   fixed     Set of days everybody takes off regardless. Whoever would work
 *             then uses leave, also for days before `from`
 *   blocked   Set of days that must stay working days
 *
 * Returns { breaks, used, spent }. Each break is { from, to, days, leave }, where
 * `leave` has, for each person, the days taken from their leave. `used` is how many days of leave
 * each person takes in all, and `spent` how many of those were before `from`.
 */
export function planLeave({ from, to, people, style, fixed = new Set(), blocked = new Set() }) {
  const { longest, worth } = STYLES[style];
  const isOff = (day) => fixed.has(day) || people.every((person) => isFree(person, day));

  const countLeave = (days) => people.map((person) => chargedDays(person, days).length);
  const spent = countLeave([...fixed].filter((day) => day < from));
  const taken = countLeave([...fixed].filter((day) => day <= to));
  const budgets = people.map(({ leave }, i) => Math.max(0, leave - taken[i]));

  const candidates = findCandidates();
  const planned = new Set(chooseBest().flatMap((candidate) => candidate.added));
  const allLeave = new Set([...fixed, ...planned]);
  return {
    breaks: describeBreaks(),
    used: countLeave([...allLeave].filter((day) => day <= to)),
    spent,
  };

  /** Every stretch that becomes one unbroken run of days off by adding some leave, by first day. */
  function findCandidates() {
    const found = new Map();
    for (let start = from; start <= to; start += 1) {
      // A run must start right after a working day, or it would really be longer.
      found.set(start, isOff(start - 1) ? [] : candidatesFrom(start));
    }
    return found;
  }

  function candidatesFrom(start) {
    const found = [];
    const added = [];
    const already = [...fixed].filter((day) => day >= start - longest && day <= start + 2 * longest);
    const alreadyCosts = countLeave(already);
    let cost = people.map(() => 0);
    let alreadyWorth = 0;
    let run = 0;
    for (let end = start; end <= to && end - start < longest; end += 1) {
      if (isOff(end)) {
        run += 1;
      } else {
        alreadyWorth += worth(run);
        run = 0;
        added.push(end);
        cost = countLeave([...already, ...added]).map((days, i) => days - alreadyCosts[i]);
        if (blocked.has(end) || cost.some((days, i) => days > budgets[i])) break;
      }
      if (!added.length || isOff(end + 1)) continue;
      const gain = worth(end - start + 1) - alreadyWorth - worth(run);
      if (gain > 0) found.push({ to: end, added: [...added], cost, gain });
    }
    return found;
  }

  /**
   * Weighted interval scheduling with a budget for each person. best[day][k] is the
   * most that can be gained from `day` on, where k stands for the leave that is left:
   * a mixed-radix number with one digit for each person.
   */
  function chooseBest() {
    const radix = budgets[0] + 1;
    const wallets = radix * ((budgets[1] ?? 0) + 1);
    const priceOf = ({ cost: [mine, theirs = 0] }) => mine + theirs * radix;
    const canPay = (k, { cost: [mine, theirs = 0] }) => k % radix >= mine && Math.floor(k / radix) >= theirs;
    const best = new Map();
    const nothing = new Float64Array(wallets);
    const bestFrom = (day) => best.get(day) ?? nothing;
    const valueOf = (candidate, k) => candidate.gain + bestFrom(candidate.to + DAYS_BETWEEN_BREAKS)[k - priceOf(candidate)];

    for (let day = to; day >= from; day -= 1) {
      const values = Float64Array.from(bestFrom(day + 1));
      for (const candidate of candidates.get(day)) {
        for (let k = 0; k < wallets; k += 1) {
          if (canPay(k, candidate)) values[k] = Math.max(values[k], valueOf(candidate, k));
        }
      }
      best.set(day, values);
    }

    const picks = [];
    let k = wallets - 1;
    for (let day = from; day <= to;) {
      const value = bestFrom(day)[k];
      const pick = value > bestFrom(day + 1)[k]
        && candidates.get(day).find((candidate) => canPay(k, candidate) && valueOf(candidate, k) === value);
      if (pick) {
        picks.push(pick);
        k -= priceOf(pick);
        day = pick.to + DAYS_BETWEEN_BREAKS;
      } else {
        day += 1;
      }
    }
    return picks;
  }

  /** All runs of three or more days off, whether or not they cost any leave. */
  function describeBreaks() {
    const charged = people.map((person) => new Set(chargedDays(person, allLeave)));
    const runs = [];
    let run = null;
    for (let day = from; day <= to + 1; day += 1) {
      if (day <= to && (isOff(day) || planned.has(day))) {
        run ??= { from: day, to: day, leave: people.map(() => []) };
        run.to = day;
        charged.forEach((days, i) => { if (days.has(day)) run.leave[i].push(day); });
      } else if (run) {
        run.days = run.to - run.from + 1;
        if (run.days >= 3 || run.leave.some((days) => days.length)) runs.push(run);
        run = null;
      }
    }
    return runs;
  }
}

/** Days of leave that a break costs, everybody's together. */
export const costOfBreak = ({ leave }) => sum(leave.map((days) => days.length));
