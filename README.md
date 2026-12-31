# Calendar & Chronology

Compare civil dates across calendars, count working days and inspect exact year fractions in Markdown. Mardo 1.2.8+ · API v1 · MIT · offline · no permissions or default shortcuts.

```sh
mardo plugin install mardo.calendar-chronology-iso
# From the local source checkout
mardo plugin install ./calendar-chronology-iso
```

Use a `calendar`, `chronology` or `daycount` fence. Reports refresh after you pause. Switch to Source Code or run **Calendar & Chronology — Toggle inline reports** in the Command Palette to edit the source.

```chronology
date julian 1582-10-04
date gregorian -0043-03-15
date iso 2020-W53-5
date hebrew 5784-13-01
date jdn 2451545
easter 2026
```

`date` shows all supported representations of one day. Julian 1582-10-04 corresponds to Gregorian 1582-10-14. The next day is Gregorian 1582-10-15. Both calendars remain proleptic, so you can compare any regional cutover explicitly.

| Input after `date` | Convention |
| --- | --- |
| `2026-01-01` or `gregorian 2026-01-01` | Gregorian default with astronomical years. Year 0000 is 1 BCE. |
| `julian 1900-02-29` | Julian four-year leap cycle |
| `iso 2026-W53-4` or `ordinal 2024-060` | Monday is weekday 1. Ordinals start at 001. |
| `rd 1` or `jdn 1721426` | Rata Die 1 is Gregorian 0001-01-01. Integer JDN refers to noon on that day. |
| `hebrew 5784-07-01` | Nisan is month 1, Tishri is 7, and Adar I/II are 12/13 in leap years. The year changes at Tishri. |
| `hebrew-civil 5784-01-01` | Tishri is 1. Both Hebrew forms apply the Metonic cycle and four postponement rules. |
| `hijri 1445-09-01` | Tabular Islamic civil calendar with a Friday epoch and 11 leap years per 30 years |
| `jalali 1403-01-01` | Repeating 33-year Solar Hijri cycle anchored to 20 March 2024 |
| `birashk 1403-01-01` | Arithmetic Persian 2,820-year cycle |
| `solar 1403-01-01` | Borkowski break-year table for Persian years −61 through 3177 |

Dates use integer day arithmetic in the style of *Calendrical Calculations* by Dershowitz and Reingold. The supported RD range is ±36,600,000. The converter uses civil day labels with no time zone, sunset or observational adjustment. Persian models can disagree. For example, `solar` starts 1404 on March 21, 2025 and `birashk` starts it on March 20. `easter YEAR` gives the Gregorian computus and Orthodox Julian computus, with both results shown in Gregorian dates.

## Business days and heatmap

```calendar
holiday fixed 01-01 observe New Year
holiday nth 5 Mon last Memorial Day
holiday nth 11 Thu 4 Thanksgiving
holiday once 2026-12-24 Office closure
holidays 2026
add 2026-05-22 1
networkdays 2026-05-22 2026-05-26
mark 2026-05-25 4
mark 2026-10-15 12
heatmap 2026
```

![The 2026 heatmap with four holidays and two event counts](media/year.png)

Rules affect subsequent lines in the same block. Start with a Monday–Friday week and no holidays. Use `Mon` through `Sun` and `1` through `5` or `last` for nth weekdays. Optional `observe` adds a Friday closure for a Saturday holiday and a Monday closure for a Sunday holiday, even across years. The calendar shows both dates. When closures coincide, it lists every name and counts the day once.

- `add DATE N` skips the starting day. Negative N moves backward. Zero returns the input. In the example, adding one working day to May 22 yields May 26.
- `networkdays START END` counts both endpoints and reverses sign when the dates are reversed.
- `mark DATE COUNT` sets an event count. The 53-column SVG 1.1 heatmap colors holidays and shows their names in cell titles. Weeks start on Monday, except for leap years starting Sunday when a Sunday grid keeps December 31 visible.

## Day counts

```daycount
daycount 2023-07-01 2024-07-01
daycount 2024-02-29 2024-03-31 30/360 US
```

Omit the basis to compare `ACT/360`, `ACT/365 Fixed`, `ACT/ACT ISDA`, `30/360 US` and `30E/360 Euro`. Output includes reduced fractions and decimal years. Actual days use [start, end). ISDA splits at January 1. US endpoint adjustments can break additivity at month ends. Euro caps both month days at 30. Reverse intervals negate the forward result.

## Limits and verification

Use up to eight matching fences, 96 instructions and four charts per note. Each block allows 4,096 UTF-16 units, 48 lines, 480 characters per line and 32 holiday rules. Whole-line comments start with `//`. Business offsets are bounded at ±20,000. Holiday schedules cover up to 100 years, with up to 4,096 rule applications to uncached calendar years per note.

From this folder, `npm test` runs all three Node suites without installing packages. Each suite also runs directly in Apple JSC. In the source checkout, `bash test/verify.sh` verifies packaging, Swift ESM rewriting, byte-identical transcripts in both working directories and each SVG via `xmllint --noout --nonet`. It benchmarks 10,000 multi-calendar dates, 2,000 business schedules and 50 heatmaps per engine. Seeded tests cover every year from 500–2500 and 700 earlier dates. Two computus methods cross-check Easter dates from 1900–2199.
