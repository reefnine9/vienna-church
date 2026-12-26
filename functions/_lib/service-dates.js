// In addition to regular Sundays, these two 2026 services have independent
// bulletin and annual-schedule records. Do not treat other weekdays as Sundays.
export const SPECIAL_SERVICES = Object.freeze({
  '2026-12-25': '성탄절 예배',
  '2026-12-31': '송구영신예배',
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

export function adjacentServiceDate(date, direction) {
  const year=Number(String(date).slice(0,4));
  if(!Number.isInteger(year)||year<2020||year>2100) return date;
  const dates=[...yearServiceDates(year-1),...yearServiceDates(year),...yearServiceDates(year+1)];
  const index=dates.indexOf(date);
  if(index<0)return date;
  return dates[Math.max(0,Math.min(dates.length-1,index+(direction<0?-1:1)))];
}

/** Choose the appropriate Christmas-week bulletin in Vienna local time.
 * An explicit date selected by the visitor always takes precedence.
 */
export function featuredBulletinDate(now = new Date()) {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone:'Europe/Vienna', year:'numeric', month:'2-digit', day:'2-digit',
  }).formatToParts(now);
  const fields = Object.fromEntries(local.map(part => [part.type,part.value]));
  const day = fields.year + '-' + fields.month + '-' + fields.day;
  if (day === '2026-12-24' || day === '2026-12-25') return '2026-12-25';
  if (day >= '2026-12-27' && day <= '2026-12-30') return '2026-12-27';
  if (day === '2026-12-31') return '2026-12-31';
  return null;
}
