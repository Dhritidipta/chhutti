import { formatDay, toIso } from './dates.js';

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

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** A message to send to whoever approves leave. */
export function leaveRequest(breaks, year) {
  const withLeave = breaks.filter((b) => b.leave.length);
  const total = withLeave.reduce((sum, b) => sum + b.leave.length, 0);
  const rows = withLeave.map((b) => `- ${describeDays(b.leave).join(', ')} (${plural(b.leave.length, 'day')})`);
  return [
    `Hi, here is the leave I would like to take in ${year}, ${plural(total, 'day')} in all:`,
    '', ...rows, '',
    'I am telling you early so that we can plan around it. Please let me know if any of these dates are a problem.',
  ].join('\n');
}

const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const compact = (day) => toIso(day).replaceAll('-', '');

/** An iCalendar file with one all-day event for each break. End dates are exclusive (RFC 5545). */
export function toCalendarFile(breaks, stamp = new Date()) {
  const created = `${stamp.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const events = breaks.filter((b) => b.leave.length).flatMap((b) => [
    'BEGIN:VEVENT',
    `UID:${compact(b.from)}-${compact(b.to)}@chhutti`,
    `DTSTAMP:${created}`,
    `DTSTART;VALUE=DATE:${compact(b.from)}`,
    `DTEND;VALUE=DATE:${compact(b.to + 1)}`,
    `SUMMARY:${escapeText(`Chhutti (${plural(b.days, 'day')})`)}`,
    `DESCRIPTION:${escapeText(`Leave: ${describeDays(b.leave).join(', ')}`)}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chhutti//EN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
