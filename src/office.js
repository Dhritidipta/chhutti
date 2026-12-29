import { formatDay, isWeekend, toNumber } from './dates.js';
import { make } from './dom.js';
import { LISTS, YEAR } from './holidays.js';

/**
 * The holidays one office gives, as a list that opens. `onChange` gets the parts
 * of the office that change. `isOpen` keeps it open when it is drawn again.
 */
export function renderOffice(office, { title, isOpen, onChange }) {
  const details = make('details', { open: isOpen },
    make('summary', { text: title }),
    make('p', { text: 'Untick the ones the office works through.' }),
    make('ul', { className: 'holidays' }, ...renderHolidays(office, onChange)),
    renderAddForm(office, onChange));
  return details;
}

function renderHolidays(office, onChange) {
  const listed = LISTS[office.list].holidays.map((holiday) => ({ ...holiday, given: !office.skipped.includes(holiday.date) }));
  const added = office.extra.map((date) => ({ date, name: 'Added by you', given: true, isExtra: true }));
  const all = [...listed, ...added].sort((a, b) => a.date.localeCompare(b.date));
  return all.map(({ date, name, given, isExtra }) => {
    const box = make('input', { type: 'checkbox', checked: given });
    box.dataset.date = date;
    box.addEventListener('change', () => {
      const list = isExtra ? 'extra' : 'skipped';
      const without = office[list].filter((other) => other !== date);
      onChange({ [list]: isExtra || box.checked ? without : [...without, date] });
    });
    const isLost = isWeekend(toNumber(date), office.weekend);
    return make('li', {}, make('label', { className: isLost ? 'lost' : '' },
      box, make('span', { text: formatDay(toNumber(date)) }), make('span', { text: isLost ? `${name} (on a weekend)` : name })));
  });
}

function renderAddForm(office, onChange) {
  const date = make('input', { type: 'date', required: true, min: `${YEAR}-01-01`, max: `${YEAR}-12-31` });
  const form = make('form', { className: 'add' },
    make('label', { text: 'Add a day ' }, date),
    make('button', { type: 'submit', text: 'Add' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onChange({ extra: [...office.extra, date.value] });
  });
  return form;
}
