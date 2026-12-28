import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWeekend, toIso, toNumber, today, weekdayOf } from '../src/dates.js';
import { LISTS } from '../src/holidays.js';
import { STYLES, planLeave } from '../src/planner.js';

const day = toNumber;
const setOf = (...days) => new Set(days.map(day));
const year = { from: day('2027-01-01'), to: day('2027-12-31'), weekend: 'both', style: 'short' };
const central = new Set(LISTS.central.holidays.map((h) => day(h.date)));

test('dates survive the round trip and know their weekday', () => {
  assert.equal(toIso(day('2027-02-28') + 1), '2027-03-01');
  assert.equal(weekdayOf(day('2027-01-01')), 5);
  assert.equal(toIso(today(new Date(2027, 0, 1, 0, 5))), '2027-01-01');
});

test('weekend rules', () => {
  const saturdays = ['2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23', '2027-01-30'].map(day);
  assert.deepEqual(saturdays.map((d) => isWeekend(d, 'alternate')), [false, true, false, true, false]);
  assert.ok(saturdays.every((d) => isWeekend(d, 'both') && !isWeekend(d, 'sunday')));
});

test('one day of leave bridges a Tuesday holiday to the weekend', () => {
  // Republic Day 2027 is a Tuesday, so the Monday joins it to Saturday.
  const { breaks, used } = planLeave({
    ...year, from: day('2027-01-11'), to: day('2027-02-05'), leave: 1, holidays: setOf('2027-01-26'),
  });
  assert.equal(used, 1);
  assert.deepEqual(breaks.map((b) => [toIso(b.from), toIso(b.to), b.days, b.leave.map(toIso)]),
    [['2027-01-23', '2027-01-26', 4, ['2027-01-25']]]);
});

test('with no leave it still lists the weekends that are long anyway', () => {
  const { breaks, used } = planLeave({ ...year, leave: 0, holidays: central });
  assert.equal(used, 0);
  assert.equal(breaks.length, 4);
  assert.ok(breaks.every((b) => b.days >= 3 && b.leave.length === 0));
});

test('blocked days are never used, and fixed days always are', () => {
  const blocked = new Set(Array.from({ length: 90 }, (_, i) => day('2027-01-01') + i));
  const fixed = setOf('2027-07-14');
  const { breaks, used } = planLeave({ ...year, leave: 10, holidays: central, blocked, fixed });
  const leave = breaks.flatMap((b) => b.leave);
  assert.ok(leave.every((d) => !blocked.has(d)));
  assert.ok(leave.includes(day('2027-07-14')));
  assert.equal(used, leave.length);
  assert.ok(used <= 10);
});

for (const style of Object.keys(STYLES)) {
  test(`"${style}" plans spend the leave, respect the longest break, and never count a holiday as leave`, () => {
    for (const leave of [1, 5, 12, 24]) {
      const { breaks, used } = planLeave({ ...year, style, leave, holidays: central });
      assert.equal(used, leave);
      for (const b of breaks) {
        assert.ok(b.days <= STYLES[style].longest || !b.leave.length);
        assert.ok(b.leave.every((d) => !central.has(d) && !isWeekend(d, 'both')));
      }
    }
  });
}

test('longer trips really are longer', () => {
  const longestBreak = (style) => Math.max(...planLeave({ ...year, style, leave: 15, holidays: central }).breaks.map((b) => b.days));
  assert.ok(longestBreak('long') > longestBreak('mixed'));
  assert.ok(longestBreak('mixed') > longestBreak('short'));
});

test('the plan is as good as an exhaustive search on a small calendar', () => {
  const from = day('2027-03-01');
  const to = day('2027-03-31');
  const holidays = setOf('2027-03-10', '2027-03-23', '2027-03-26');
  const { worth, longest } = STYLES.short;
  const workdays = [];
  for (let d = from; d <= to; d += 1) if (!holidays.has(d) && !isWeekend(d, 'both')) workdays.push(d);

  /** Total worth of a choice of leave days, or -1 if it breaks a rule of the planner. */
  function score(leaveDays) {
    const off = (d) => holidays.has(d) || isWeekend(d, 'both') || leaveDays.includes(d);
    let total = 0;
    let previousEnd = -Infinity;
    for (let d = from; d <= to; d += 1) {
      if (!off(d) || off(d - 1)) continue;
      let end = d;
      while (off(end + 1)) end += 1;
      if (end > to) return -1;
      if (leaveDays.some((x) => x >= d && x <= end)) {
        if (end - d + 1 > longest || d < previousEnd + 12) return -1;
        previousEnd = end;
      }
      total += worth(end - d + 1);
    }
    return total;
  }

  let best = 0;
  for (const a of workdays) {
    for (const b of workdays) {
      for (const c of workdays) if (a < b && b < c) best = Math.max(best, score([a, b, c]));
      if (a < b) best = Math.max(best, score([a, b]));
    }
  }
  const plan = planLeave({ ...year, from, to, leave: 3, holidays });
  assert.equal(score(plan.breaks.flatMap((b) => b.leave)), best);
});

test('every holiday list is in order, without repeats, and inside the year', () => {
  for (const { label, holidays } of Object.values(LISTS)) {
    const dates = holidays.map((h) => h.date);
    assert.deepEqual(dates, [...new Set(dates)].sort(), label);
    assert.ok(dates.every((date) => date.startsWith('2027-') && toIso(day(date)) === date), label);
    // Every Indian office closes on the three national holidays.
    for (const date of ['2027-01-26', '2027-08-15', '2027-10-02']) assert.ok(dates.includes(date), `${label} ${date}`);
  }
});
