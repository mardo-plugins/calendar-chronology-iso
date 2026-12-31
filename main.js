import {preview} from "./lib/preview.js";
import {renderCalendar} from "./lib/studio.js";

export function onLoad(context) {
  return preview(context, ["calendar", "chronology", "daycount"], "toggleChronology", renderCalendar);
}
