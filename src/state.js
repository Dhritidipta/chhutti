import { WEEKENDS, toIso, toNumber } from './dates.js';
import { LISTS, YEAR } from './holidays.js';
import { STYLES } from './planner.js';

const KEY = `chhutti.${YEAR}`;
export const MAX_LEAVE = 45;

const DEFAULT_OFFICE = {
  leave: 12,
  weekend: 'both',
  list: 'central',
  /** Whether free days between two days of leave are taken from the leave as well. */
  sandwich: false,
  /** Holidays from the list that this office does not give. */
  skipped: [],
  /** Days the office gives that are not on the list. */
  extra: [],
};

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(toNumber(value));
const oneOf = (options, value, fallback) => (Object.hasOwn(options, value) ? value : fallback);
const dates = (value) => (Array.isArray(value) ? [...new Set(value.filter(isDate))].sort() : []);
const objectOr = (value, fallback) => (value && typeof value === 'object' ? value : fallback);

function cleanOffice(raw) {
  const leave = Number.isInteger(raw.leave) ? raw.leave : DEFAULT_OFFICE.leave;
  return {
    leave: Math.min(MAX_LEAVE, Math.max(0, leave)),
    weekend: oneOf(WEEKENDS, raw.weekend, DEFAULT_OFFICE.weekend),
    list: oneOf(LISTS, raw.list, DEFAULT_OFFICE.list),
    sandwich: raw.sandwich === true,
    skipped: dates(raw.skipped),
    extra: dates(raw.extra),
  };
}

/**
 * Accepts anything and returns a usable state, because storage and links can be
 * old or edited by hand. A state is the office of the person planning, plus:
 *
 *   style     a key of STYLES
 *   partner   the office of the person they are planning with, or null
 *   fixed     leave already decided, for both when there are two
 *   blocked   days that must be worked
 */
export function clean(saved) {
  const raw = objectOr(saved, {});
  const partner = objectOr(raw.partner, null);
  return {
    ...cleanOffice(raw),
    style: oneOf(STYLES, raw.style, 'mixed'),
    partner: partner && cleanOffice(partner),
    fixed: dates(raw.fixed),
    blocked: dates(raw.blocked),
  };
}

/** Everybody the plan is for: one person or two. */
export const officesOf = (state) => (state.partner ? [state, state.partner] : [state]);

export function load(storage) {
  try {
    return clean(JSON.parse(storage.getItem(KEY)));
  } catch {
    return clean(null);
  }
}

export function save(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    // The plan on screen is still right; it just won't be remembered.
  }
}

/** The same plan as the other person sees it: their office first. */
export function seenByPartner(state) {
  if (!state.partner) return state;
  const { style, partner, fixed, blocked, ...mine } = state;
  return { ...partner, style, partner: mine, fixed, blocked };
}

const HASH = '#plan=';

/** A state as the end of a web address, which never reaches any server. */
export function toHash(state) {
  // Only dates and keys are in there, so plain base64 can hold it.
  return HASH + btoa(JSON.stringify(state)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The state in a web address, or null if there is none that can be read. */
export function fromHash(hash) {
  if (!hash.startsWith(HASH)) return null;
  try {
    return clean(JSON.parse(atob(hash.slice(HASH.length).replaceAll('-', '+').replaceAll('_', '/'))));
  } catch {
    return null;
  }
}

/** Day number -> holiday, for every holiday this office really gives. */
export function holidaysOf(office) {
  const listed = LISTS[office.list].holidays.filter((holiday) => !office.skipped.includes(holiday.date));
  const added = office.extra.map((date) => ({ date, name: 'Office holiday' }));
  return new Map([...added, ...listed].map((holiday) => [toNumber(holiday.date), holiday]));
}

/**
 * Clicking a working day goes: nothing, taking it off, must work, nothing.
 * A day that is over was either taken off or not.
 */
export function cycleDay(state, day, { isPast = false } = {}) {
  const date = toIso(day);
  const without = (list) => list.filter((other) => other !== date);
  if (state.fixed.includes(date)) {
    return { ...state, fixed: without(state.fixed), blocked: isPast ? state.blocked : [...state.blocked, date] };
  }
  if (state.blocked.includes(date) && !isPast) return { ...state, blocked: without(state.blocked) };
  return { ...state, fixed: [...state.fixed, date], blocked: without(state.blocked) };
}
