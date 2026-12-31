import { format, isWeekend, toIso, toNumber, weekdayOf } from './dates.js';
import { YEAR } from './holidays.js';
import { make } from './dom.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Joins the names two lists have for one day, each part once: "Independence Day, Eid-Milad". */
const mergeNames = (names) => [...new Set(names.flatMap((name) => name.split(', ')))].join(', ');

const isTheirsOnly = (takers) => takers.length > 1 && !takers[0];

/** "you both take leave", or for one person simply "take leave". */
function leaveWords(takers) {
  if (takers.length === 1) return 'take leave';
  if (takers.every(Boolean)) return 'you both take leave';
  return takers[0] ? 'you take leave' : 'they take leave';
}

/** What one day is, as CSS classes and as words for a screen reader. */
function describeDay(day, { offices, fixed, blocked, leave, firstDay }) {
  const reasons = offices.map(({ holidays, weekend }) => holidays.get(day)?.name ?? (isWeekend(day, weekend) ? 'weekend' : null));
  if (reasons.every(Boolean)) {
    const names = mergeNames(reasons.filter((reason) => reason !== 'weekend'));
    const counted = leave.has(day);
    return {
      kind: `${names ? 'holiday' : 'weekend'}${counted ? ' counted' : ''}`,
      words: `${names || 'weekend'}${counted ? ', counts as leave' : ''}`,
    };
  }
  const takers = reasons.map((reason) => !reason);
  const isTaken = fixed.has(day) || leave.has(day);
  if (isTaken) {
    const kind = `leave${fixed.has(day) ? ' fixed' : ''}${isTheirsOnly(takers) ? ' theirs' : ''}`;
    return { kind, words: `${leaveWords(takers)}${fixed.has(day) ? ', decided by you' : ''}` };
  }
  if (day < firstDay) return { kind: 'past', words: 'past' };
  if (blocked.has(day)) return { kind: 'blocked', words: 'must work' };
  const free = reasons.findIndex(Boolean);
  if (free >= 0) return { kind: 'work partly', words: `${reasons[free]}, only for ${free ? 'them' : 'you'}` };
  return { kind: 'work', words: 'working day' };
}

/** The holidays of a month as [day, name], marked when only one of two people has it. */
function holidayNames(offices, first, length) {
  const names = [];
  for (let day = first; day < first + length; day += 1) {
    const given = offices.map(({ holidays }) => holidays.get(day)?.name);
    const own = mergeNames(given.filter(Boolean));
    if (own) names.push([day, given.every(Boolean) ? own : `${own} (only ${given[0] ? 'you' : 'them'})`]);
  }
  return names;
}

/** All twelve months of a plan. `onDay` is called with the number of a working day when it is clicked. */
export function renderYear(plan, onDay) {
  const info = { ...plan, leave: new Set(plan.breaks.flatMap((b) => b.leave.flat())) };
  return Array.from({ length: 12 }, (_, month) => renderMonth(month, info, onDay));
}

function renderMonth(month, info, onDay) {
  const first = toNumber(`${YEAR}-${String(month + 1).padStart(2, '0')}-01`);
  const length = new Date(Date.UTC(YEAR, month + 1, 0)).getUTCDate();
  const cells = Array.from({ length: weekdayOf(first) }, () => make('td'));
  for (let day = first; day < first + length; day += 1) cells.push(renderDay(day, info, onDay));

  const rows = [];
  while (cells.length) rows.push(make('tr', {}, ...cells.splice(0, 7)));
  const heads = WEEKDAYS.map((name) => make('th', { scope: 'col', abbr: name, text: name.slice(0, 2) }));
  const names = holidayNames(info.offices, first, length)
    .map(([day, name]) => make('li', {}, make('b', { text: day - first + 1 }), ` ${name}`));
  return make('section', { className: 'month' },
    make('h3', { text: format(first, { month: 'long' }) }),
    make('table', {}, make('thead', {}, make('tr', {}, ...heads)), make('tbody', {}, ...rows)),
    make('ul', { className: 'names' }, ...names));
}

function renderDay(day, info, onDay) {
  const { kind, words } = describeDay(day, info);
  const canChange = !/^(holiday|weekend)/.test(kind);
  const mark = make(canChange ? 'button' : 'span', {
    className: `day ${kind}`, text: format(day, { day: 'numeric' }), title: words,
  });
  if (canChange) {
    mark.type = 'button';
    mark.dataset.day = day;
    mark.setAttribute('aria-label', `${format(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${words}`);
    mark.addEventListener('click', () => onDay(day));
  }
  const cell = make('td', {}, mark);
  cell.dataset.date = toIso(day);
  if (info.breaks.some((b) => day >= b.from && day <= b.to)) cell.className = 'break';
  return cell;
}
