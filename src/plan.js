import { toNumber } from './dates.js';
import { planLeave } from './planner.js';
import { holidaysOf, officesOf } from './state.js';

/**
 * The best plan for a state between two days (inclusive), with everything the
 * page needs to draw it: the result of planLeave, plus
 *
 *   offices   each person's office, with `holidays` as a Map from day to holiday
 *   fixed     Set of days decided by hand, and `blocked` likewise
 *   firstDay  the first day that can still be planned
 */
export function makePlan(state, from, to) {
  const offices = officesOf(state).map((office) => ({ ...office, holidays: holidaysOf(office) }));
  const fixed = new Set(state.fixed.map(toNumber));
  const blocked = new Set(state.blocked.map(toNumber));
  const people = offices.map(({ leave, weekend, sandwich, holidays }) => ({ leave, weekend, sandwich, holidays: new Set(holidays.keys()) }));
  return { ...planLeave({ from, to, people, style: state.style, fixed, blocked }), offices, fixed, blocked, firstDay: from };
}
