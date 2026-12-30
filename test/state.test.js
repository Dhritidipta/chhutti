import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toNumber } from '../src/dates.js';
import { toCalendarFile } from '../src/export.js';
import { LISTS, YEAR } from '../src/holidays.js';
import { makePlan } from '../src/plan.js';
import { clean, cycleDay, fromHash, holidaysOf, seenByPartner, toHash } from '../src/state.js';
import { describeCost, describeDays, headline, leaveRequest } from '../src/words.js';

const day = toNumber;
const DEFAULTS = clean(null);
const trip = { from: day('2027-01-23'), to: day('2027-01-26'), days: 4, leave: [[day('2027-01-25')]] };

test('every list is in order, in the right year, and without repeats', () => {
  for (const { holidays } of Object.values(LISTS)) {
    const dates = holidays.map((h) => h.date);
    assert.deepEqual(dates, [...new Set(dates)].sort());
    assert.ok(dates.every((date) => date.startsWith(`${YEAR}-`)));
  }
});

test('nonsense in storage falls back to defaults', () => {
  assert.deepEqual([DEFAULTS.leave, DEFAULTS.list, DEFAULTS.partner], [12, 'central', null]);
  assert.deepEqual(clean({ leave: 'lots', weekend: 'toString', extra: ['soon', '2027-13-45', '2027-02-03'] }),
    { ...DEFAULTS, extra: ['2027-02-03'] });
  assert.equal(clean({ leave: 900 }).leave, 45);
  assert.equal(clean({ partner: { leave: 3, list: 'moon' } }).partner.list, 'central');
  assert.equal(clean({ partner: 'yes' }).partner, null);
});

test('holidays an office does not give can be dropped, and others added', () => {
  const holidays = holidaysOf({ ...DEFAULTS, skipped: ['2027-03-23'], extra: ['2027-07-01'] });
  assert.equal(holidays.has(day('2027-03-23')), false);
  assert.equal(holidays.get(day('2027-07-01')).name, 'Office holiday');
});

test('a day cycles through off, must work and nothing', () => {
  const once = cycleDay(DEFAULTS, day('2027-02-03'));
  assert.deepEqual(once.fixed, ['2027-02-03']);
  const twice = cycleDay(once, day('2027-02-03'));
  assert.deepEqual([twice.fixed, twice.blocked], [[], ['2027-02-03']]);
  assert.deepEqual(cycleDay(twice, day('2027-02-03')), DEFAULTS);
});

test('neighbouring days are described as a range', () => {
  assert.deepEqual(describeDays(['2027-03-24', '2027-03-25', '2027-04-01'].map(day)), ['Wed 24 to Thu 25 Mar', 'Thu 1 Apr']);
  assert.deepEqual(describeDays(['2027-03-31', '2027-04-01'].map(day)), ['Wed 31 Mar to Thu 1 Apr']);
});

test('the leave request leaves out breaks that cost nothing', () => {
  const free = { ...trip, leave: [[]] };
  const message = leaveRequest([trip, free], 2027);
  assert.match(message, /1 day in all/);
  assert.equal(message.match(/^- /gm).length, 1);
});

test('calendar events end on the day after, as the format requires', () => {
  const file = toCalendarFile([trip], new Date(Date.UTC(2026, 11, 29, 1, 2, 3)));
  assert.match(file, /DTSTAMP:20261229T010203Z\r\nDTSTART;VALUE=DATE:20270123\r\nDTEND;VALUE=DATE:20270127\r\n/);
  assert.ok(file.split('\r\n').every((line) => line.length <= 75));
});

test('long calendar lines are folded as the format asks', () => {
  const days = ['2027-03-01', '2027-03-03', '2027-03-05', '2027-03-09', '2027-03-11', '2027-03-15'].map(day);
  const file = toCalendarFile([{ from: days[0], to: days.at(-1), days: 15, leave: [days, days] }]);
  assert.ok(file.split('\r\n').every((line) => line.length <= 75));
  assert.match(file.replaceAll('\r\n ', ''), /DESCRIPTION:You: Mon 1 Mar.*Mon 15 Mar\\nThey: Mon 1 Mar.*Mon 15 Mar\r\n/);
});

test('a day that is over was either leave or not', () => {
  const once = cycleDay(DEFAULTS, day('2027-02-03'), { isPast: true });
  assert.deepEqual(once.fixed, ['2027-02-03']);
  assert.deepEqual(cycleDay(once, day('2027-02-03'), { isPast: true }), DEFAULTS);
});

test('the sandwich rule is off unless it was switched on, and travels in a link', () => {
  assert.equal(clean({ sandwich: 'yes' }).sandwich, false);
  const state = clean({ partner: { sandwich: true } });
  assert.equal(fromHash(toHash(seenByPartner(state))).sandwich, true);
});

test('a link carries the whole plan, and for the other person it is turned round', () => {
  const state = clean({ leave: 9, list: 'karnataka', style: 'long', partner: { leave: 4, list: 'westBengal', extra: ['2027-07-01'] }, fixed: ['2027-05-18'] });
  assert.deepEqual(fromHash(toHash(state)), state);
  assert.match(toHash(state), /^#plan=[\w-]+$/);
  const theirs = seenByPartner(state);
  assert.deepEqual([theirs.leave, theirs.list, theirs.extra], [4, 'westBengal', ['2027-07-01']]);
  assert.deepEqual([theirs.partner.leave, theirs.partner.list, theirs.fixed], [9, 'karnataka', ['2027-05-18']]);
  assert.deepEqual(seenByPartner(theirs), state);
  assert.deepEqual([fromHash(''), fromHash('#plan=%%%'), fromHash('#plan=e30')], [null, null, DEFAULTS]);
});

test('the headline fits the plan', () => {
  const from = day('2027-01-01');
  const to = day('2027-12-31');
  const say = (state, start = from) => headline(makePlan(clean(state), start, to), [state.leave, state.partner?.leave].filter((n) => n !== undefined));
  assert.equal(say({ leave: 12 }), '12 days of leave become 36 days off.');
  assert.match(say({ leave: 0 }), /^Without any more leave you still get 4 long weekends\.$/);
  assert.equal(say({ leave: 1, fixed: ['2027-02-01', '2027-02-02'] }), 'You have marked 2 days off but you have 1. Unmark 1.');
  assert.match(say({ leave: 5, fixed: ['2027-02-01'] }, day('2027-06-01')), /^4 more days of leave become \d+ days off\.$/);
  assert.match(say({ leave: 5, partner: { leave: 6 } }), /^\d+ days off together, for 5 of your leave and 5 of theirs\.$/);
});

test('the cost of a break names who pays it', () => {
  const [a, b] = ['2027-03-22', '2027-03-24'].map(day);
  assert.deepEqual(describeCost({ leave: [[a, b]] }), ['Leave: Mon 22 Mar, Wed 24 Mar']);
  assert.deepEqual(describeCost({ leave: [[a], [b]] }), ['You: Mon 22 Mar', 'They: Wed 24 Mar']);
  assert.deepEqual(describeCost({ leave: [[], [b]] }), ['They: Wed 24 Mar']);
  assert.deepEqual(describeCost({ leave: [[], []] }), ['Free, no leave needed']);
});
