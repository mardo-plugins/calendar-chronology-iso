// Integer civil days. RD 1 is Monday, Gregorian 0001-01-01.
// Years use astronomical numbering, including zero. No host clock or time zone.
const floor = Math.floor;
export const mod = (a, n) => a - floor(a / n) * n;
export const weekday = rd => mod(rd - 1, 7) + 1;
export const JDN_OFFSET = 1721425;
export const DAY_LIMIT = 36600000;

export function requireDay(rd) {
  if (!Number.isSafeInteger(rd) || Math.abs(rd) > DAY_LIMIT) throw Error("RD outside ±36,600,000");
  return rd;
}

function requireYear(year) {
  if (!Number.isSafeInteger(year) || Math.abs(year) > 110000) throw Error("Invalid year");
}

export const gregorianLeap = y => mod(y, 4) === 0 && (mod(y, 100) !== 0 || mod(y, 400) === 0);
export const hebrewLeap = y => mod(7 * y + 1, 19) < 7;
export const hijriLeap = y => mod(11 * y + 14, 30) < 11;
const gregorianStart = y => {
  const n = y - 1;
  return 1 + 365 * n + floor(n / 4) - floor(n / 100) + floor(n / 400);
};
const julianStart = y => -1 + 365 * (y - 1) + floor((y - 1) / 4);
const hijriStart = y => 227015 + 354 * (y - 1) + floor((3 + 11 * y) / 30);

function hebrewStart(y) {
  // Molad of Tishri in parts since the beginning of the Jewish day (18:00).
  const months = floor((235 * y - 234) / 19);
  const parts = 5604 + 13753 * months;
  let day = 1 + 29 * months + floor(parts / 25920);
  const p = mod(parts, 25920);
  const w = mod(day, 7);
  // Molad zaken, GaTRaD, BeTuTaKPaT, then Lo ADU Rosh.
  if (p >= 19440 || (w === 2 && p >= 9924 && !hebrewLeap(y)) ||
      (w === 1 && p >= 16789 && hebrewLeap(y - 1))) day++;
  if ([0, 3, 5].includes(mod(day, 7))) day++;
  return day - 1373428;
}

const leap33 = [1, 5, 9, 13, 17, 22, 26, 30];
function jalaliStart(y) {
  // Anchor the repeating cycle to 1 Farvardin 1403 = 20 March 2024.
  const n = mod(y, 33);
  let leaps = floor(y / 33) * 8;
  for (const r of leap33) if (r < n) leaps++;
  return gregorianStart(2024) + 79 + 365 * (y - 1403) + leaps - 340;
}

function birashkStart(y) {
  const ep = 474 + mod(y - 474, 2820);
  return 226896 + 1029983 * floor((y - 474) / 2820) +
    365 * (ep - 1) + floor((682 * ep - 110) / 2816);
}

// Borkowski's break-year table for Persian New Year. This is a tabulation,
// not an ephemeris. The final boundary is used only to close year 3177.
const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
function solarStart(y) {
  if (y < -61 || y > 3178) throw Error("Solar table covers −61 through 3177");
  const gy = y + 621;
  let leaps = -14, start = breaks[0], span;
  for (let i = 1; i < breaks.length; i++) {
    span = breaks[i] - start;
    if (y < breaks[i]) break;
    leaps += floor(span / 33) * 8 + floor(mod(span, 33) / 4);
    start = breaks[i];
  }
  const n = y - start;
  leaps += floor(n / 33) * 8 + floor((mod(n, 33) + 3) / 4);
  if (mod(span, 33) === 4 && span - n === 4) leaps++;
  const western = floor(gy / 4) - floor((floor(gy / 100) + 1) * 3 / 4) - 150;
  return gregorianStart(gy) + (gregorianLeap(gy) ? 60 : 59) + 19 + leaps - western;
}

const starts = { gregorian: gregorianStart, julian: julianStart, hijri: hijriStart,
  hebrew: hebrewStart, "hebrew-civil": hebrewStart, jalali: jalaliStart,
  birashk: birashkStart, solar: solarStart };
const cycles = { julian: [1461, 4], hijri: [10631, 30], hebrew: [6939, 19],
  "hebrew-civil": [6939, 19], jalali: [12053, 33], birashk: [1029983, 2820] };

export const calendars = ["gregorian", "julian", "iso", "ordinal", "hebrew",
  "hebrew-civil", "hijri", "jalali", "birashk", "solar"];
export const hebrewMonths = ["", "Nisan", "Iyar", "Sivan", "Tammuz", "Av", "Elul",
  "Tishri", "Heshvan", "Kislev", "Tevet", "Shevat", "Adar", "Adar II"];
export function hebrewMonthName(y, m) {
  requireYear(y);
  if (!Number.isInteger(m) || m < 1 || m > monthCount("hebrew", y)) throw Error("Invalid Hebrew month");
  return m === 12 && hebrewLeap(y) ? "Adar I" : hebrewMonths[m];
}

function checkCalendar(name) {
  if (!calendars.includes(name)) throw Error("Unknown calendar");
}
function hebrew(name) {
  return name === "hebrew" || name === "hebrew-civil";
}
function monthCount(name, y) {
  return hebrew(name) && hebrewLeap(y) ? 13 : 12;
}

// Internal month order always starts with the first day of the year.
function monthSize(name, y, civil, length) {
  if (hebrew(name)) {
    if (civil === 2) return mod(length, 10) === 5 ? 30 : 29;
    if (civil === 3) return mod(length, 10) === 3 ? 29 : 30;
    const m = mod(civil + 5, monthCount(name, y)) + 1;
    return [2, 4, 6, 10, 13].includes(m) || (m === 12 && !hebrewLeap(y)) ? 29 : 30;
  }
  if (name === "hijri") return civil === 12 ? length - 325 : 29 + civil % 2;
  if (["jalali", "birashk", "solar"].includes(name)) {
    return civil <= 6 ? 31 : civil < 12 ? 30 : length - 336;
  }
  return civil === 2 ? length - 337 : [4, 6, 9, 11].includes(civil) ? 30 : 31;
}

function isoStart(y) {
  const jan4 = gregorianStart(y) + 3;
  return jan4 - weekday(jan4) + 1;
}
export function isoWeeks(y) {
  requireYear(y);
  return (isoStart(y + 1) - isoStart(y)) / 7;
}

export function toRD(name, y, m, d) {
  checkCalendar(name);
  requireYear(y);
  if (name === "solar" && y === 3178) throw Error("Solar table ends in 3177");
  if (!Number.isInteger(m) || m < 1) throw Error("Invalid month, week or ordinal");
  if (name === "ordinal") {
    if (d !== undefined || m > (gregorianLeap(y) ? 366 : 365)) throw Error("Invalid ordinal");
    return requireDay(gregorianStart(y) + m - 1);
  }
  if (!Number.isInteger(d) || d < 1) throw Error("Invalid day");
  if (name === "iso") {
    if (m > isoWeeks(y) || d > 7) throw Error("Invalid ISO week date");
    return requireDay(isoStart(y) + (m - 1) * 7 + d - 1);
  }
  const count = monthCount(name, y);
  if (m > count) throw Error("Invalid month");
  const civil = name === "hebrew" ? mod(m - 7, count) + 1 : m;
  const start = starts[name](y);
  const length = starts[name](y + 1) - start;
  if (d > monthSize(name, y, civil, length)) throw Error("Day outside month");
  let rd = start + d - 1;
  for (let i = 1; i < civil; i++) rd += monthSize(name, y, i, length);
  return requireDay(rd);
}

function yearOf(name, rd) {
  const first = starts[name];
  const [days, years] = cycles[name] || [146097, 400];
  let y = 1 + floor((rd - first(1)) * years / days);
  if (name === "solar") {
    if (rd < first(-61) || rd >= first(3178)) throw Error("Outside the solar table");
    y = Math.max(-61, Math.min(3177, y));
  }
  // The estimate never decides a boundary. Compare exact integers.
  while (rd < first(y)) y--;
  while (rd >= first(y + 1)) y++;
  return y;
}

export function fromRD(name, rd) {
  checkCalendar(name);
  requireDay(rd);
  if (name === "iso") {
    const w = weekday(rd);
    const y = yearOf("gregorian", rd + 4 - w);
    return [y, 1 + floor((rd - isoStart(y)) / 7), w];
  }
  if (name === "ordinal") {
    const y = yearOf("gregorian", rd);
    return [y, 1 + rd - gregorianStart(y)];
  }
  const y = yearOf(name, rd);
  const start = starts[name](y);
  const length = starts[name](y + 1) - start;
  let remaining = rd - start;
  for (let i = 1; i <= monthCount(name, y); i++) {
    const size = monthSize(name, y, i, length);
    if (remaining < size) {
      const m = name === "hebrew" ? mod(i + 5, monthCount(name, y)) + 1 : i;
      return [y, m, remaining + 1];
    }
    remaining -= size;
  }
  throw Error("Calendar year length mismatch");
}

export function toJDN(rd) { return requireDay(rd) + JDN_OFFSET; }
export function fromJDN(jdn) {
  if (!Number.isSafeInteger(jdn)) throw Error("Invalid JDN");
  return requireDay(jdn - JDN_OFFSET);
}
export function parseDate(value, name = "gregorian") {
  if (name === "rd" || name === "jdn") {
    if (!/^-?[0-9]+$/.test(value)) throw Error("Expected a signed integer");
    return name === "rd" ? requireDay(Number(value)) : fromJDN(Number(value));
  }
  const re = name === "iso" ? /^(-?\d{4,6})-W(\d\d)-([1-7])$/ :
    name === "ordinal" ? /^(-?\d{4,6})-(\d{3})$/ : /^(-?\d{4,6})-(\d\d)-(\d\d)$/;
  const parts = re.exec(value);
  if (!parts) throw Error("Invalid " + name + " date");
  return toRD(name, ...parts.slice(1).map(Number));
}
const padded = (value, n = 2) => String(value).padStart(n, "0");
export function formatDate(rd, name = "gregorian") {
  const [y, m, d] = fromRD(name, rd);
  const year = (y < 0 ? "-" : "") + padded(Math.abs(y), 4);
  if (name === "iso") return year + "-W" + padded(m) + "-" + d;
  if (name === "ordinal") return year + "-" + padded(m, 3);
  return year + "-" + padded(m) + "-" + padded(d);
}

export function easter(y, orthodox = false) {
  requireYear(y);
  if (y < 1) throw Error("Computus requires a positive year");
  let offset;
  if (orthodox) {
    const d = mod(19 * mod(y, 19) + 15, 30);
    const e = mod(2 * mod(y, 4) + 4 * mod(y, 7) - d + 34, 7);
    offset = d + e + 114;
  } else {
    // Anonymous Gregorian (Meeus, Jones and Butcher).
    const a = mod(y, 19), b = floor(y / 100), c = mod(y, 100);
    const g = floor((b - floor((b + 8) / 25) + 1) / 3);
    const h = mod(19 * a + b - floor(b / 4) - g + 15, 30);
    const l = mod(32 + 2 * mod(b, 4) + 2 * floor(c / 4) - h - mod(c, 4), 7);
    const m = floor((a + 11 * h + 22 * l) / 451);
    offset = h + l - 7 * m + 114;
  }
  return toRD(orthodox ? "julian" : "gregorian", y, floor(offset / 31), offset % 31 + 1);
}
