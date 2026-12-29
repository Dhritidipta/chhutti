import { formatDay } from './dates.js';
import { make } from './dom.js';
import { costOfBreak } from './planner.js';
import { describeCost } from './words.js';

/** The break that gives the most days off for each day of leave. */
function bestBargain(breaks) {
  const paid = breaks.filter(costOfBreak);
  if (paid.length < 2) return null;
  const rate = (item) => item.days / costOfBreak(item);
  return paid.reduce((best, item) => (rate(item) > rate(best) ? item : best));
}

/** The breaks as list items. `onChoose` gets the one that is pressed. */
export function renderBreaks(breaks, onChoose) {
  const bargain = bestBargain(breaks);
  return breaks.map((item) => make('li', {}, renderBreak(item, item === bargain, onChoose)));
}

function renderBreak(item, isBargain, onChoose) {
  const when = item.from === item.to ? formatDay(item.from) : `${formatDay(item.from)} to ${formatDay(item.to)}`;
  const button = make('button', { type: 'button', className: costOfBreak(item) ? '' : 'free', title: 'Show in the calendar' },
    make('span', { className: 'days', text: item.days }),
    make('span', { className: 'visually-hidden', text: item.days === 1 ? 'day' : 'days' }),
    make('span', { className: 'about' },
      make('span', { className: 'when', text: when }),
      ...describeCost(item).map((text) => make('span', { className: 'cost', text })),
      ...(isBargain ? [make('span', { className: 'bargain', text: 'Best bargain' })] : [])));
  button.addEventListener('click', () => onChoose(item));
  return button;
}
