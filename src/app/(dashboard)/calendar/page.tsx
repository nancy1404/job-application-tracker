'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { FeedbackMessage } from '@/components/ui/feedback-message';
import {
  buildCalendarEvents,
  createLocalDateFromKey,
  formatCalendarEventDate,
  getLocalDateKey,
  type CalendarApplicationSource,
  type CalendarEvent,
  type CalendarEventKind,
  type CalendarReminderSource,
} from '@/lib/calendar-events';

type CalendarData = {
  applications: CalendarApplicationSource[];
  reminders: CalendarReminderSource[];
};

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const kindLabels: Record<CalendarEventKind, string> = {
  DEADLINE: 'Deadline',
  EXPECTED_START: 'Expected start',
  REMINDER: 'Reminder',
  APPLIED: 'Applied',
  OUTCOME: 'Outcome',
};
const kindStyles: Record<CalendarEventKind, { marker: string; chip: string; agenda: string }> = {
  DEADLINE: {
    marker: 'bg-rose-500',
    chip: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200',
    agenda: 'border-l-rose-500',
  },
  EXPECTED_START: {
    marker: 'bg-emerald-500',
    chip: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200',
    agenda: 'border-l-emerald-500',
  },
  REMINDER: {
    marker: 'bg-sky-500',
    chip: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/70 dark:bg-sky-950/50 dark:text-sky-200',
    agenda: 'border-l-sky-500',
  },
  APPLIED: {
    marker: 'bg-blue-500',
    chip: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/70 dark:bg-blue-950/50 dark:text-blue-200',
    agenda: 'border-l-blue-500',
  },
  OUTCOME: {
    marker: 'bg-amber-500',
    chip: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-200',
    agenda: 'border-l-amber-500',
  },
};

function getMonthDays(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    return {
      date: day,
      key: getLocalDateKey(day),
      isCurrentMonth: day.getMonth() === month.getMonth(),
    };
  });
}

function getEventTime(event: CalendarEvent) {
  if (event.allDay) {
    return 0;
  }

  const value = new Date(event.date).getTime();
  return Number.isNaN(value) ? 0 : value;
}

export default function CalendarPage() {
  const router = useRouter();
  const [applications, setApplications] = useState<CalendarApplicationSource[]>([]);
  const [reminders, setReminders] = useState<CalendarReminderSource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [includeAppliedDates, setIncludeAppliedDates] = useState(false);
  const [includeOutcomeDates, setIncludeOutcomeDates] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(() => getLocalDateKey(new Date()));
  const todayKey = getLocalDateKey(new Date());

  useEffect(() => {
    let isCurrent = true;

    async function loadCalendarData() {
      setIsLoading(true);
      setLoadError('');

      try {
        const [applicationsResponse, remindersResponse] = await Promise.all([
          fetch('/api/applications', { cache: 'no-store' }),
          fetch('/api/reminders', { cache: 'no-store' }),
        ]);

        if (applicationsResponse.status === 401 || remindersResponse.status === 401) {
          router.replace('/auth/signin');
          return;
        }

        if (!applicationsResponse.ok || !remindersResponse.ok) {
          throw new Error('Could not load calendar events. Try refreshing.');
        }

        const applicationsData = (await applicationsResponse.json()) as { applications?: CalendarApplicationSource[] };
        const remindersData = (await remindersResponse.json()) as { reminders?: CalendarReminderSource[] };

        if (isCurrent) {
          setApplications(applicationsData.applications ?? []);
          setReminders(remindersData.reminders ?? []);
        }
      } catch (error) {
        if (isCurrent) {
          setLoadError(error instanceof Error ? error.message : 'Could not load calendar events.');
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    }

    void loadCalendarData();

    return () => {
      isCurrent = false;
    };
  }, [refreshVersion, router]);

  useEffect(() => {
    function refreshOnFocus() {
      setRefreshVersion((version) => version + 1);
    }

    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, []);

  const events = buildCalendarEvents(applications, reminders, {
    includeAppliedDates,
    includeOutcomeDates,
  });
  const monthDays = getMonthDays(visibleMonth);
  const eventsByDay = new Map<string, CalendarEvent[]>();

  for (const event of events) {
    const dayEvents = eventsByDay.get(event.dateKey) ?? [];
    dayEvents.push(event);
    eventsByDay.set(event.dateKey, dayEvents);
  }

  eventsByDay.forEach((dayEvents) => {
    dayEvents.sort((left, right) => getEventTime(left) - getEventTime(right) || left.id.localeCompare(right.id));
  });

  const selectedDayEvents = eventsByDay.get(selectedDayKey) ?? [];
  const selectedDate = createLocalDateFromKey(selectedDayKey);
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(visibleMonth);

  function moveMonth(amount: number) {
    const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + amount, 1);
    setVisibleMonth(nextMonth);
    setSelectedDayKey(getLocalDateKey(nextMonth));
  }

  function goToToday() {
    const today = new Date();
    setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDayKey(getLocalDateKey(today));
  }

  function selectDay(key: string) {
    setSelectedDayKey(key);
    const selectedDateValue = createLocalDateFromKey(key);
    setVisibleMonth(new Date(selectedDateValue.getFullYear(), selectedDateValue.getMonth(), 1));
  }

  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Calendar Overview</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Application dates and follow-ups, in one place.</p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshVersion((version) => version + 1)}
          disabled={isLoading}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {isLoading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {loadError ? (
        <FeedbackMessage
          variant="error"
          title="Calendar events could not be loaded."
          message={loadError}
          onDismiss={() => setLoadError('')}
          className="mb-5"
        />
      ) : null}

      <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => moveMonth(-1)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => moveMonth(1)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
          <h2 className="order-first w-full text-center text-lg font-semibold text-slate-900 dark:text-slate-100 sm:order-none sm:w-auto">{monthLabel}</h2>
        </div>

        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Always shown</span>
            {(['DEADLINE', 'EXPECTED_START', 'REMINDER'] as const).map((kind) => (
              <span key={kind} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${kindStyles[kind].marker}`} />
                {kind === 'DEADLINE' ? 'Application deadlines' : kind === 'EXPECTED_START' ? 'Expected start dates' : 'Pending reminders'}
              </span>
            ))}
          </div>
          <fieldset className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            <legend className="sr-only">Optional calendar event filters</legend>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={includeAppliedDates}
                onChange={(event) => setIncludeAppliedDates(event.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              Applied dates
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={includeOutcomeDates}
                onChange={(event) => setIncludeOutcomeDates(event.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              Outcome dates
            </label>
          </fieldset>
        </div>
      </section>

      {isLoading && applications.length === 0 && reminders.length === 0 ? (
        <p role="status" className="mb-4 text-sm text-slate-600 dark:text-slate-300">Loading calendar events…</p>
      ) : null}

      <section aria-label={`${monthLabel} calendar`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70">
          {weekdays.map((weekday) => (
            <div key={weekday} className="px-1 py-2 text-center text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-300 sm:px-2 sm:text-xs">
              {weekday}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {monthDays.map(({ date, key, isCurrentMonth }) => {
            const dayEvents = eventsByDay.get(key) ?? [];
            const visibleDayEvents = dayEvents.slice(0, 2);
            const isSelected = key === selectedDayKey;
            const isToday = key === todayKey;

            return (
              <div
                key={key}
                className={`min-w-0 border-b border-r border-slate-200 p-1 dark:border-slate-700 sm:p-2 ${
                  isCurrentMonth ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/80 dark:bg-slate-950/50'
                } ${isSelected ? 'ring-2 ring-inset ring-sky-500' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => selectDay(key)}
                  aria-pressed={isSelected}
                  aria-label={`${new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(date)}${dayEvents.length ? `, ${dayEvents.length} events` : ''}`}
                  className="flex min-h-11 w-full items-start justify-between gap-1 text-left sm:min-h-12"
                >
                  <span className={`flex h-7 min-w-7 items-center justify-center rounded-full text-xs font-medium sm:text-sm ${
                    isToday
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : isCurrentMonth
                        ? 'text-slate-800 dark:text-slate-100'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}>{date.getDate()}</span>
                  {dayEvents.length ? (
                    <span className="mt-1 flex shrink-0 gap-0.5 lg:hidden" aria-hidden="true">
                      {dayEvents.slice(0, 3).map((event) => (
                        <span key={event.id} className={`h-1.5 w-1.5 rounded-full ${kindStyles[event.kind].marker}`} />
                      ))}
                    </span>
                  ) : null}
                </button>
                <div className="hidden space-y-1 lg:block">
                  {visibleDayEvents.map((event) => (
                    <Link
                      key={event.id}
                      href={event.destinationUrl}
                      title={`${kindLabels[event.kind]}: ${event.title}${event.subtitle ? ` · ${event.subtitle}` : ''}`}
                      className={`flex min-w-0 items-center gap-1.5 truncate rounded border px-1.5 py-1 text-[11px] leading-tight ${kindStyles[event.kind].chip}`}
                    >
                      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${kindStyles[event.kind].marker}`} />
                      <span className="truncate">{event.title}</span>
                    </Link>
                  ))}
                  {dayEvents.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => selectDay(key)}
                      aria-label={`Show all ${dayEvents.length} events for ${new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(date)}`}
                      className="px-1 text-[11px] font-medium text-slate-500 underline dark:text-slate-300"
                    >
                      +{dayEvents.length - 2} more
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-live="polite" className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(selectedDate)}
          </h2>
          <span className="text-sm text-slate-500 dark:text-slate-400">{selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}</span>
        </div>
        {selectedDayEvents.length === 0 ? (
          <EmptyState title="No events this day" description="Choose another date to view its deadlines and reminders." className="mt-3 p-4" />
        ) : (
          <ul className="mt-4 space-y-2">
            {selectedDayEvents.map((event) => (
              <li key={event.id}>
                <Link
                  href={event.destinationUrl}
                  className={`block rounded-md border border-slate-200 border-l-4 bg-white p-3 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 ${kindStyles[event.kind].agenda}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{kindLabels[event.kind]}</span>
                    <time className="text-xs text-slate-500 dark:text-slate-400">{formatCalendarEventDate(event)}</time>
                  </div>
                  <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">{event.title}</p>
                  {event.subtitle ? <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{event.subtitle}</p> : null}
                  <span className="mt-2 inline-block text-xs font-medium text-slate-700 underline dark:text-slate-200">
                    {event.source === 'application' ? 'Open applications' : 'Open reminders'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
