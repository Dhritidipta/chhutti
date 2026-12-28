import { renderYear } from './calendar.js';
import { WEEKENDS, formatDay, isWeekend, toIso, toNumber, today } from './dates.js';
import { make } from './dom.js';
import { describeDays, leaveRequest, toCalendarFile } from './export.js';
import { LISTS, YEAR } from './holidays.js';
import { STYLES, planLeave } from './planner.js';
import { MAX_LEAVE, clean, cycleDay, holidaysOf, load, save } from './state.js';
import { openStorage } from './storage.js';

const $ = (id) => document.getElementById(id);
const FIRST = Math.max(toNumber(`${YEAR}-01-01`), today());
const LAST = toNumber(`${YEAR}-12-31`);

const storage = openStorage();
let state = load(storage);
let breaks = [];

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function update(changes) {
  state = clean({ ...state, ...changes });
  save(storage, state);
  render();
}

function render() {
  const holidays = holidaysOf(state);
  const fixed = new Set(state.fixed.map(toNumber));
  const blocked = new Set(state.blocked.map(toNumber));
  const plan = planLeave({
    from: FIRST, to: LAST, leave: state.leave, holidays: new Set(holidays.keys()),
    weekend: state.weekend, style: state.style, fixed, blocked,
  });
  breaks = plan.breaks;

  renderResult(plan.used);
  const bargain = bestBargain(breaks);
  $('breaks').replaceChildren(...breaks.map((item) => renderBreak(item, item === bargain)));
  const leave = new Set(breaks.flatMap((b) => b.leave));
  // Redrawing replaces the clicked day, so remember where the keyboard was.
  const focused = document.activeElement?.dataset.day;
  $('months').replaceChildren(...renderYear(
    { holidays, weekend: state.weekend, leave, fixed, blocked, breaks, firstDay: FIRST },
    (day) => update(cycleDay(state, day)),
  ));
  if (focused) document.querySelector(`[data-day="${focused}"]`)?.focus({ preventScroll: true });
  renderHolidayChoices();
  $('source').textContent = `Dates come from ${LISTS[state.list].source}. Eid, Bakrid and Muharram can move by a day with the moon.`;
  for (const id of ['copy', 'download']) $(id).disabled = leave.size === 0;
}

function renderResult(used) {
  const paid = breaks.filter((b) => b.leave.length);
  const days = paid.reduce((sum, b) => sum + b.days, 0);
  if (used > state.leave) {
    $('result').textContent = `You have marked ${plural(used, 'day')} off but have ${state.leave}. Unmark ${used - state.leave}.`;
  } else if (!paid.length) {
    $('result').textContent = breaks.length
      ? `Without any leave you still get ${plural(breaks.length, 'long weekend')}.`
      : 'No long weekends without taking some leave.';
  } else {
    const spare = state.leave - used;
    $('result').textContent = `${plural(used, 'day')} of leave ${used === 1 ? 'becomes' : 'become'} ${days} days off${spare ? `, with ${spare} to spare` : ''}.`;
  }
}

/** The break that gives the most days off for each day of leave. */
function bestBargain(all) {
  const paid = all.filter((b) => b.leave.length);
  if (paid.length < 2) return null;
  return paid.reduce((best, b) => (b.days / b.leave.length > best.days / best.leave.length ? b : best));
}

function renderBreak(item, isBargain) {
  const button = make('button', { type: 'button', className: item.leave.length ? '' : 'free' },
    make('span', { className: 'days', text: item.days }),
    make('span', { className: 'visually-hidden', text: item.days === 1 ? 'day' : 'days' }),
    make('span', { className: 'when', text: item.from === item.to ? formatDay(item.from) : `${formatDay(item.from)} to ${formatDay(item.to)}` }),
    make('span', { className: 'cost', text: item.leave.length ? `Leave: ${describeDays(item.leave).join(', ')}` : 'Free, no leave needed' }),
    ...(isBargain ? [make('span', { className: 'bargain', text: 'Best bargain' })] : []));
  button.title = 'Show in the calendar';
  button.addEventListener('click', () => {
    for (const cell of document.querySelectorAll('.chosen')) cell.classList.remove('chosen');
    for (let day = item.from; day <= item.to; day += 1) cellOf(day)?.classList.add('chosen');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cellOf(item.from)?.closest('.month').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  });
  return make('li', {}, button);
}

const cellOf = (day) => document.querySelector(`[data-date="${toIso(day)}"]`);

function renderHolidayChoices() {
  const listed = LISTS[state.list].holidays.map((holiday) => ({ ...holiday, given: !state.skipped.includes(holiday.date) }));
  const added = state.extra.map((date) => ({ date, name: 'Added by you', given: true, isExtra: true }));
  const all = [...listed, ...added].sort((a, b) => a.date.localeCompare(b.date));
  $('holidays').replaceChildren(...all.map(({ date, name, given, isExtra }) => {
    const box = make('input', { type: 'checkbox', checked: given });
    box.addEventListener('change', () => {
      const list = isExtra ? 'extra' : 'skipped';
      const without = state[list].filter((other) => other !== date);
      update({ [list]: isExtra || box.checked ? without : [...without, date] });
    });
    const isLost = isWeekend(toNumber(date), state.weekend);
    return make('li', {}, make('label', { className: isLost ? 'lost' : '' },
      box, make('span', { text: formatDay(toNumber(date)) }), make('span', { text: isLost ? `${name} (on a weekend)` : name })));
  }));
}

function fillSelect(id, options, key) {
  $(id).append(...Object.entries(options).map(([value, { label }]) => make('option', { value, text: label })));
  $(id).value = state[key];
  $(id).addEventListener('change', () => update({ [key]: $(id).value }));
}

function say(message) {
  $('note').textContent = message;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => { $('note').textContent = ''; }, 6000);
}

function download(name, type, content) {
  const link = make('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function fillControls() {
  $('leave').value = state.leave;
  $('weekend').value = state.weekend;
  $('list').value = state.list;
  $('style').value = state.style;
}

fillSelect('weekend', WEEKENDS, 'weekend');
fillSelect('list', LISTS, 'list');
fillSelect('style', STYLES, 'style');
fillControls();

$('ask').addEventListener('submit', (event) => event.preventDefault());
$('leave').addEventListener('input', () => {
  // Leave the field alone while it is empty or half typed.
  if ($('leave').value !== '') update({ leave: Math.min(MAX_LEAVE, Math.max(0, Math.round($('leave').valueAsNumber))) });
});
$('leave').addEventListener('change', () => { $('leave').value = state.leave; });

$('extra').min = `${YEAR}-01-01`;
$('extra').max = `${YEAR}-12-31`;
$('add').addEventListener('submit', (event) => {
  event.preventDefault();
  update({ extra: [...state.extra, $('extra').value] });
  $('extra').value = '';
});

$('copy').addEventListener('click', async () => {
  const message = leaveRequest(breaks, YEAR);
  try {
    await navigator.clipboard.writeText(message);
    say('Copied. Paste it to your manager.');
  } catch {
    download('leave request.txt', 'text/plain', message);
    say('Could not reach the clipboard, so it was saved as a file.');
  }
});
$('download').addEventListener('click', () => {
  download(`chhutti-${YEAR}.ics`, 'text/calendar', toCalendarFile(breaks));
  say('Saved. Open the file to add your breaks to a calendar.');
});
$('reset').addEventListener('click', () => {
  state = clean(null);
  save(storage, state);
  fillControls();
  render();
});

render();
