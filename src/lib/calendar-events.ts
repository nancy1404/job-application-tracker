export type CalendarEventKind = 'DEADLINE' | 'EXPECTED_START' | 'REMINDER' | 'APPLIED' | 'OUTCOME';

export type CalendarApplicationSource = {
  id: string;
  title: string;
  company?: { name: string } | null;
  applicationDeadline?: string | null;
  expectedStartDate?: string | null;
  appliedDate?: string | null;
  outcomeDate?: string | null;
};

export type CalendarReminderSource = {
  id: string;
  title: string;
  dueDate: string;
  status: string;
  application?: {
    id: string;
    title: string;
    company?: { name: string } | null;
  } | null;
};

export type CalendarEvent = {
  id: string;
  source: 'application' | 'reminder';
  sourceId: string;
  kind: CalendarEventKind;
  date: string;
  dateKey: string;
  allDay: boolean;
  title: string;
  subtitle: string;
  destinationUrl: '/applications' | '/reminders';
};

export type CalendarEventOptions = {
  includeAppliedDates?: boolean;
  includeOutcomeDates?: boolean;
};

const applicationDateKinds = [
  { field: 'applicationDeadline', kind: 'DEADLINE', label: 'Application deadline' },
  { field: 'expectedStartDate', kind: 'EXPECTED_START', label: 'Expected start' },
] as const;

function isValidDate(value: Date) {
  return !Number.isNaN(value.getTime());
}

function localDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateOnlyKey(value: string) {
  const key = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : null;
}

function addDateOnlyEvent(
  events: CalendarEvent[],
  application: CalendarApplicationSource,
  date: string | null | undefined,
  kind: 'DEADLINE' | 'EXPECTED_START',
  label: string
) {
  if (!date) {
    return;
  }

  const dateKey = dateOnlyKey(date);
  if (!dateKey) {
    return;
  }

  const companyName = application.company?.name;
  events.push({
    id: `application:${application.id}:${kind}`,
    source: 'application',
    sourceId: application.id,
    kind,
    date: dateKey,
    dateKey,
    allDay: true,
    title: application.title,
    subtitle: [companyName, label].filter(Boolean).join(' · '),
    destinationUrl: '/applications',
  });
}

function addTimestampEvent(
  events: CalendarEvent[],
  application: CalendarApplicationSource,
  date: string | null | undefined,
  kind: 'APPLIED' | 'OUTCOME',
  label: string
) {
  if (!date) {
    return;
  }

  const parsedDate = new Date(date);
  if (!isValidDate(parsedDate)) {
    return;
  }

  const companyName = application.company?.name;
  events.push({
    id: `application:${application.id}:${kind}`,
    source: 'application',
    sourceId: application.id,
    kind,
    date,
    dateKey: localDateKey(parsedDate),
    allDay: false,
    title: application.title,
    subtitle: [companyName, label].filter(Boolean).join(' · '),
    destinationUrl: '/applications',
  });
}

export function buildCalendarEvents(
  applications: CalendarApplicationSource[],
  reminders: CalendarReminderSource[],
  options: CalendarEventOptions = {}
) {
  const events: CalendarEvent[] = [];

  for (const application of applications) {
    for (const dateKind of applicationDateKinds) {
      addDateOnlyEvent(
        events,
        application,
        application[dateKind.field],
        dateKind.kind,
        dateKind.label
      );
    }

    if (options.includeAppliedDates) {
      addTimestampEvent(events, application, application.appliedDate, 'APPLIED', 'Applied');
    }

    if (options.includeOutcomeDates) {
      addTimestampEvent(events, application, application.outcomeDate, 'OUTCOME', 'Outcome');
    }
  }

  for (const reminder of reminders) {
    if (reminder.status !== 'PENDING') {
      continue;
    }

    const parsedDate = new Date(reminder.dueDate);
    if (!isValidDate(parsedDate)) {
      continue;
    }

    const applicationName = reminder.application?.title;
    const companyName = reminder.application?.company?.name;
    events.push({
      id: `reminder:${reminder.id}:REMINDER`,
      source: 'reminder',
      sourceId: reminder.id,
      kind: 'REMINDER',
      date: reminder.dueDate,
      dateKey: localDateKey(parsedDate),
      allDay: false,
      title: reminder.title,
      subtitle: [applicationName, companyName].filter(Boolean).join(' · '),
      destinationUrl: '/reminders',
    });
  }

  return events.sort((left, right) => {
    const dateOrder = left.dateKey.localeCompare(right.dateKey);
    if (dateOrder !== 0) {
      return dateOrder;
    }

    const leftTime = left.allDay ? 0 : new Date(left.date).getTime();
    const rightTime = right.allDay ? 0 : new Date(right.date).getTime();
    return leftTime - rightTime || left.id.localeCompare(right.id);
  });
}

export function getLocalDateKey(value: Date) {
  return localDateKey(value);
}

export function createLocalDateFromKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function formatCalendarEventDate(event: CalendarEvent, locale = 'en-US') {
  const date = event.allDay ? createLocalDateFromKey(event.dateKey) : new Date(event.date);

  if (!isValidDate(date)) {
    return 'Invalid date';
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(event.allDay ? {} : { timeStyle: 'short' as const }),
  }).format(date);
}

export function isCalendarEventUpcoming(event: CalendarEvent, now = new Date()) {
  const todayKey = localDateKey(now);
  if (event.dateKey > todayKey) {
    return true;
  }

  if (event.dateKey < todayKey) {
    return false;
  }

  return event.allDay || new Date(event.date).getTime() >= now.getTime();
}
