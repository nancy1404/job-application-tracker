'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  buildCalendarEvents,
  formatCalendarEventDate,
  isCalendarEventUpcoming,
} from '@/lib/calendar-events';
import { getReminderTiming } from '@/lib/reminder-timing';

type Company = {
  id: string;
  name: string;
};

type Application = {
  id: string;
  title: string;
  status: string;
  opportunityType?: string | null;
  outcome?: string | null;
  createdAt?: string;
  appliedDate?: string | null;
  outcomeDate?: string | null;
  applicationDeadline?: string | null;
  expectedStartDate?: string | null;
  company?: Company | null;
};

type Resume = {
  id: string;
  title: string;
  isDefault: boolean;
  createdAt?: string;
};

type Reminder = {
  id: string;
  title: string;
  dueDate: string;
  status: string;
  completedAt?: string | null;
  application?: {
    id: string;
    title: string;
    company?: Company | null;
  } | null;
};

type WeeklyGoalTypeValue = 'ADD_OPPORTUNITIES' | 'APPLY_TO_OPPORTUNITIES' | 'COMPLETE_FOLLOW_UPS';

type WeeklyGoal = {
  id: string;
  goalType: WeeklyGoalTypeValue;
  targetCount: number;
  weekStartDate: string;
  createdAt: string;
  updatedAt: string;
};

type WeeklyGoalDrafts = Record<WeeklyGoalTypeValue, string>;
type ActivityPeriod = 'WEEK' | 'MONTH' | 'YEAR' | 'ALL_TIME';
type ActivityPeriodRange = {
  start: Date | null;
  end: Date;
  endInclusive: boolean;
  startDateKey: string | null;
  endDateKey: string;
  label: string;
};

const weeklyGoalConfigs = [
  {
    type: 'ADD_OPPORTUNITIES' as const,
    label: 'Add opportunities',
    description: 'Count opportunities created this week.',
    barClass: 'bg-slate-900 dark:bg-slate-300',
    completeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  {
    type: 'APPLY_TO_OPPORTUNITIES' as const,
    label: 'Apply to opportunities',
    description: 'Count opportunities with an application date this week.',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    completeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  {
    type: 'COMPLETE_FOLLOW_UPS' as const,
    label: 'Complete follow-ups',
    description: 'Count reminders completed this week.',
    barClass: 'bg-emerald-500 dark:bg-emerald-400',
    completeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
] as const;

const emptyWeeklyGoalDrafts: WeeklyGoalDrafts = {
  ADD_OPPORTUNITIES: '',
  APPLY_TO_OPPORTUNITIES: '',
  COMPLETE_FOLLOW_UPS: '',
};

type SessionUser = {
  name?: string | null;
  email?: string | null;
};

type ProfileGreeting = {
  name?: string | null;
  preferredName?: string | null;
  email?: string | null;
};

const statusOptions = [
  { value: 'INTERESTED', label: 'Interested' },
  { value: 'SAVED', label: 'Saved' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
];

const statusColors = ['#0f766e', '#2563eb', '#0ea5e9', '#8b5cf6', '#f59e0b'];

const opportunityTypeBuckets = [
  { key: 'JOB', types: ['JOB'], label: 'Jobs' },
  { key: 'INTERNSHIP', types: ['INTERNSHIP'], label: 'Internships' },
  { key: 'RESEARCH_LAB', types: ['RESEARCH', 'LAB'], label: 'Research / Lab' },
  { key: 'PROFESSOR_OUTREACH', types: ['PROFESSOR_OUTREACH'], label: 'Undergraduate Professor Outreach' },
  { key: 'GRADUATE_PROFESSOR_OUTREACH', types: ['GRADUATE_PROFESSOR_OUTREACH'], label: 'Graduate Professor Outreach' },
  { key: 'GRADUATE_PROGRAM', types: ['GRADUATE_PROGRAM'], label: 'Graduate Programs' },
  { key: 'OTHER_OUTREACH', types: ['OTHER_OUTREACH'], label: 'Other Outreach' },
];

const outcomeOptions = ['ACTIVE', 'ACCEPTED', 'REJECTED', 'NO_RESPONSE', 'WITHDRAWN', 'ARCHIVED'];
const activityPeriodOptions: { value: ActivityPeriod; label: string }[] = [
  { value: 'WEEK', label: 'This Week' },
  { value: 'MONTH', label: 'This Month' },
  { value: 'YEAR', label: 'This Year' },
  { value: 'ALL_TIME', label: 'All Time' },
];

function getOpportunityTypeLabel(value?: string | null) {
  switch (value) {
    case 'JOB':
      return 'Job';
    case 'INTERNSHIP':
      return 'Internship';
    case 'RESEARCH':
      return 'Research';
    case 'LAB':
      return 'Lab';
    case 'PROFESSOR_OUTREACH':
      return 'Undergraduate Professor Outreach';
    case 'GRADUATE_PROFESSOR_OUTREACH':
      return 'Graduate Professor Outreach';
    case 'GRADUATE_PROGRAM':
      return 'Graduate Program';
    case 'OTHER_OUTREACH':
      return 'Other Outreach';
    default:
      return value ?? 'Unknown';
  }
}

function getOutcomeLabel(value?: string | null) {
  switch (value) {
    case 'ACCEPTED':
      return 'Accepted';
    case 'REJECTED':
      return 'Rejected';
    case 'NO_RESPONSE':
      return 'No Response';
    case 'WITHDRAWN':
      return 'Withdrawn';
    case 'ARCHIVED':
      return 'Archived';
    case 'ACTIVE':
    default:
      return 'Active';
  }
}

function isActiveOutcome(value?: string | null) {
  return !value || value === 'ACTIVE';
}

function formatDate(value?: string) {
  if (!value) {
    return 'N/A';
  }

  return new Date(value).toLocaleDateString();
}

function formatDateTime(value?: string) {
  if (!value) {
    return 'N/A';
  }

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function getStartOfDay(value: Date) {
  const start = new Date(value);
  start.setHours(0, 0, 0, 0);
  return start;
}

function toValidDate(value?: string) {
  if (!value) {
    return null;
  }

  const parsedDate = new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function isWithinRange(value: Date | null, start: Date, end: Date) {
  if (!value) {
    return false;
  }

  return value >= start && value <= end;
}

function getPercent(value: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((value / total) * 100));
}

function buildStatusDonutGradient(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0);

  if (total <= 0) {
    return 'conic-gradient(#e2e8f0 0deg 360deg)';
  }

  let startAngle = 0;
  const segments = values.map((value, index) => {
    const portion = (value / total) * 360;
    const endAngle = startAngle + portion;
    const segment = `${statusColors[index]} ${startAngle}deg ${endAngle}deg`;
    startAngle = endAngle;
    return segment;
  });

  return `conic-gradient(${segments.join(', ')})`;
}

function getStartOfWeek(value: Date) {
  const start = new Date(value);
  const dayIndex = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - dayIndex);
  start.setHours(0, 0, 0, 0);
  return start;
}

function getLocalDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatActivityDate(value: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(value);
}

function getDateOnlyKey(value?: string | null) {
  const dateKey = value?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];

  if (!dateKey) {
    return null;
  }

  const [year, month, day] = dateKey.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    return null;
  }

  return dateKey;
}

function isDateOnlyInRange(value: string | null | undefined, startDateKey: string | null, endDateKey: string) {
  const dateKey = getDateOnlyKey(value);
  return Boolean(dateKey && (!startDateKey || dateKey >= startDateKey) && dateKey <= endDateKey);
}

function isTimestampInPeriod(value: Date | null, range: ActivityPeriodRange) {
  if (!value || (range.start && value < range.start)) {
    return false;
  }

  return range.endInclusive ? value <= range.end : value < range.end;
}

function getActivityPeriodRange(period: ActivityPeriod, offset: number, now: Date): ActivityPeriodRange {
  if (period === 'ALL_TIME') {
    const today = getStartOfDay(now);
    return {
      start: null,
      end: now,
      endInclusive: true,
      startDateKey: null,
      endDateKey: getLocalDateKey(today),
      label: `All recorded time through ${formatActivityDate(today)}`,
    };
  }

  let start: Date;
  let nextStart: Date;

  if (period === 'WEEK') {
    start = getStartOfWeek(now);
    start.setDate(start.getDate() + offset * 7);
    nextStart = new Date(start);
    nextStart.setDate(nextStart.getDate() + 7);
  } else if (period === 'MONTH') {
    start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    nextStart = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  } else {
    start = new Date(now.getFullYear() + offset, 0, 1);
    nextStart = new Date(start.getFullYear() + 1, 0, 1);
  }

  const isCurrentPeriod = offset === 0;
  const endDate = isCurrentPeriod ? getStartOfDay(now) : new Date(nextStart);

  if (!isCurrentPeriod) {
    endDate.setDate(endDate.getDate() - 1);
  }

  return {
    start,
    end: isCurrentPeriod ? now : nextStart,
    endInclusive: isCurrentPeriod,
    startDateKey: getLocalDateKey(start),
    endDateKey: getLocalDateKey(endDate),
    label: `${formatActivityDate(start)} – ${formatActivityDate(endDate)}${
      isCurrentPeriod ? ` (${period.toLowerCase()} to date)` : ''
    }`,
  };
}

function getWeeklyGoalDrafts(goals: WeeklyGoal[]) {
  return goals.reduce<WeeklyGoalDrafts>((drafts, goal) => {
    drafts[goal.goalType] = String(goal.targetCount);
    return drafts;
  }, { ...emptyWeeklyGoalDrafts });
}

function getWeeklyGoalConfig(goalType: WeeklyGoalTypeValue) {
  return weeklyGoalConfigs.find((config) => config.type === goalType) ?? weeklyGoalConfigs[0];
}

function getWeeklyGoalProgressCount(
  goalType: WeeklyGoalTypeValue,
  applications: Application[],
  reminders: Reminder[],
  weekStart: Date,
  now: Date
) {
  switch (goalType) {
    case 'ADD_OPPORTUNITIES':
      return applications.filter((application) => isWithinRange(toValidDate(application.createdAt), weekStart, now)).length;
    case 'APPLY_TO_OPPORTUNITIES':
      return applications.filter((application) =>
        isDateOnlyInRange(application.appliedDate, getLocalDateKey(weekStart), getLocalDateKey(now))
      ).length;
    case 'COMPLETE_FOLLOW_UPS':
      return reminders.filter((reminder) => isWithinRange(toValidDate(reminder.completedAt ?? undefined), weekStart, now)).length;
    default:
      return 0;
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const [applications, setApplications] = useState<Application[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [weeklyGoals, setWeeklyGoals] = useState<WeeklyGoal[]>([]);
  const [weeklyGoalDrafts, setWeeklyGoalDrafts] = useState<WeeklyGoalDrafts>({ ...emptyWeeklyGoalDrafts });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [profileGreeting, setProfileGreeting] = useState<ProfileGreeting | null>(null);
  const [weeklyGoalsLoading, setWeeklyGoalsLoading] = useState(false);
  const [weeklyGoalsLoadError, setWeeklyGoalsLoadError] = useState('');
  const [weeklyGoalsSaveError, setWeeklyGoalsSaveError] = useState('');
  const [weeklyGoalsSaveSuccess, setWeeklyGoalsSaveSuccess] = useState('');
  const [weeklyGoalsSaving, setWeeklyGoalsSaving] = useState(false);
  const [authStatus, setAuthStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading');
  const [isReminderNotificationDismissed, setIsReminderNotificationDismissed] = useState(false);
  const [hideReminderForToday, setHideReminderForToday] = useState(false);
  const [activityPeriod, setActivityPeriod] = useState<ActivityPeriod>('WEEK');
  const [activityPeriodOffset, setActivityPeriodOffset] = useState(0);

  async function loadWeeklyGoalsForWeek(weekStartDate: Date) {
    setWeeklyGoalsLoading(true);
    setWeeklyGoalsLoadError('');

    try {
      const response = await fetch(`/api/weekly-goals?weekStart=${encodeURIComponent(weekStartDate.toISOString())}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error ?? 'Failed to load weekly goals.');
      }

      const data = (await response.json()) as { weeklyGoals?: WeeklyGoal[] };
      const nextWeeklyGoals = data.weeklyGoals ?? [];

      setWeeklyGoals(nextWeeklyGoals);
      setWeeklyGoalDrafts(getWeeklyGoalDrafts(nextWeeklyGoals));
    } catch (error) {
      setWeeklyGoals([]);
      setWeeklyGoalsLoadError(error instanceof Error ? error.message : 'Failed to load weekly goals.');
    } finally {
      setWeeklyGoalsLoading(false);
    }
  }

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setLoadError('');

      try {
        const sessionResponse = await fetch('/api/auth/session');
        const sessionData = (await sessionResponse.json().catch(() => null)) as
          | { user?: SessionUser | null }
          | null;

        if (!sessionData?.user) {
          setAuthStatus('unauthenticated');
          router.replace('/auth/signin');
          return;
        }

        setSessionUser(sessionData.user);
        setAuthStatus('authenticated');

        const [applicationsResponse, resumesResponse, remindersResponse, profileResponse] = await Promise.all([
          fetch('/api/applications'),
          fetch('/api/resumes'),
          fetch('/api/reminders'),
          fetch('/api/profile'),
        ]);

        if (!applicationsResponse.ok) {
          throw new Error('Failed to load applications.');
        }

        if (!resumesResponse.ok) {
          throw new Error('Failed to load resumes.');
        }

        if (!remindersResponse.ok) {
          throw new Error('Failed to load reminders.');
        }

        if (profileResponse.ok) {
          const profileData = (await profileResponse.json()) as { profile?: ProfileGreeting };
          setProfileGreeting(profileData.profile ?? null);
        } else {
          setProfileGreeting(null);
        }

        const applicationsData = (await applicationsResponse.json()) as { applications: Application[] };
        const resumesData = (await resumesResponse.json()) as { resumes: Resume[] };
        const remindersData = (await remindersResponse.json()) as { reminders: Reminder[] };

        setApplications(applicationsData.applications ?? []);
        setResumes(resumesData.resumes ?? []);
        setReminders(remindersData.reminders ?? []);

        void loadWeeklyGoalsForWeek(getStartOfWeek(new Date()));
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load dashboard data.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadData();
  }, [router]);

  const activeOpportunityCount = applications.filter((application) => isActiveOutcome(application.outcome)).length;
  const statusBreakdown = statusOptions.map((statusOption, index) => ({
    ...statusOption,
    count: applications
      .filter((application) => isActiveOutcome(application.outcome) && application.status === statusOption.value)
      .length,
    color: statusColors[index],
  }));
  const totalWorkflowStatusCount = statusBreakdown.reduce((sum, item) => sum + item.count, 0);
  const donutBackground = buildStatusDonutGradient(statusBreakdown.map((item) => item.count));

  const opportunityTypeCounts = opportunityTypeBuckets.reduce<Record<string, number>>((counts, bucket) => {
    counts[bucket.key] = applications.filter(
      (application) =>
        isActiveOutcome(application.outcome) && bucket.types.includes(application.opportunityType ?? '')
    ).length;
    return counts;
  }, {});

  const outcomeCounts = outcomeOptions.reduce<Record<string, number>>((counts, outcome) => {
    counts[outcome] = applications.filter((application) => (application.outcome ?? 'ACTIVE') === outcome).length;
    return counts;
  }, {});

  const defaultResume = resumes.find((resume) => resume.isDefault);
  const pendingReminders = reminders.filter((reminder) => reminder.status === 'PENDING');
  const now = new Date();
  const reminderTimingById = reminders.reduce(
    (timings, reminder) => {
      timings.set(reminder.id, getReminderTiming(reminder.status, reminder.dueDate, now));
      return timings;
    },
    new Map<string, ReturnType<typeof getReminderTiming>>()
  );

  const overdueAlertReminders = reminders.filter(
    (reminder) => reminder.status === 'PENDING' && reminderTimingById.get(reminder.id) === 'OVERDUE'
  );
  const dueTodayAlertReminders = reminders.filter(
    (reminder) => reminder.status === 'PENDING' && reminderTimingById.get(reminder.id) === 'DUE_TODAY'
  );

  const hasReminderAlert = overdueAlertReminders.length > 0 || dueTodayAlertReminders.length > 0;
  const reminderNotificationStorageKey = `dashboard-reminder-notification-dismissed-${getLocalDateKey(now)}`;
  const showReminderNotification = hasReminderAlert && !isReminderNotificationDismissed;
  const weekStart = getStartOfWeek(now);
  const activityRange = getActivityPeriodRange(activityPeriod, activityPeriodOffset, now);
  const activityMetrics = {
    opportunitiesAdded: applications.filter((application) =>
      isTimestampInPeriod(toValidDate(application.createdAt), activityRange)
    ).length,
    applicationsSubmitted: applications.filter((application) =>
      isDateOnlyInRange(application.appliedDate, activityRange.startDateKey, activityRange.endDateKey)
    ).length,
    followUpsDue: reminders.filter(
      (reminder) =>
        reminder.status === 'PENDING' && isTimestampInPeriod(toValidDate(reminder.dueDate), activityRange)
    ).length,
    followUpsCompleted: reminders.filter(
      (reminder) =>
        reminder.status === 'COMPLETED' && isTimestampInPeriod(toValidDate(reminder.dueDate), activityRange)
    ).length,
  };
  const followUpTotal = activityMetrics.followUpsDue + activityMetrics.followUpsCompleted;
  const followUpCompletionPercent = getPercent(activityMetrics.followUpsCompleted, followUpTotal);

  const overdueReminders = reminders
    .filter((reminder) => reminder.status === 'PENDING' && reminderTimingById.get(reminder.id) === 'OVERDUE')
    .sort((left, right) => new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime());
  const upcomingReminders = reminders
    .filter(
      (reminder) =>
        reminder.status === 'PENDING' &&
        (reminderTimingById.get(reminder.id) === 'DUE_TODAY' || reminderTimingById.get(reminder.id) === 'UPCOMING')
    )
    .sort((left, right) => new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime());
  const upcomingReminderCount = upcomingReminders.length;
  const upcomingCalendarEvents = buildCalendarEvents(applications, reminders)
    .filter((event) => event.kind === 'DEADLINE' || event.kind === 'REMINDER')
    .filter((event) => isCalendarEventUpcoming(event, now))
    .slice(0, 5);

  const recentApplications = [...applications]
    .sort((left, right) => {
      const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
      const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;

      return rightTime - leftTime;
    })
    .slice(0, 3);

  const weeklyGoalProgress = weeklyGoalConfigs.map((config) => {
    const savedGoal = weeklyGoals.find((goal) => goal.goalType === config.type);
    const progressCount = getWeeklyGoalProgressCount(config.type, applications, reminders, weekStart, now);
    const targetCount = savedGoal?.targetCount ?? 0;

    return {
      type: config.type,
      label: config.label,
      description: config.description,
      barClass: config.barClass,
      completeClass: config.completeClass,
      progressCount,
      targetCount,
      hasGoal: Boolean(savedGoal),
      isComplete: savedGoal ? progressCount >= savedGoal.targetCount : false,
      percent: savedGoal ? getPercent(progressCount, savedGoal.targetCount) : 0,
    };
  });

  const hasWeeklyGoals = weeklyGoals.length > 0;

  function updateWeeklyGoalDraft(goalType: WeeklyGoalTypeValue, value: string) {
    setWeeklyGoalsSaveError('');
    setWeeklyGoalsSaveSuccess('');
    setWeeklyGoalDrafts((currentDrafts) => ({
      ...currentDrafts,
      [goalType]: value,
    }));
  }

  async function handleWeeklyGoalsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWeeklyGoalsSaveError('');
    setWeeklyGoalsSaveSuccess('');
    setWeeklyGoalsSaving(true);

    try {
      const goals = weeklyGoalConfigs
        .map((config) => {
          const rawValue = weeklyGoalDrafts[config.type].trim();

          if (!rawValue) {
            return null;
          }

          const targetCount = Number(rawValue);

          if (!Number.isInteger(targetCount) || targetCount < 1) {
            return null;
          }

          return {
            goalType: config.type,
            targetCount,
          };
        })
        .filter((goal): goal is { goalType: WeeklyGoalTypeValue; targetCount: number } => goal !== null);

      if (goals.length === 0) {
        setWeeklyGoalsSaveError('Set at least one goal before saving.');
        return;
      }

      const response = await fetch('/api/weekly-goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekStartDate: weekStart.toISOString(),
          goals,
        }),
      });

      const responseData = (await response.json().catch(() => ({}))) as {
        weeklyGoals?: WeeklyGoal[];
        error?: string;
        details?: Record<string, string[]>;
      };

      if (!response.ok) {
        const firstError = responseData.details ? Object.values(responseData.details).flat().find(Boolean) : undefined;
        throw new Error(firstError ?? responseData.error ?? 'Failed to save weekly goals.');
      }

      const nextWeeklyGoals = responseData.weeklyGoals ?? [];
      setWeeklyGoals(nextWeeklyGoals);
      setWeeklyGoalDrafts(getWeeklyGoalDrafts(nextWeeklyGoals));
      setWeeklyGoalsSaveSuccess('Weekly goals updated.');
    } catch (error) {
      setWeeklyGoalsSaveError(error instanceof Error ? error.message : 'Failed to save weekly goals.');
    } finally {
      setWeeklyGoalsSaving(false);
    }
  }

  const greetingTarget =
    profileGreeting?.preferredName?.trim() ||
    profileGreeting?.name?.trim() ||
    sessionUser?.name?.trim() ||
    profileGreeting?.email?.trim() ||
    sessionUser?.email?.trim() ||
    'Welcome back';
  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  useEffect(() => {
    try {
      const dismissedValue = window.localStorage.getItem(reminderNotificationStorageKey);
      setIsReminderNotificationDismissed(dismissedValue === '1');
      setHideReminderForToday(dismissedValue === '1');
    } catch {
      setIsReminderNotificationDismissed(false);
      setHideReminderForToday(false);
    }
  }, [reminderNotificationStorageKey]);

  function dismissReminderNotification() {
    setIsReminderNotificationDismissed(true);

    if (!hideReminderForToday) {
      return;
    }

    try {
      window.localStorage.setItem(reminderNotificationStorageKey, '1');
    } catch {
      // Ignore storage write errors; state still hides the notification for this session.
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-6 py-10">
        {authStatus === 'loading' ? (
          <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">Loading dashboard...</p>
        ) : null}

        <header className="mb-8">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Hello, {greetingTarget}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{todayLabel}</p>
          <p className="mt-2 max-w-xl text-xs italic text-slate-500 dark:text-slate-400">
            "It always seems impossible until it&apos;s done."
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Here’s your opportunity activity for today.</p>
        </header>

        {showReminderNotification ? (
          <section className="mb-6 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-amber-100/60 p-4 shadow-sm dark:border-amber-900/60 dark:from-amber-950/40 dark:to-amber-900/20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">Reminder check-in</h2>
                </div>
                <p className="mt-1 text-sm text-amber-900/90 dark:text-amber-100/90">
                  You have pending follow-ups that need attention today. Review your reminders to stay on track.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {overdueAlertReminders.length > 0 ? (
                    <span className="rounded-full border border-rose-300 bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                      {overdueAlertReminders.length} overdue
                    </span>
                  ) : null}
                  {dueTodayAlertReminders.length > 0 ? (
                    <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                      {dueTodayAlertReminders.length} due today
                    </span>
                  ) : null}
                </div>

                <div className="mt-4">
                  <Link
                    href="/reminders"
                    className="inline-flex items-center rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700 dark:bg-amber-500 dark:text-amber-950 dark:hover:bg-amber-400"
                  >
                    View reminders
                  </Link>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 self-end sm:self-start">
                <label className="inline-flex items-center gap-2 text-xs text-amber-900 dark:text-amber-100">
                  <input
                    type="checkbox"
                    checked={hideReminderForToday}
                    onChange={(event) => setHideReminderForToday(event.target.checked)}
                    className="h-3.5 w-3.5 rounded border-amber-300 bg-white text-amber-600 focus:ring-amber-500 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-400 dark:focus:ring-amber-400"
                  />
                  <span className="whitespace-nowrap">Hide for today</span>
                </label>

                <button
                  type="button"
                  onClick={dismissReminderNotification}
                  className="rounded-md border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:text-amber-100 dark:hover:bg-amber-900/40"
                  aria-label="Dismiss reminder notification"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {isLoading ? <p className="text-sm text-slate-600 dark:text-slate-300">Loading dashboard...</p> : null}
        {loadError ? <p className="text-sm text-red-600">{loadError}</p> : null}

        {!isLoading && !loadError ? (
          <>
            <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Link
                href="/applications"
                aria-label="View all opportunities"
                className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:focus-visible:ring-offset-slate-950"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">Total opportunities</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{applications.length}</p>
              </Link>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm text-slate-500 dark:text-slate-400">Status summary (current stage)</p>
                {activeOpportunityCount === 0 ? (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No active opportunities yet. Add one to see status distribution.
                  </p>
                ) : (
                  <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                    <div className="relative mx-auto h-36 w-36 shrink-0 rounded-full" style={{ background: donutBackground }}>
                      <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-white text-center dark:bg-slate-900">
                        <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{activeOpportunityCount}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Active total</p>
                      </div>
                    </div>

                    <div className="w-full space-y-1.5 text-sm">
                      {statusBreakdown.map((item) => (
                        <Link
                          key={item.value}
                          href={`/applications?status=${item.value}&outcome=ACTIVE`}
                          aria-label={`View active ${item.label.toLowerCase()} opportunities (${item.count})`}
                          className="flex items-center justify-between gap-3 text-slate-700 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200"
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                            <span>{item.label}</span>
                          </div>
                          <span>{item.count}</span>
                        </Link>
                      ))}
                      <p className="pt-1 text-xs text-slate-500 dark:text-slate-400">
                        Workflow statuses shown: {totalWorkflowStatusCount} opportunities.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/resumes"
                aria-label="View resumes"
                className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:focus-visible:ring-offset-slate-950"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">Total resumes</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{resumes.length}</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Default resume: {defaultResume ? defaultResume.title : 'None'}
                </p>
              </Link>

              <Link
                href="/reminders"
                aria-label="View all pending reminders"
                className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:focus-visible:ring-offset-slate-950"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">Pending reminders</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{pendingReminders.length}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  All incomplete reminders, including overdue and upcoming.
                </p>
              </Link>

              <Link
                href="/reminders"
                aria-label="View overdue reminders"
                className="block rounded-xl border border-rose-200 bg-rose-50 p-5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:border-rose-900/60 dark:bg-rose-950/40 dark:focus-visible:ring-offset-slate-950"
              >
                <p className="text-sm text-rose-700 dark:text-rose-300">Overdue reminders</p>
                <p className="mt-2 text-3xl font-semibold text-rose-800 dark:text-rose-200">{overdueReminders.length}</p>
                <p className="mt-1 text-xs text-rose-700/80 dark:text-rose-300/80">Incomplete reminders past their due time.</p>
              </Link>

              <Link
                href="/reminders"
                aria-label="View upcoming reminders"
                className="block rounded-xl border border-sky-200 bg-sky-50 p-5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:border-sky-900/60 dark:bg-sky-950/40 dark:focus-visible:ring-offset-slate-950"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">Upcoming reminders</p>
                <p className="mt-2 text-3xl font-semibold text-sky-800 dark:text-sky-200">{upcomingReminderCount}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Total due now or later, including today.
                </p>
              </Link>
            </div>

            <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Weekly Goals</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Set 1–3 weekly targets to track your momentum.
                  </p>
                </div>
                <span className="text-sm text-slate-500 dark:text-slate-400">Monday-start week</span>
              </div>

              {weeklyGoalsLoading ? (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Loading weekly goals...</p>
              ) : null}
              {weeklyGoalsLoadError ? <p className="mt-4 text-sm text-red-600">{weeklyGoalsLoadError}</p> : null}

              {!weeklyGoalsLoading ? (
                <>
                  <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                    <div className="space-y-3">
                      {!hasWeeklyGoals ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Set 1–3 weekly targets to track your momentum.
                        </div>
                      ) : (
                        weeklyGoalProgress.map((goal) => {
                          if (!goal.hasGoal) {
                            return null;
                          }

                          return (
                            <article
                              key={goal.type}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{goal.label}</h3>
                                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{goal.description}</p>
                                </div>
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                    goal.isComplete
                                      ? goal.completeClass
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {goal.isComplete ? 'Completed' : 'In progress'}
                                </span>
                              </div>

                              <div className="mt-3">
                                <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                                  <span>Progress</span>
                                  <span>
                                    {goal.progressCount} / {goal.targetCount}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                                  <div
                                    className={`h-2 rounded-full ${goal.barClass}`}
                                    style={{ width: `${goal.percent}%` }}
                                  />
                                </div>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>

                    <form className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800" onSubmit={handleWeeklyGoalsSubmit}>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {hasWeeklyGoals ? 'Edit goals' : 'Set goals'}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Leave a target blank to omit it from this week.
                      </p>

                      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                        {weeklyGoalConfigs.map((config) => (
                          <div key={config.type}>
                            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor={`weekly-goal-${config.type}`}>
                              {config.label}
                            </label>
                            <input
                              id={`weekly-goal-${config.type}`}
                              type="number"
                              min={0}
                              max={99}
                              inputMode="numeric"
                              value={weeklyGoalDrafts[config.type]}
                              onChange={(event) => updateWeeklyGoalDraft(config.type, event.target.value)}
                              disabled={weeklyGoalsLoading || weeklyGoalsSaving}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700 dark:disabled:bg-slate-800"
                              placeholder="0"
                            />
                          </div>
                        ))}
                      </div>

                      {weeklyGoalsSaveError ? <p className="mt-4 text-sm text-red-600">{weeklyGoalsSaveError}</p> : null}
                      {!weeklyGoalsSaveError && weeklyGoalsSaveSuccess ? (
                        <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-400">{weeklyGoalsSaveSuccess}</p>
                      ) : null}

                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="submit"
                          disabled={weeklyGoalsLoading || weeklyGoalsSaving}
                          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                        >
                          {weeklyGoalsSaving ? 'Saving goals...' : hasWeeklyGoals ? 'Update goals' : 'Set goals'}
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              ) : null}
            </section>

            <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Activity</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Selected-period activity; total opportunities and current active statuses are shown above.
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200" aria-live="polite">
                    {activityRange.label}
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="activity-period">
                      Period
                    </label>
                    <select
                      id="activity-period"
                      value={activityPeriod}
                      onChange={(event) => {
                        setActivityPeriod(event.target.value as ActivityPeriod);
                        setActivityPeriodOffset(0);
                      }}
                      className="min-w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500 dark:focus:ring-slate-700"
                    >
                      {activityPeriodOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activityPeriod !== 'ALL_TIME' ? (
                    <nav className="flex items-center gap-2" aria-label="Activity period navigation">
                      <button
                        type="button"
                        onClick={() => setActivityPeriodOffset((offset) => offset - 1)}
                        aria-label={`Previous ${activityPeriod.toLowerCase()}`}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span aria-hidden="true">←</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActivityPeriodOffset((offset) => Math.min(0, offset + 1))}
                        disabled={activityPeriodOffset === 0}
                        aria-label={`Next ${activityPeriod.toLowerCase()}`}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span aria-hidden="true">→</span>
                      </button>
                    </nav>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Opportunities added</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {activityMetrics.opportunitiesAdded}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Created during this period</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Applications submitted</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {activityMetrics.applicationsSubmitted}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Applied date in this period, including archived opportunities</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Pending follow-ups due</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {activityMetrics.followUpsDue}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Current pending status, filtered by due date</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Completed follow-ups due</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    {activityMetrics.followUpsCompleted}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Current completed status, filtered by due date</p>
                </div>
              </div>

              {activityMetrics.opportunitiesAdded === 0 && activityMetrics.applicationsSubmitted === 0 ? (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  No opportunity activity was recorded during this date range.
                </p>
              ) : null}
              {followUpTotal > 0 ? (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  {followUpCompletionPercent}% of follow-ups due in this period are currently marked complete.
                </p>
              ) : null}
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Interview and offer status changes are not date-stamped, so they are not counted as period activity.
                Follow-up completion reflects current status for reminders due in this period.
              </p>
            </section>

            <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Opportunity breakdown</h2>
                <span className="text-sm text-slate-500 dark:text-slate-400">Active opportunities only</span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {opportunityTypeBuckets.map((bucket) => (
                  <Link
                    key={bucket.key}
                    href={`/applications?type=${bucket.key}&outcome=ACTIVE`}
                    aria-label={`View active ${bucket.label.toLowerCase()} opportunities (${opportunityTypeCounts[bucket.key] ?? 0})`}
                    className="block rounded-lg border border-slate-200 bg-slate-50 p-4 transition hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:hover:bg-slate-700"
                  >
                    <p className="text-sm text-slate-500 dark:text-slate-300">{bucket.label}</p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{opportunityTypeCounts[bucket.key] ?? 0}</p>
                  </Link>
                ))}
              </div>
            </section>

            <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Outcome summary (final result)</h2>
                <span className="text-sm text-slate-500 dark:text-slate-400">Final result and archive state</span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {outcomeOptions.map((outcome) => (
                  <div key={outcome} className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                    <p className="text-sm text-slate-500 dark:text-slate-300">{getOutcomeLabel(outcome)}</p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{outcomeCounts[outcome] ?? 0}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Reminder urgency</h2>
                <Link href="/reminders" className="text-sm font-medium text-slate-900 underline dark:text-slate-100">
                  Open reminders
                </Link>
              </div>

              <div className="mt-4 grid gap-4">
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/40">
                  <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-200">Overdue</h3>
                  {overdueReminders.length === 0 ? (
                    <p className="mt-2 text-sm text-rose-700/90 dark:text-rose-200/90">No overdue reminders.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {overdueReminders.slice(0, 3).map((reminder) => (
                        <article key={reminder.id} className="rounded-md border border-rose-200/80 bg-white/70 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{reminder.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">Due {formatDateTime(reminder.dueDate)}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="grid gap-8 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Recent opportunities</h2>
                  <Link href="/applications" className="text-sm font-medium text-slate-900 underline dark:text-slate-100">
                    View all
                  </Link>
                </div>

                {recentApplications.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">No opportunities yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {recentApplications.map((application) => (
                      <article key={application.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                        <h3 className="font-medium text-slate-900 dark:text-slate-100">{application.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {application.company?.name ?? 'No company'} · {application.status}
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          {getOpportunityTypeLabel(application.opportunityType)}
                          {!isActiveOutcome(application.outcome) ? ` · ${getOutcomeLabel(application.outcome)}` : ''}
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Created {formatDate(application.createdAt)}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Upcoming deadlines &amp; reminders</h2>
                  <Link href="/calendar" className="text-sm font-medium text-slate-900 underline dark:text-slate-100">
                    Open calendar
                  </Link>
                </div>

                {upcomingCalendarEvents.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">No upcoming deadlines or reminders.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {upcomingCalendarEvents.map((event) => (
                      <Link key={event.id} href={event.destinationUrl} className="block rounded-lg border border-slate-200 p-3 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                            {event.kind === 'DEADLINE' ? 'Deadline' : 'Reminder'}
                          </span>
                          <time className="text-xs text-slate-500 dark:text-slate-400">{formatCalendarEventDate(event)}</time>
                        </div>
                        <h3 className="mt-1 font-medium text-slate-900 dark:text-slate-100">{event.title}</h3>
                        {event.subtitle ? <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{event.subtitle}</p> : null}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
