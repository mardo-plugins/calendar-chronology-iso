import {toRD, weekday, gregorianLeap, formatDate, mod} from "./calendars.js";
import {businessCalendar} from "./business.js";
import {escapeText} from "./preview.js";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const weekdays = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
const palette = ["#dfebe5", "#8fcfb7", "#43aa91", "#167770", "#114d51"];
const holiday = "#e56542", weekend = "#e6e2d9", ink = "#173e41";
function label(x, y, value, size = 13, color = ink, weight = 500) {
  return `<text x="${x}" y="${y}" font-weight="${weight}" font-size="${size}" fill="${color}">${escapeText(value)}</text>`;
}

export function heatmap(year, schedule = businessCalendar(), marks = new Map()) {
  const first = toRD("gregorian", year, 1, 1);
  const length = gregorianLeap(year) ? 366 : 365;
  const holidays = schedule.holidays(year);
  const working = schedule.networkdays(first, first + length - 1);
  // A leap year starting Sunday would spill into column 54 on a Monday grid.
  const origin = length === 366 && weekday(first) === 7 ? 7 : 1;
  const pad = mod(weekday(first) - origin, 7);
  const column = i => 64 + 16 * Math.floor((pad + i) / 7);
  const line = i => 106 + mod(pad + i, 7) * 16;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="944" height="284" viewBox="0 0 944 284" font-family="Helvetica Neue,Arial,sans-serif"><title>${year} annual calendar</title><desc>53 weeks with labelled holidays and event intensity, starting on ${weekdays[origin - 1]}.</desc><rect width="944" height="284" rx="16" fill="#faf8f1"/>`;
  svg += label(24, 49, year, 36, ink, 700) + label(200, 30, "WORKING DAYS", 11) +
    label(200, 54, working, 22, ink, 700) + label(372, 30, "HOLIDAY DATES", 11) +
    label(372, 54, holidays.size, 22, ink, 700) + label(664, 47, "GREGORIAN  /  53 WEEKS", 17, "#29685e", 600);
  svg += '<path d="M24 68H920 M24 232H920" stroke="#c8d5cf"/>';
  for (let m = 1; m <= 12; m++) {
    const day = toRD("gregorian", year, m, 1) - first;
    svg += label(column(day), 94, months[m - 1], 14, ink, 600);
  }
  for (let r = 0; r < 7; r++) svg += label(23, 117 + r * 16, weekdays[mod(origin - 1 + r, 7)], 12);
  for (let i = 0; i < length; i++) {
    const rd = first + i, x = column(i), y = line(i);
    const name = holidays.get(rd);
    const v = marks.get(rd) || 0;
    const tone = v >= 10 ? 4 : v >= 5 ? 3 : v >= 2 ? 2 : v > 0 ? 1 : 0;
    const fill = name ? holiday : v || weekday(rd) < 6 ? palette[tone] : weekend;
    const tip = formatDate(rd) + (name ? " · " + name : "") +
      (v ? " · " + v + (v === 1 ? " event" : " events") : "");
    svg += `<rect x="${x}" y="${y}" width="13" height="13" rx="3" fill="${fill}"><title>${escapeText(tip)}</title></rect>`;
    if (name && v) svg += `<circle cx="${x + 6.5}" cy="${y + 6.5}" r="3" fill="${palette[tone]}"/>`;
  }
  const keys = [["Weekday", palette[0]], ["Weekend", weekend], ["Holiday", holiday],
    ["1", palette[1]], ["2–4", palette[2]], ["5–9", palette[3]], ["10+", palette[4]]];
  keys.forEach(([name, color], i) => {
    const x = i < 3 ? 26 + i * 120 : 624 + (i - 3) * 76;
    svg += `<rect x="${x}" y="250" width="13" height="13" rx="3" fill="${color}"/>` + label(x + 20, 262, name);
  });
  return svg + label(550, 262, "EVENTS", 11) + "</svg>";
}
