import { formatDay } from './dates.js';

// Everything the page says about a plan, as text.

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "Mon 25 Jan", or "Mon 25 to Wed 27 Jan" when the days are next to each other. */
export function describeDays(days) {
  const runs = [];
  for (const day of days) {
    const run = runs.at(-1);
    if (run && day === run.at(-1) + 1) run.push(day);
    else runs.push([day]);
  }
  return runs.map((run) => {
    if (run.length === 1) return formatDay(run[0]);
    const [first, last] = [formatDay(run[0]), formatDay(run.at(-1))];
    const sameMonth = first.slice(-3) === last.slice(-3);
    return `${sameMonth ? first.slice(0, -4) : first} to ${last}`;
  });
}

const WHO = ['You', 'They'];

/** What each person has to take off for a break, one line each. */
export function describeCost({ leave }) {
  const isPair = leave.length > 1;
  const lines = leave.flatMap((days, i) => (days.length ? [`${isPair ? WHO[i] : 'Leave'}: ${describeDays(days).join(', ')}`] : []));
  return lines.length ? lines : ['Free, no leave needed'];
}

/** The sentence at the top of the plan. `leave` is what each person has. */
export function headline({ breaks, used, spent }, leave) {
  const over = used.findIndex((days, i) => days > leave[i]);
  if (over >= 0) {
    return `You have marked ${plural(used[over], 'day')} off but ${over ? 'they' : 'you'} have ${leave[over]}. Unmark ${used[over] - leave[over]}.`;
  }
  const isPair = leave.length > 1;
  const paid = breaks.filter((b) => b.leave.some((days) => days.length));
  if (!paid.length) {
    if (!breaks.length) return `No long weekends${isPair ? ' together' : ''} without taking some leave.`;
    return `Without any more leave you still get ${plural(breaks.length, 'long weekend')}${isPair ? ' together' : ''}.`;
  }
  const days = paid.reduce((total, b) => total + b.days, 0);
  const ahead = used.map((count, i) => count - spent[i]);
  if (isPair) return `${plural(days, 'day')} off together, for ${ahead[0]} of your leave and ${ahead[1]} of theirs.`;

  const spare = leave[0] - used[0];
  return `${plural(ahead[0], spent[0] ? 'more day' : 'day')} of leave ${ahead[0] === 1 ? 'becomes' : 'become'} ${days} days off${spare ? `, with ${spare} to spare` : ''}.`;
}

/** A message to send to whoever approves your leave. */
export function leaveRequest(breaks, year) {
  const mine = breaks.map((b) => b.leave[0]).filter((days) => days.length);
  const rows = mine.map((days) => `- ${describeDays(days).join(', ')} (${plural(days.length, 'day')})`);
  return [
    `Hi, here is the leave I would like to take in ${year}, ${plural(mine.flat().length, 'day')} in all:`,
    '', ...rows, '',
    'I am telling you early so that we can plan around it. Please let me know if any of these dates are a problem.',
  ].join('\n');
}
