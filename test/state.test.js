import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toNumber } from '../src/dates.js';
import { describeDays, leaveRequest, toCalendarFile } from '../src/export.js';
import { LISTS, YEAR } from '../src/holidays.js';
import { DEFAULTS, clean, cycleDay, holidaysOf } from '../src/state.js';

const day = toNumber;
const trip = { from: day('2027-01-23'), to: day('2027-01-26'), days: 4, leave: [day('2027-01-25')] };

test('every list is in order, in the right year, and without repeats', () => {
  for (const { holidays } of Object.values(LISTS)) {
    const dates = holidays.map((h) => h.date);
    assert.deepEqual(dates, [...new Set(dates)].sort());
    assert.ok(dates.every((date) => date.startsWith(`${YEAR}-`)));
  }
});

test('nonsense in storage falls back to defaults', () => {
  assert.deepEqual(clean(null), DEFAULTS);
  assert.deepEqual(clean({ leave: 'lots', weekend: 'toString', extra: ['soon', '2027-13-45', '2027-02-03'] }),
    { ...DEFAULTS, extra: ['2027-02-03'] });
  assert.equal(clean({ leave: 900 }).leave, 45);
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
  const free = { ...trip, leave: [] };
  const message = leaveRequest([trip, free], 2027);
  assert.match(message, /1 day in all/);
  assert.equal(message.match(/^- /gm).length, 1);
});

test('calendar events end on the day after, as the format requires', () => {
  const file = toCalendarFile([trip], new Date(Date.UTC(2026, 11, 29, 1, 2, 3)));
  assert.match(file, /DTSTAMP:20261229T010203Z\r\nDTSTART;VALUE=DATE:20270123\r\nDTEND;VALUE=DATE:20270127\r\n/);
  assert.ok(file.split('\r\n').every((line) => line.length <= 75));
});
