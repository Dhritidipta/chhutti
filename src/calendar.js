import { format, isWeekend, toIso, toNumber, weekdayOf } from './dates.js';
import { YEAR } from './holidays.js';
import { make } from './dom.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** What one day is, as CSS classes and as words for a screen reader. */
function describeDay(day, { holidays, weekend, leave, fixed, blocked, firstDay }) {
  if (holidays.has(day)) return { kind: 'holiday', words: holidays.get(day).name };
  if (isWeekend(day, weekend)) return { kind: 'weekend', words: 'weekend' };
  if (day < firstDay) return { kind: 'past', words: 'past' };
  if (fixed.has(day)) return { kind: 'leave fixed', words: 'taking leave, decided by you' };
  if (blocked.has(day)) return { kind: 'blocked', words: 'must work' };
  if (leave.has(day)) return { kind: 'leave', words: 'take leave' };
  return { kind: 'work', words: 'working day' };
}

/** All twelve months. `onDay` is called with the number of a working day when it is clicked. */
export function renderYear(info, onDay) {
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
  const names = [...info.holidays]
    .filter(([day]) => day >= first && day < first + length)
    .sort(([a], [b]) => a - b)
    .map(([day, holiday]) => make('li', {}, make('b', { text: day - first + 1 }), ` ${holiday.name}`));
  return make('section', { className: 'month' },
    make('h3', { text: format(first, { month: 'long' }) }),
    make('table', {}, make('thead', {}, make('tr', {}, ...heads)), make('tbody', {}, ...rows)),
    make('ul', { className: 'names' }, ...names));
}

function renderDay(day, info, onDay) {
  const { kind, words } = describeDay(day, info);
  const canChange = !['holiday', 'weekend', 'past'].includes(kind);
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
