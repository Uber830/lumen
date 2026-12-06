/** Tomorrow, as the first day an evaluation can be due. */
export function tomorrowISO(): string {
  const day = new Date();
  day.setDate(day.getDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** The date of today, at the first minute. */
export function todayStart(): Date {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  return day;
}
