import { toIso } from './dates.js';
import { costOfBreak } from './planner.js';
import { describeCost, plural } from './words.js';

const MAX_LINE_BYTES = 75;

const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const compact = (day) => toIso(day).replaceAll('-', '');

/** Long lines continue on the next one after a space (RFC 5545, 3.1). Everything here is plain ASCII. */
function fold(line) {
  if (line.length <= MAX_LINE_BYTES) return line;
  return `${line.slice(0, MAX_LINE_BYTES)}\r\n${fold(` ${line.slice(MAX_LINE_BYTES)}`)}`;
}

/** An iCalendar file with one all-day event for each break. End dates are exclusive (RFC 5545). */
export function toCalendarFile(breaks, stamp = new Date()) {
  const created = `${stamp.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const events = breaks.filter(costOfBreak).flatMap((b) => [
    'BEGIN:VEVENT',
    `UID:${compact(b.from)}-${compact(b.to)}@chhutti`,
    `DTSTAMP:${created}`,
    `DTSTART;VALUE=DATE:${compact(b.from)}`,
    `DTEND;VALUE=DATE:${compact(b.to + 1)}`,
    `SUMMARY:${escapeText(`Chhutti (${plural(b.days, 'day')})`)}`,
    `DESCRIPTION:${escapeText(describeCost(b).join('\n'))}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chhutti//EN', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
