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

/**
 * Finds the best way to spend `leave` days between `from` and `to` (inclusive).
 *
 *   holidays  Set of day numbers that are off anyway
 *   weekend   a key of WEEKENDS
 *   style     a key of STYLES
 *   fixed     Set of days the user is taking off regardless; they use up leave
 *   blocked   Set of days that must stay working days
 *
 * Returns { breaks, used }, where each break is { from, to, days, leave: [day] }.
 */
export function planLeave({ from, to, leave, holidays, weekend, style, fixed = new Set(), blocked = new Set() }) {
  const { longest, worth } = STYLES[style];
  const isFree = (day) => holidays.has(day) || isWeekend(day, weekend);
  const taken = [...fixed].filter((day) => day >= from && day <= to && !isFree(day));
  const takenSet = new Set(taken);
  const isOff = (day) => isFree(day) || takenSet.has(day);
  const budget = Math.max(0, leave - taken.length);

  const candidates = findCandidates();
  const chosen = chooseBest();
  const breaks = describeBreaks(chosen.flatMap((candidate) => candidate.leave));
  return { breaks, used: taken.length + chosen.reduce((sum, c) => sum + c.leave.length, 0) };

  /** Every stretch that becomes one unbroken run of days off by adding some leave. */
  function findCandidates() {
    const found = [];
    for (let start = from; start <= to; start += 1) {
      // A run must start right after a working day, or it would really be longer.
      if (isOff(start - 1)) continue;
      const added = [];
      let alreadyWorth = 0;
      let run = 0;
      for (let end = start; end <= to && end - start < longest; end += 1) {
        if (isOff(end)) {
          run += 1;
        } else {
          alreadyWorth += worth(run);
          run = 0;
          if (blocked.has(end) || added.length === budget) break;
          added.push(end);
        }
        if (!added.length || isOff(end + 1)) continue;
        const gain = worth(end - start + 1) - alreadyWorth - worth(run);
        if (gain > 0) found.push({ from: start, to: end, leave: [...added], gain });
      }
    }
    return found;
  }

  /**
   * Weighted interval scheduling with a budget. best[i][k] is the most that can
   * be gained from the candidates from i on with k days of leave left.
   */
  function chooseBest() {
    const count = candidates.length;
    const best = Array.from({ length: count + 1 }, () => new Float64Array(budget + 1));
    const next = candidates.map((candidate) => {
      const earliest = candidate.to + DAYS_BETWEEN_BREAKS;
      let low = 0;
      let high = count;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (candidates[middle].from < earliest) low = middle + 1;
        else high = middle;
      }
      return low;
    });
    const gainIfTaken = (i, k) => (candidates[i].leave.length > k
      ? -1 : candidates[i].gain + best[next[i]][k - candidates[i].leave.length]);
    for (let i = count - 1; i >= 0; i -= 1) {
      for (let k = 0; k <= budget; k += 1) best[i][k] = Math.max(best[i + 1][k], gainIfTaken(i, k));
    }
    const picks = [];
    for (let i = 0, k = budget; i < count;) {
      if (gainIfTaken(i, k) > best[i + 1][k]) {
        picks.push(candidates[i]);
        k -= candidates[i].leave.length;
        i = next[i];
      } else {
        i += 1;
      }
    }
    return picks;
  }

  /** All runs of three or more days off, whether or not they cost any leave. */
  function describeBreaks(planned) {
    const leaveDays = new Set([...taken, ...planned]);
    const runs = [];
    let run = null;
    for (let day = from; day <= to + 1; day += 1) {
      if (day <= to && (isFree(day) || leaveDays.has(day))) {
        run ??= { from: day, to: day, leave: [] };
        run.to = day;
        if (leaveDays.has(day)) run.leave.push(day);
      } else if (run) {
        run.days = run.to - run.from + 1;
        if (run.days >= 3 || run.leave.length) runs.push(run);
        run = null;
      }
    }
    return runs;
  }
}
