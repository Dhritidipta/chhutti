import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWeekend, toIso, toNumber, today, weekdayOf } from '../src/dates.js';
import { LISTS } from '../src/holidays.js';
import { STYLES, chargedDays, planLeave as planForAll } from '../src/planner.js';

/** Plans for one person, with the numbers taken out of their lists. */
function planLeave({ leave, holidays, weekend, sandwich, ...rest }) {
  const { breaks, used, spent } = planForAll({ ...rest, people: [{ leave, holidays, weekend, sandwich }] });
  return { breaks: breaks.map((b) => ({ ...b, leave: b.leave[0] })), used: used[0], spent: spent[0] };
}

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

/** Every way to take at least one and at most `most` of these days off. */
function* choicesOf(workdays, most) {
  for (const [i, day] of workdays.entries()) {
    yield [day];
    if (most > 1) for (const rest of choicesOf(workdays.slice(i + 1), most - 1)) yield [day, ...rest];
  }
}

for (const sandwich of [false, true]) {
  test(`the plan is as good as an exhaustive search on a small calendar${sandwich ? ', with the sandwich rule' : ''}`, () => {
    const from = day('2027-03-01');
    const to = day('2027-03-31');
    const holidays = setOf('2027-03-10', '2027-03-23', '2027-03-26');
    const leave = 4;
    const person = { leave, holidays, weekend: 'both', sandwich };
    const { worth, longest } = STYLES.short;
    const workdays = [];
    for (let d = from; d <= to; d += 1) if (!holidays.has(d) && !isWeekend(d, 'both')) workdays.push(d);

    /** Total worth of a choice of leave days, or -1 if it breaks a rule of the planner. */
    function score(leaveDays) {
      const off = (d) => holidays.has(d) || isWeekend(d, 'both') || leaveDays.includes(d);
      if (chargedDays(person, leaveDays).length > leave) return -1;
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
    for (const choice of choicesOf(workdays, leave)) best = Math.max(best, score(choice));
    const plan = planLeave({ ...year, from, to, leave, holidays, sandwich });
    const taken = plan.breaks.flatMap((b) => b.leave).filter((d) => workdays.includes(d));
    assert.equal(score(taken), best);
  });
}

test('with the sandwich rule, free days between two days of leave count, and others do not', () => {
  const person = { holidays: setOf('2027-03-23'), weekend: 'both', sandwich: true };
  const charged = (...days) => chargedDays(person, days.map(day)).map((d) => toIso(d).slice(8));
  // Friday 19 and Monday 22, with the holiday on Tuesday 23.
  assert.deepEqual(charged('2027-03-19', '2027-03-22'), ['19', '20', '21', '22']);
  assert.deepEqual(charged('2027-03-22', '2027-03-24'), ['22', '23', '24']);
  assert.deepEqual(charged('2027-03-22'), ['22'], 'a weekend before the leave is free');
  assert.deepEqual(charged('2027-03-18', '2027-03-22'), ['18', '22'], 'work on Friday keeps them apart');
});

test('with the sandwich rule no plan spends more than there is, and what it says adds up', () => {
  for (const style of Object.keys(STYLES)) {
    for (const leave of [1, 6, 15]) {
      const { breaks, used } = planLeave({ ...year, style, leave, holidays: central, sandwich: true, fixed: setOf('2027-05-14') });
      assert.ok(used <= leave);
      assert.equal(breaks.flatMap((b) => b.leave).length, used);
    }
  }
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

test('leave from before today is spent, and only the rest is planned', () => {
  const from = day('2027-06-01');
  const fixed = setOf('2027-02-08', '2027-02-09', '2027-02-14');
  const { breaks, used, spent } = planLeave({ ...year, from, leave: 5, holidays: central, fixed });
  assert.equal(spent, 2, 'a Sunday costs nothing');
  assert.equal(used, 5);
  assert.equal(breaks.flatMap((b) => b.leave).length, 3);
  assert.ok(breaks.every((b) => b.from >= from));
});

const karnataka = new Set(LISTS.karnataka.holidays.map((h) => day(h.date)));
const pair = (mine, theirs) => [
  { leave: mine, holidays: central, weekend: 'both' },
  { leave: theirs, holidays: karnataka, weekend: 'alternate' },
];

test('two people spend leave only on days they would work, and never more than they have', () => {
  for (const style of Object.keys(STYLES)) {
    for (const [mine, theirs] of [[12, 6], [3, 20], [0, 5], [7, 0]]) {
      const people = pair(mine, theirs);
      const { breaks, used } = planForAll({ from: year.from, to: year.to, people, style });
      assert.ok(used[0] <= mine && used[1] <= theirs, `${used}`);
      people.forEach(({ holidays, weekend }, i) => {
        const works = (d) => !holidays.has(d) && !isWeekend(d, weekend);
        for (const b of breaks) {
          const days = Array.from({ length: b.days }, (_, n) => b.from + n);
          assert.deepEqual(b.leave[i], days.filter(works));
        }
        assert.equal(used[i], breaks.flatMap((b) => b.leave[i]).length);
      });
    }
  }
});

test('planning with your twin is the same as planning alone', () => {
  const me = { leave: 9, holidays: central, weekend: 'both' };
  const alone = planForAll({ from: year.from, to: year.to, style: 'mixed', people: [me] });
  const together = planForAll({ from: year.from, to: year.to, style: 'mixed', people: [me, me] });
  assert.deepEqual(together.breaks.map((b) => [b.from, b.to]), alone.breaks.map((b) => [b.from, b.to]));
  assert.deepEqual(together.used, [9, 9]);
});

test('a plan for two is as good as trying every pair of breaks', () => {
  const from = day('2027-03-01');
  const to = day('2027-04-30');
  const people = pair(3, 4);
  const { worth, longest } = STYLES.mixed;
  const works = ({ holidays, weekend }, d) => !holidays.has(d) && !isWeekend(d, weekend);
  const isOff = (d) => people.every((person) => !works(person, d));

  const stretches = [];
  for (let start = from; start <= to; start += 1) {
    for (let end = start; end <= to && end - start < longest; end += 1) {
      if (isOff(start - 1) || isOff(end + 1)) continue;
      const days = Array.from({ length: end - start + 1 }, (_, n) => start + n);
      const cost = people.map((person) => days.filter((d) => works(person, d)).length);
      let already = 0;
      let run = 0;
      for (const d of [...days, null]) {
        if (d !== null && isOff(d)) run += 1;
        else { already += worth(run); run = 0; }
      }
      if (cost[0] + cost[1]) stretches.push({ start, end, cost, gain: worth(days.length) - already });
    }
  }
  const fits = (...chosen) => people.every(({ leave }, i) => chosen.reduce((sum, s) => sum + s.cost[i], 0) <= leave);
  let best = 0;
  for (const a of stretches) {
    if (!fits(a)) continue;
    best = Math.max(best, a.gain);
    for (const b of stretches) {
      if (b.start < a.end + 12 || !fits(a, b)) continue;
      best = Math.max(best, a.gain + b.gain);
      for (const c of stretches) if (c.start >= b.end + 12 && fits(a, b, c)) best = Math.max(best, a.gain + b.gain + c.gain);
    }
  }
  const { breaks } = planForAll({ from, to, people, style: 'mixed' });
  const found = breaks.filter((b) => b.leave.flat().length)
    .reduce((sum, b) => sum + stretches.find((s) => s.start === b.from && s.end === b.to).gain, 0);
  assert.ok(best > 0);
  assert.ok(Math.abs(found - best) < 1e-9, `${found} is not ${best}`);
});

test('the largest plan for two is quick', () => {
  const start = performance.now();
  planForAll({ from: year.from, to: year.to, style: 'long', people: pair(45, 45) });
  assert.ok(performance.now() - start < 2000);
});
