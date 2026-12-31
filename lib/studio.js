import {parseDate, formatDate, fromRD, hebrewMonthName, toJDN, weekday, easter} from "./calendars.js";
import {businessCalendar, dayCount, conventions} from "./business.js";
import {heatmap, weekdays} from "./heatmap.js";
import {arity, report, row, table} from "./preview.js";

function integer(value) {
  if (!/^[+-]?\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw Error("Expected an integer");
  return Number(value);
}

function holiday(words) {
  const type = words.shift();
  const rule = {type};
  if (type === "fixed") {
    const md = /^(\d\d)-(\d\d)$/.exec(words.shift());
    if (!md) throw Error("Expected MM-DD");
    rule.month = Number(md[1]);
    rule.day = Number(md[2]);
  } else if (type === "nth") {
    rule.month = integer(words.shift());
    const weekdayName = words.shift();
    rule.weekDay = weekdays.indexOf(weekdayName) + 1;
    const nth = words.shift();
    rule.nth = nth === "last" ? -1 : integer(nth);
  } else if (type === "once") rule.rd = parseDate(words.shift());
  else throw Error("Expected fixed, nth or once");
  if (words[0] === "observe") {
    words.shift();
    rule.observe = true;
  }
  rule.name = words.join(" ");
  return rule;
}

const systems = [
  ["Gregorian", "gregorian"], ["Julian", "julian"], ["ISO week", "iso"], ["Ordinal", "ordinal"],
  ["Hebrew · Nisan first", "hebrew"], ["Hebrew · civil", "hebrew-civil"], ["Hijri · civil", "hijri"],
  ["Jalali · 33 years", "jalali"], ["Birashk · 2820", "birashk"], ["Solar · break table", "solar"]
];
function comparison(rd) {
  const [year, month] = fromRD("hebrew", rd);
  const rows = systems.map(([label, name]) => {
    let date;
    try { date = formatDate(rd, name); }
    catch (error) {
      if (name === "solar") return [label, "Outside table"];
      throw error;
    }
    if (name.startsWith("hebrew")) date += " · " + hebrewMonthName(year, month);
    return [label, date];
  });
  return table(weekdays[weekday(rd) - 1] + "   /   RD " + rd + "   /   JDN " + toJDN(rd),
    ["Calendar", "Date"], rows);
}

export function renderCalendar(source, budget = {charts: 4, lines: 96}) {
  const rules = [], marks = new Map();
  // Bound uncached work for long disjoint schedules in an editor turn.
  function chargeYear(ruleCount) {
    budget.holidays = (budget.holidays ?? 4096) - ruleCount;
    if (budget.holidays < 0) throw Error("Reduce the number of holiday rules or years in this note");
  }
  let schedule = businessCalendar();
  return report(source, "Calendar & Chronology", "Civil days", "date 2026-01-01", (cmd, args) => {
    if (--budget.lines < 0) throw Error("Limit of 96 report lines per note");
    if (cmd === "date" || cmd === "convert") {
      arity(args, 1, 2);
      return comparison(parseDate(args[args.length - 1], args.length === 2 ? args[0].toLowerCase() : "gregorian"));
    }
    if (cmd === "easter") {
      arity(args, 1);
      const y = integer(args[0]);
      const orth = easter(y, true);
      return row("Easter · " + y, formatDate(easter(y)) + " Western") +
        row("Orthodox", formatDate(orth) + " · Julian " + formatDate(orth, "julian"));
    }
    if (cmd === "holiday") {
      const rule = holiday(args);
      schedule = businessCalendar([...rules, rule], chargeYear);
      rules.push(rule);
      return row("Holiday", rule.name + (rule.observe ? " · Fri/Mon observance" : ""));
    }
    if (cmd === "mark") {
      arity(args, 2);
      const count = integer(args[1]);
      if (count < 1 || count > 999999) throw Error("Events must be 1–999999");
      const rd = parseDate(args[0]);
      marks.set(rd, count);
      return row(args[0], count + (count === 1 ? " event" : " events"));
    }
    if (cmd === "heatmap" || cmd === "holidays") {
      arity(args, 1);
      const year = integer(args[0]);
      if (cmd === "holidays") {
        const days = Array.from(schedule.holidays(year)).sort((a, b) => a[0] - b[0]);
        return days.length ? table("Holidays · " + year, ["Date", "Name"], days.map(([rd, name]) =>
          [formatDate(rd) + " · " + weekdays[weekday(rd) - 1], name])) : row(year, "No holidays defined");
      }
      if (--budget.charts < 0) throw Error("Limit of four charts per note");
      return heatmap(year, schedule, marks);
    }
    if (cmd === "add" || cmd === "networkdays") {
      arity(args, 2);
      const start = parseDate(args[0]);
      if (cmd === "add") {
        const date = schedule.addBusinessDays(start, integer(args[1]));
        return row(args[1] + " workdays", args[0] + " → " + formatDate(date) + " · " + weekdays[weekday(date) - 1]);
      }
      return row("Workdays", args.join(" → ") + " · " + schedule.networkdays(start, parseDate(args[1])) + " inclusive");
    }
    if (cmd === "daycount") {
      arity(args, 2, 4);
      const start = parseDate(args[0]), end = parseDate(args[1]);
      const bases = args.length === 2 ? conventions : [args.slice(2).join(" ")];
      return table(args[0] + " → " + args[1], ["Basis", "Fraction", "Years"], bases.map(basis => {
        const f = dayCount(start, end, basis);
        return [basis, f.numerator + "/" + f.denominator, f.value.toFixed(9)];
      }));
    }
    throw Error("Use date, easter, holiday, holidays, add, networkdays, daycount, mark or heatmap");
  });
}
