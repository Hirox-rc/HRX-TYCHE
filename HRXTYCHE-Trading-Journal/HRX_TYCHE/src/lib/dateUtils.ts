import { startOfWeek, endOfWeek, addWeeks, format, isWithinInterval, parseISO } from 'date-fns';

/** Monday-start calendar week, matching the monthly "Weekly" sheets' convention. */
export function weekBounds(date: Date) {
  return {
    start: startOfWeek(date, { weekStartsOn: 1 }),
    end: endOfWeek(date, { weekStartsOn: 1 }),
  };
}

export function weeksInYear(year: number) {
  const weeks: Array<{ start: Date; end: Date }> = [];
  let cursor = startOfWeek(new Date(year, 0, 1), { weekStartsOn: 1 });
  const yearEnd = new Date(year, 11, 31);
  let i = 0;
  while (cursor <= yearEnd && i < 53) {
    weeks.push({ start: cursor, end: endOfWeek(cursor, { weekStartsOn: 1 }) });
    cursor = addWeeks(cursor, 1);
    i += 1;
  }
  return weeks;
}

export function isDateInWeek(isoDate: string, start: Date, end: Date) {
  return isWithinInterval(parseISO(isoDate), { start, end });
}

export function fmtISO(d: Date) {
  return format(d, 'yyyy-MM-dd');
}

export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
