export type ReminderTiming = 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | 'COMPLETED';

export function getReminderTiming(status: string, dueDateValue: string, now: Date): ReminderTiming {
  if (status === 'COMPLETED') {
    return 'COMPLETED';
  }

  const dueDate = new Date(dueDateValue);

  if (Number.isNaN(dueDate.getTime())) {
    return 'UPCOMING';
  }

  if (dueDate < now) {
    return 'OVERDUE';
  }

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  return dueDate < startOfTomorrow ? 'DUE_TODAY' : 'UPCOMING';
}
