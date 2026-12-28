import { WEEKENDS, toIso, toNumber } from './dates.js';
import { LISTS, YEAR } from './holidays.js';
import { STYLES } from './planner.js';

const KEY = `chhutti.${YEAR}`;
export const MAX_LEAVE = 45;

export const DEFAULTS = {
  leave: 12,
  weekend: 'both',
  style: 'mixed',
  list: 'central',
  /** Holidays from the list that this office does not give. */
  skipped: [],
  /** Days the office gives that are not on the list. */
  extra: [],
  /** Leave already decided, and days that must be worked. */
  fixed: [],
  blocked: [],
};

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(toNumber(value));
const oneOf = (options, value, fallback) => (Object.hasOwn(options, value) ? value : fallback);
const dates = (value) => (Array.isArray(value) ? [...new Set(value.filter(isDate))].sort() : []);

/** Accepts anything and returns a usable state, because storage can be old or edited by hand. */
export function clean(saved) {
  const raw = saved && typeof saved === 'object' ? saved : {};
  const leave = Number.isInteger(raw.leave) ? raw.leave : DEFAULTS.leave;
  return {
    leave: Math.min(MAX_LEAVE, Math.max(0, leave)),
    weekend: oneOf(WEEKENDS, raw.weekend, DEFAULTS.weekend),
    style: oneOf(STYLES, raw.style, DEFAULTS.style),
    list: oneOf(LISTS, raw.list, DEFAULTS.list),
    skipped: dates(raw.skipped),
    extra: dates(raw.extra),
    fixed: dates(raw.fixed),
    blocked: dates(raw.blocked),
  };
}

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

/** Day number -> holiday, for every holiday this office really gives. */
export function holidaysOf(state) {
  const listed = LISTS[state.list].holidays.filter((holiday) => !state.skipped.includes(holiday.date));
  const added = state.extra.map((date) => ({ date, name: 'Office holiday' }));
  return new Map([...added, ...listed].map((holiday) => [toNumber(holiday.date), holiday]));
}

/** Clicking a working day goes: nothing, taking it off, must work, nothing. */
export function cycleDay(state, day) {
  const date = toIso(day);
  const without = (list) => list.filter((other) => other !== date);
  if (state.fixed.includes(date)) return { ...state, fixed: without(state.fixed), blocked: [...state.blocked, date] };
  if (state.blocked.includes(date)) return { ...state, blocked: without(state.blocked) };
  return { ...state, fixed: [...state.fixed, date] };
}
