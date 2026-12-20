// In addition to regular Sundays, these two 2026 services have independent
// bulletin and annual-schedule records. Do not treat other weekdays as Sundays.
export const SPECIAL_SERVICES = Object.freeze({
  '2026-12-25': '성탄절 예배',
  '2026-12-31': '송년예배',
});

export function isValidCalendarDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && !Number.isNaN(Date.parse(date + 'T12:00:00Z'))
    && new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) === date;
}

export function isServiceDate(date) {
  return isValidCalendarDate(date)
    && (new Date(date + 'T12:00:00Z').getUTCDay() === 0
      || Object.hasOwn(SPECIAL_SERVICES, date));
}

export function yearServiceDates(year) {
  const d = new Date(Date.UTC(year, 0, 1));
  while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1);
  const dates = [];
  while (d.getUTCFullYear() === year) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return dates.concat(Object.keys(SPECIAL_SERVICES).filter(date => date.startsWith(year + '-'))).sort();
}
