import { renderBreaks } from './breaks.js';
import { renderYear } from './calendar.js';
import { WEEKENDS, toIso, toNumber, today } from './dates.js';
import { make } from './dom.js';
import { toCalendarFile } from './export.js';
import { LISTS, YEAR } from './holidays.js';
import { makeInstallable } from './install.js';
import { renderOffice } from './office.js';
import { makePlan } from './plan.js';
import { STYLES, costOfBreak } from './planner.js';
import { MAX_LEAVE, clean, cycleDay, fromHash, load, officesOf, save, seenByPartner, toHash } from './state.js';
import { openStorage } from './storage.js';
import { headline, leaveRequest } from './words.js';

const $ = (id) => document.getElementById(id);
/** Where links lead, also from a copy of the page saved to disk. */
const WEBSITE = 'https://dhritidipta.github.io/chhutti/';
const YEAR_START = toNumber(`${YEAR}-01-01`);
const FIRST = Math.max(YEAR_START, today());
const LAST = toNumber(`${YEAR}-12-31`);
/** Many offices take a weekend between two days of leave from the leave too: the "sandwich rule". */
const SANDWICH_RULES = { free: { label: 'is free' }, counts: { label: 'counts as leave too' } };
const HINT = 'Click a working day once if you are taking it off for sure, twice if you must work that day.';
const HINT_FOR_PAST = ' Click the days of leave you have already had, so that they are counted.';

const storage = openStorage();
const shared = fromHash(window.location.hash);
let state = shared ?? load(storage);
let plan = null;

function update(changes) {
  state = clean({ ...state, ...changes });
  save(storage, state);
  // From now on this is the plan kept here, not the one in the link that opened the page.
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  render();
}

/** Changes the office of the person planning (0) or of the one going along (1). */
function updateOffice(index, changes) {
  update(index ? { partner: { ...state.partner, ...changes } } : changes);
}

function render() {
  plan = makePlan(state, FIRST, LAST);
  const offices = officesOf(state);
  const isPair = offices.length > 1;

  $('result').textContent = headline(plan, offices.map(({ leave }) => leave));
  $('breaks').replaceChildren(...renderBreaks(plan.breaks, showInCalendar));
  keepingFocus(() => {
    $('months').replaceChildren(...renderYear(plan, (day) => update(cycleDay(state, day, { isPast: day < FIRST }))));
    renderOffices(offices);
  });
  $('source').textContent = `Dates come from ${[...new Set(offices.map(({ list }) => LISTS[list].source))].join(' and ')}. Eid, Bakrid and Muharram can move by a day with the moon.`;
  $('partner').hidden = !isPair;
  $('key-counted').hidden = !offices.some(({ sandwich }) => sandwich);
  $('key-theirs').hidden = !isPair;
  $('link').textContent = isPair ? 'Copy a link for them' : 'Copy a link to this plan';
  $('copy').disabled = !plan.breaks.some(({ leave }) => leave[0].length);
  $('download').disabled = !plan.breaks.some(costOfBreak);
}

/** Drawing again replaces whatever was pressed, so find its successor for the keyboard. */
function keepingFocus(draw) {
  const { day, date } = document.activeElement?.dataset ?? {};
  const office = [...$('offices').children].findIndex((element) => element.contains(document.activeElement));
  draw();
  const next = day ? $('months').querySelector(`[data-day="${day}"]`)
    : date ? $('offices').children[office]?.querySelector(`input[data-date="${date}"]`) : null;
  next?.focus({ preventScroll: true });
}

function renderOffices(offices) {
  const wasOpen = [...$('offices').children].map((details) => details.open);
  const titles = ['Holidays my office gives', 'Holidays their office gives'];
  $('offices').replaceChildren(...offices.map((office, i) => renderOffice(office, {
    title: titles[i], isOpen: wasOpen[i] ?? false, onChange: (changes) => updateOffice(i, changes),
  })));
}

const cellOf = (day) => document.querySelector(`[data-date="${toIso(day)}"]`);

function showInCalendar({ from, to }) {
  for (const cell of document.querySelectorAll('.chosen')) cell.classList.remove('chosen');
  for (let day = from; day <= to; day += 1) cellOf(day)?.classList.add('chosen');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cellOf(from)?.closest('.month').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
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

async function copy(text, { fileName, done }) {
  try {
    await navigator.clipboard.writeText(text);
    say(done);
  } catch {
    download(fileName, 'text/plain', text);
    say('Could not reach the clipboard, so it was saved as a file.');
  }
}

function fillSelect(id, options, onChange) {
  $(id).append(...Object.entries(options).map(([value, { label }]) => make('option', { value, text: label })));
  $(id).addEventListener('change', () => onChange($(id).value));
}

/** The four blanks about an office, whose ids start with `prefix`. */
function bindOffice(prefix, index) {
  fillSelect(`${prefix}weekend`, WEEKENDS, (weekend) => updateOffice(index, { weekend }));
  fillSelect(`${prefix}list`, LISTS, (list) => updateOffice(index, { list }));
  fillSelect(`${prefix}sandwich`, SANDWICH_RULES, (rule) => updateOffice(index, { sandwich: rule === 'counts' }));
  const leave = $(`${prefix}leave`);
  leave.addEventListener('input', () => {
    // Leave the field alone while it is empty or half typed.
    if (leave.value !== '') updateOffice(index, { leave: Math.min(MAX_LEAVE, Math.max(0, Math.round(leave.valueAsNumber))) });
  });
  leave.addEventListener('change', () => { leave.value = officesOf(state)[index].leave; });
}

/** Puts the state into the sentence at the top. */
function fillSentence() {
  officesOf(state).forEach(({ leave, weekend, list, sandwich }, i) => {
    const prefix = i ? 'partner-' : '';
    $(`${prefix}leave`).value = leave;
    $(`${prefix}weekend`).value = weekend;
    $(`${prefix}list`).value = list;
    $(`${prefix}sandwich`).value = sandwich ? 'counts' : 'free';
  });
  $('style').value = state.style;
  $('company').value = state.partner ? 'together' : 'alone';
}

function bindControls() {
  bindOffice('', 0);
  bindOffice('partner-', 1);
  fillSelect('style', STYLES, (style) => update({ style }));
  $('company').addEventListener('change', () => {
    update({ partner: $('company').value === 'together' ? {} : null });
    fillSentence();
  });
  $('ask').addEventListener('submit', (event) => event.preventDefault());
  $('copy').addEventListener('click', () => copy(leaveRequest(plan.breaks, YEAR), {
    fileName: 'leave request.txt', done: 'Copied. Paste it to your manager.',
  }));
  $('link').addEventListener('click', () => copy(WEBSITE + toHash(seenByPartner(state)), {
    fileName: 'link to our plan.txt',
    done: state.partner ? 'Copied. It opens this plan from their side.' : 'Copied. Whoever opens it sees this plan.',
  }));
  $('download').addEventListener('click', () => {
    download(`chhutti-${YEAR}.ics`, 'text/calendar', toCalendarFile(plan.breaks));
    say('Saved. Open the file to add your breaks to a calendar.');
  });
  $('reset').addEventListener('click', () => {
    update(clean(null));
    fillSentence();
  });
}

$('hint').textContent = FIRST > YEAR_START ? HINT + HINT_FOR_PAST : HINT;
bindControls();
fillSentence();
render();
if (shared) say('This plan came from a link. Your own is kept until you change something here.');
// A link pasted into a page that is already open changes only the end of the address.
window.addEventListener('hashchange', () => window.location.reload());
makeInstallable();
