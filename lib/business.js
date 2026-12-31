import {fromRD, toRD, mod, weekday, requireDay, gregorianLeap, DAY_LIMIT} from "./calendars.js";

export const conventions = ["ACT/360", "ACT/365 Fixed", "ACT/ACT ISDA", "30/360 US", "30E/360 Euro"];

function fraction(numerator, denominator) {
  if (numerator === 0) return {numerator: 0, denominator: 1, value: 0};
  let a = Math.abs(numerator), b = denominator;
  while (b) [a, b] = [b, a % b];
  return {numerator: numerator / a, denominator: denominator / a, value: numerator / denominator};
}
function endOfFebruary(y, m, d) {
  return m === 2 && d === (gregorianLeap(y) ? 29 : 28);
}
export function dayCount(start, end, basis) {
  requireDay(start);
  requireDay(end);
  const index = conventions.indexOf(basis);
  if (index < 0) throw Error("Unknown day-count convention");
  const sign = start <= end ? 1 : -1;
  if (sign < 0) [start, end] = [end, start];
  const actual = (end - start) * sign;
  if (index < 2) return fraction(actual, index === 0 ? 360 : 365);
  const [y, m, first] = fromRD("gregorian", start);
  const [z, n, last] = fromRD("gregorian", end);
  if (index === 2) {
    const a = gregorianLeap(y) ? 366 : 365, b = gregorianLeap(z) ? 366 : 365;
    if (y === z) return fraction(actual, a);
    // Split at January 1. Whole intervening years each contribute exactly one.
    const head = toRD("gregorian", y + 1, 1, 1) - start;
    const tail = end - toRD("gregorian", z, 1, 1);
    return fraction(sign * (head * b + tail * a + (z - y - 1) * a * b), a * b);
  }
  let d = Math.min(first, 30), e = Math.min(last, 30);
  if (index === 3) {
    const feb = endOfFebruary(y, m, first);
    if (feb) d = 30;
    if (feb && endOfFebruary(z, n, last)) e = 30;
    if (last === 31 && d < 30) e = 31;
  }
  return fraction(sign * (360 * (z - y) + 30 * (n - m) + e - d), 360);
}

function nthWeekday(y, m, w, nth) {
  const start = toRD("gregorian", y, m, 1);
  const end = toRD("gregorian", y + Number(m === 12), m % 12 + 1, 1) - 1;
  const rd = nth < 0 ? end - mod(weekday(end) - w, 7)
    : start + mod(w - weekday(start), 7) + (nth - 1) * 7;
  return rd <= end ? rd : null;
}

function validateRule(rule) {
  const {type, month, day, nth, weekDay, rd, name, observe} = rule;
  if (typeof name !== "string" || !name || name.length > 64) throw Error("Expected a holiday name (1–64 characters)");
  if (type === "once") requireDay(rd);
  else if (type === "fixed") toRD("gregorian", 2000, month, day);
  else if (type === "nth") {
    toRD("gregorian", 2000, month, 1);
    if (![1, 2, 3, 4, 5, 6, 7].includes(weekDay) || ![-1, 1, 2, 3, 4, 5].includes(nth)) {
      throw Error("Expected weekday Mon–Sun and 1–5 or last");
    }
  } else throw Error("Expected fixed, nth or once");
  return {type, month, day, nth, weekDay, rd, name, observe: !!observe};
}

function recurringDate(rule, y) {
  if (rule.type === "nth") return nthWeekday(y, rule.month, rule.weekDay, rule.nth);
  if (rule.month === 2 && rule.day === 29 && !gregorianLeap(y)) return null;
  return toRD("gregorian", y, rule.month, rule.day);
}

export function businessCalendar(rules = [], chargeYear = null) {
  if (rules.length > 32) throw Error("At most 32 holiday rules");
  const list = rules.map(validateRule);
  const cache = new Map();
  function holidays(y) {
    if (!cache.has(y)) {
      // Work in an equivalent 400-year cycle so the adjacent years and
      // the first/last partial years need no out-of-range date conversions.
      if (!Number.isSafeInteger(y)) throw Error("Invalid year");
      const base = 2000 + mod(y, 400);
      const shift = (y - base) / 400 * 146097;
      const begin = Math.max(-DAY_LIMIT, toRD("gregorian", base, 1, 1) + shift);
      const end = Math.min(DAY_LIMIT + 1, toRD("gregorian", base + 1, 1, 1) + shift);
      if (begin >= end) throw Error("Year outside supported range");
      if (chargeYear) chargeYear(list.length);
      const days = new Map();
      function add(day, name) {
        if (day >= begin && day < end) {
          days.set(day, days.has(day) ? days.get(day) + " · " + name : name);
        }
      }
      // Include spillovers such as Saturday January 1 observed on Friday December 31.
      for (let year = base - 1; year <= base + 1; year++) {
        for (const rule of list) {
          if (year !== base && !rule.observe) continue;
          let rd;
          if (rule.type === "once") {
            if (year !== base) continue;
            rd = rule.rd;
          } else {
            const date = recurringDate(rule, year);
            if (date === null) continue;
            rd = date + shift;
          }
          add(rd, rule.name);
          if (rule.observe && weekday(rd) >= 6) {
            add(rd + (weekday(rd) === 6 ? -1 : 1), rule.name + " (observed)");
          }
        }
      }
      if (cache.size >= 128) cache.delete(cache.keys().next().value);
      cache.set(y, days);
    }
    return cache.get(y);
  }
  function isBusinessDay(rd) {
    requireDay(rd);
    return weekday(rd) <= 5 && (!list.length || !holidays(fromRD("gregorian", rd)[0]).has(rd));
  }
  function networkdays(start, end) {
    requireDay(start);
    requireDay(end);
    if (end < start) return -networkdays(end, start) || 0;
    const length = end - start + 1;
    let count = Math.floor(length / 7) * 5;
    for (let i = 0; i < length % 7; i++) if (weekday(start + i) <= 5) count++;
    if (list.length) {
      const a = fromRD("gregorian", start)[0], b = fromRD("gregorian", end)[0];
      if (b - a > 100) throw Error("Holiday schedules span at most 100 years");
      for (let y = a; y <= b; y++) {
        for (const day of holidays(y).keys()) {
          if (day >= start && day <= end && weekday(day) <= 5) count--;
        }
      }
    }
    return count;
  }
  function addBusinessDays(start, n) {
    requireDay(start);
    if (!Number.isInteger(n) || Math.abs(n) > 20000) throw Error("Expected −20000 to 20000 business days");
    if (n === 0) return start;
    const direction = Math.sign(n);
    let remaining = Math.abs(n), cursor = start;
    // Skip complete weeks without skipping over a possible final working day.
    while (remaining > 5) {
      const next = cursor + direction * 7 * Math.floor((remaining - 1) / 5);
      remaining -= direction > 0 ? networkdays(cursor + 1, next) : networkdays(next, cursor - 1);
      cursor = next;
    }
    while (remaining) {
      cursor += direction;
      if (isBusinessDay(cursor)) remaining--;
    }
    return cursor;
  }
  return {holidays: y => new Map(holidays(y)), isBusinessDay, networkdays, addBusinessDays};
}

export function addBusinessDays(date, n, rules = []) {
  return businessCalendar(rules).addBusinessDays(date, n);
}
export function networkdays(start, end, rules = []) {
  return businessCalendar(rules).networkdays(start, end);
}
