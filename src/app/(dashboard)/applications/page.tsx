'use client';

import { Fragment, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { FeedbackMessage } from '@/components/ui/feedback-message';
import { getReminderTiming } from '@/lib/reminder-timing';

type Company = {
  id: string;
  name: string;
};

type Application = {
  id: string;
  title: string;
  usedResumeId?: string | null;
  usedResume?: {
    id: string;
    title: string;
  } | null;
  opportunityType?: string;
  contactName?: string | null;
  contactEmail?: string | null;
  outcome?: string;
  outcomeDate?: string | null;
  outcomeNotes?: string | null;
  employmentArrangement?: string | null;
  compensationStatus?: string | null;
  compensationMin?: string | number | null;
  compensationMax?: string | number | null;
  compensationCurrency?: string | null;
  compensationPeriod?: string | null;
  applicationDeadline?: string | null;
  expectedStartDate?: string | null;
  degreeType?: string | null;
  entryTerm?: string | null;
  entryYear?: number | null;
  outreachStage?: string | null;
  jobUrl?: string | null;
  description?: string | null;
  status: string;
  appliedDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  notes?: string | null;
  company?: Company | null;
};

type Resume = {
  id: string;
  title: string;
};

type Reminder = {
  id: string;
  dueDate: string;
  status: string;
  application?: {
    id: string;
  } | null;
};

type FollowUpTimingOption = 'THREE_DAYS' | 'ONE_WEEK' | 'TWO_WEEKS' | 'CUSTOM';
type GroupBy = 'NONE' | 'STATUS' | 'OPPORTUNITY_TYPE' | 'COMPANY';
type SortBy = 'RECENTLY_UPDATED' | 'NEWEST' | 'OLDEST' | 'NAME_ASC' | 'NAME_DESC' | 'DEADLINE';
type ApplicationGroup = {
  key: string;
  label: string;
  applications: Application[];
};

const statusOptions = ['INTERESTED', 'SAVED', 'APPLIED', 'INTERVIEW', 'OFFER'];
const legacyStatusOptions = ['REJECTED', 'ARCHIVED'];
const groupByOptions: { value: GroupBy; label: string }[] = [
  { value: 'NONE', label: 'None' },
  { value: 'STATUS', label: 'Status' },
  { value: 'OPPORTUNITY_TYPE', label: 'Opportunity type' },
  { value: 'COMPANY', label: 'Company' },
];
const sortByOptions: { value: SortBy; label: string }[] = [
  { value: 'RECENTLY_UPDATED', label: 'Recently updated' },
  { value: 'NEWEST', label: 'Newest' },
  { value: 'OLDEST', label: 'Oldest' },
  { value: 'NAME_ASC', label: 'Name A–Z' },
  { value: 'NAME_DESC', label: 'Name Z–A' },
  { value: 'DEADLINE', label: 'Deadline' },
];
const opportunityTypeOptions = [
  { value: 'JOB', label: 'Job' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'RESEARCH', label: 'Research' },
  { value: 'LAB', label: 'Lab' },
  { value: 'PROFESSOR_OUTREACH', label: 'Undergraduate Professor Outreach' },
  { value: 'GRADUATE_PROFESSOR_OUTREACH', label: 'Graduate Professor Outreach' },
  { value: 'GRADUATE_PROGRAM', label: 'Graduate Program' },
  { value: 'OTHER_OUTREACH', label: 'Other Outreach' },
];
const opportunityTypeFilterOptions = [
  { value: 'JOB', label: 'Job' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'RESEARCH_LAB', label: 'Research / Lab' },
  { value: 'PROFESSOR_OUTREACH', label: 'Undergraduate Professor Outreach' },
  { value: 'GRADUATE_PROFESSOR_OUTREACH', label: 'Graduate Professor Outreach' },
  { value: 'GRADUATE_PROGRAM', label: 'Graduate Program' },
  { value: 'OTHER_OUTREACH', label: 'Other Outreach' },
];
const validOpportunityTypeFilterValues = new Set([
  ...opportunityTypeFilterOptions.map((option) => option.value),
  'RESEARCH',
  'LAB',
]);
const employmentArrangementOptions = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'TEMPORARY', label: 'Temporary' },
  { value: 'OTHER', label: 'Other' },
];
const compensationPeriodOptions = [
  { value: 'HOUR', label: 'Hour' },
  { value: 'DAY', label: 'Day' },
  { value: 'WEEK', label: 'Week' },
  { value: 'MONTH', label: 'Month' },
  { value: 'YEAR', label: 'Year' },
  { value: 'ONE_TIME', label: 'One-time' },
];
const graduateOpportunityTypes = ['GRADUATE_PROFESSOR_OUTREACH', 'GRADUATE_PROGRAM'];
const graduateOutreachStages = [
  { value: 'NOT_CONTACTED', label: 'Not contacted' },
  { value: 'EMAIL_SENT', label: 'Email sent' },
  { value: 'REPLIED', label: 'Replied' },
  { value: 'MEETING_SCHEDULED', label: 'Meeting scheduled' },
  { value: 'MEETING_COMPLETED', label: 'Meeting completed' },
  { value: 'CLOSED', label: 'Closed' },
];
const outcomeOptions = ['ACTIVE', 'ACCEPTED', 'REJECTED', 'NO_RESPONSE', 'WITHDRAWN', 'ARCHIVED'];

function getOpportunityTypeLabel(value?: string) {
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

function normalizeOpportunityTypeForForm(value?: string) {
  switch (value) {
    case 'INTERNSHIP':
      return 'INTERNSHIP';
    case 'RESEARCH':
      return 'RESEARCH';
    case 'LAB':
      return 'LAB';
    case 'PROFESSOR_OUTREACH':
    case 'OTHER_OUTREACH':
    case 'GRADUATE_PROFESSOR_OUTREACH':
    case 'GRADUATE_PROGRAM':
      return value;
    case 'JOB':
    default:
      return 'JOB';
  }
}

function isGraduateOpportunityType(value: string) {
  return graduateOpportunityTypes.includes(value);
}

function formatEnumLabel(value?: string | null) {
  return value ? value.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : '';
}

function formatCompensation(application: Application) {
  if (application.compensationStatus === 'UNPAID') {
    return 'Unpaid';
  }

  if (application.compensationStatus === 'UNKNOWN') {
    return 'Unknown compensation';
  }

  const hasMinimum = application.compensationMin != null;
  const hasMaximum = application.compensationMax != null;
  const minimum = application.compensationMin;
  const maximum = application.compensationMax;
  const range = hasMinimum && hasMaximum
    ? `${minimum}–${maximum}`
    : hasMinimum
      ? `${minimum}+`
      : hasMaximum
        ? `Up to ${maximum}`
        : '';

  if (!range) {
    return application.compensationStatus === 'PAID' ? 'Paid' : '';
  }

  const currency = application.compensationCurrency ? `${application.compensationCurrency} ` : '';
  const period = application.compensationPeriod
    ? ` / ${compensationPeriodOptions.find((option) => option.value === application.compensationPeriod)?.label.toLowerCase() ?? formatEnumLabel(application.compensationPeriod).toLowerCase()}`
    : '';

  return `${currency}${range}${period}`;
}

function isFinalOutcome(value?: string) {
  return value && value !== 'ACTIVE';
}

function isActiveOpportunity(application: Application) {
  return !isFinalOutcome(application.outcome);
}

function getCelebrationMessage(application: Application) {
  if (application.outcome === 'ACCEPTED') {
    return '🎉 Accepted — congratulations!';
  }

  if (application.status === 'OFFER') {
    return '🎉 Offer received!';
  }

  return null;
}

function formatDateForInput(value?: string | null) {
  if (!value) {
    return '';
  }

  return new Date(value).toISOString().slice(0, 10);
}

function formatDateOnlyForDisplay(value?: string | null) {
  if (!value) {
    return '';
  }

  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function formatDateTimeForInput(value?: Date) {
  if (!value) {
    return '';
  }

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  const hours = String(value.getHours()).padStart(2, '0');
  const minutes = String(value.getMinutes()).padStart(2, '0');

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultFollowUpDate(daysAhead: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  date.setHours(9, 0, 0, 0);
  return date;
}

function getDueDateForFollowUpTiming(timing: FollowUpTimingOption, customDateTime?: string) {
  if (timing === 'CUSTOM') {
    if (!customDateTime) {
      return null;
    }

    const parsedDate = new Date(customDateTime);
    return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
  }

  if (timing === 'THREE_DAYS') {
    return getDefaultFollowUpDate(3);
  }

  if (timing === 'TWO_WEEKS') {
    return getDefaultFollowUpDate(14);
  }

  return getDefaultFollowUpDate(7);
}

function isLegacyStatus(value: string) {
  return legacyStatusOptions.includes(value);
}

function getTimestamp(value?: string | null) {
  if (!value) {
    return null;
  }

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function compareDates(left: string | null | undefined, right: string | null | undefined, direction: 1 | -1) {
  const leftTimestamp = getTimestamp(left);
  const rightTimestamp = getTimestamp(right);

  if (leftTimestamp === null) {
    return rightTimestamp === null ? 0 : 1;
  }

  if (rightTimestamp === null) {
    return -1;
  }

  return (leftTimestamp - rightTimestamp) * direction;
}

function compareNames(left: string, right: string) {
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' });
}

function compareApplications(left: Application, right: Application, sortBy: SortBy) {
  let comparison = 0;

  switch (sortBy) {
    case 'RECENTLY_UPDATED':
      comparison = compareDates(left.updatedAt, right.updatedAt, -1);
      if (comparison === 0) {
        comparison = compareDates(left.createdAt, right.createdAt, -1);
      }
      break;
    case 'NEWEST':
      comparison = compareDates(left.createdAt, right.createdAt, -1);
      break;
    case 'OLDEST':
      comparison = compareDates(left.createdAt, right.createdAt, 1);
      break;
    case 'NAME_ASC':
      comparison = compareNames(left.title, right.title);
      break;
    case 'NAME_DESC':
      comparison = compareNames(right.title, left.title);
      break;
    case 'DEADLINE':
      comparison = compareDates(left.applicationDeadline, right.applicationDeadline, 1);
      break;
  }

  if (comparison !== 0) {
    return comparison;
  }

  return (
    compareNames(left.title, right.title) ||
    compareDates(left.createdAt, right.createdAt, -1) ||
    left.id.localeCompare(right.id)
  );
}

function groupApplications(applications: Application[], groupBy: GroupBy): ApplicationGroup[] {
  if (groupBy === 'NONE') {
    return [{ key: 'all', label: '', applications }];
  }

  const groups = new Map<string, ApplicationGroup>();

  for (const application of applications) {
    let key: string;
    let label: string;

    switch (groupBy) {
      case 'STATUS':
        key = application.status || 'UNKNOWN';
        label = formatEnumLabel(application.status) || 'Unknown status';
        break;
      case 'OPPORTUNITY_TYPE': {
        const opportunityType = normalizeOpportunityTypeForForm(application.opportunityType);
        key = opportunityType;
        label = getOpportunityTypeLabel(opportunityType);
        break;
      }
      case 'COMPANY': {
        const companyName = application.company?.name.trim();
        key = application.company?.id ?? 'NO_COMPANY';
        label = companyName || 'No company';
        break;
      }
    }

    const group = groups.get(key);

    if (group) {
      group.applications.push(application);
    } else {
      groups.set(key, { key, label, applications: [application] });
    }
  }

  return Array.from(groups.values()).sort((left, right) => {
    if (groupBy === 'COMPANY') {
      if (left.key === 'NO_COMPANY') {
        return 1;
      }
      if (right.key === 'NO_COMPANY') {
        return -1;
      }
    }

    return compareNames(left.label, right.label) || left.key.localeCompare(right.key);
  });
}

function ApplicationsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlType = searchParams.get('type');
  const urlStatus = searchParams.get('status');
  const urlOutcome = searchParams.get('outcome');
  const [applications, setApplications] = useState<Application[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [editingApplicationId, setEditingApplicationId] = useState('');
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('SAVED');
  const [opportunityType, setOpportunityType] = useState('JOB');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [outcome, setOutcome] = useState('ACTIVE');
  const [outcomeDate, setOutcomeDate] = useState('');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [employmentArrangement, setEmploymentArrangement] = useState('');
  const [compensationStatus, setCompensationStatus] = useState('');
  const [compensationMin, setCompensationMin] = useState('');
  const [compensationMax, setCompensationMax] = useState('');
  const [compensationCurrency, setCompensationCurrency] = useState('');
  const [compensationPeriod, setCompensationPeriod] = useState('');
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [expectedStartDate, setExpectedStartDate] = useState('');
  const [degreeType, setDegreeType] = useState('');
  const [entryTerm, setEntryTerm] = useState('');
  const [entryYear, setEntryYear] = useState('');
  const [outreachStage, setOutreachStage] = useState('');
  const [usedResumeId, setUsedResumeId] = useState('');
  const [notes, setNotes] = useState('');
  const [creatingReminderForId, setCreatingReminderForId] = useState('');
  const [reminderMessages, setReminderMessages] = useState<Record<string, string>>({});
  const [followUpTimingById, setFollowUpTimingById] = useState<Record<string, FollowUpTimingOption>>({});
  const [followUpCustomDateTimeById, setFollowUpCustomDateTimeById] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [opportunityTypeFilter, setOpportunityTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [groupBy, setGroupBy] = useState<GroupBy>('NONE');
  const [sortBy, setSortBy] = useState<SortBy>('NEWEST');
  const [isFormExpanded, setIsFormExpanded] = useState(false);
  const [focusFormAfterOpen, setFocusFormAfterOpen] = useState(false);
  const formSectionRef = useRef<HTMLElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOpportunityTypeFilter(
      urlType && validOpportunityTypeFilterValues.has(urlType) ? urlType : 'ALL'
    );
    setStatusFilter(urlStatus && statusOptions.includes(urlStatus) ? urlStatus : 'ALL');
    setOutcomeFilter(urlOutcome && outcomeOptions.includes(urlOutcome) ? urlOutcome : 'ALL');
  }, [urlType, urlStatus, urlOutcome]);

  function updateFilterQuery(name: 'type' | 'status' | 'outcome', value: string) {
    const params = new URLSearchParams(searchParams.toString());

    if (value === 'ALL') {
      params.delete(name);
    } else {
      params.set(name, value);
    }

    const nextSearch = params.toString();

    if (nextSearch !== searchParams.toString()) {
      router.replace(nextSearch ? `${pathname}?${nextSearch}` : pathname, { scroll: false });
    }
  }

  async function loadData() {
    setIsLoading(true);
    setLoadError('');

    try {
      const [applicationsResponse, companiesResponse, resumesResponse, remindersResponse] = await Promise.all([
        fetch('/api/applications'),
        fetch('/api/companies'),
        fetch('/api/resumes'),
        fetch('/api/reminders'),
      ]);

      if (!applicationsResponse.ok) {
        throw new Error('Could not load opportunities.');
      }

      if (!companiesResponse.ok) {
        throw new Error('Could not load opportunities.');
      }

      if (!resumesResponse.ok) {
        throw new Error('Could not load opportunities.');
      }

      if (!remindersResponse.ok) {
        throw new Error('Could not load opportunities.');
      }

      const applicationsData = (await applicationsResponse.json()) as { applications: Application[] };
      const companiesData = (await companiesResponse.json()) as { companies: Company[] };
      const resumesData = (await resumesResponse.json()) as { resumes: Resume[] };
      const remindersData = (await remindersResponse.json()) as { reminders: Reminder[] };

      setApplications(applicationsData.applications ?? []);
      setCompanies(companiesData.companies ?? []);
      setResumes(resumesData.resumes ?? []);
      setReminders(remindersData.reminders ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load opportunities.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!isFormExpanded || !focusFormAfterOpen) {
      return;
    }

    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    titleInputRef.current?.focus();
    setFocusFormAfterOpen(false);
  }, [isFormExpanded, focusFormAfterOpen]);

  async function getOrCreateCompanyId(name: string) {
    const normalizedName = name.trim().toLowerCase();
    const existingCompany = companies.find((company) => company.name.trim().toLowerCase() === normalizedName);

    if (existingCompany) {
      return existingCompany.id;
    }

    const response = await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() }),
    });

    if (!response.ok) {
      if (response.status === 409) {
        const refreshResponse = await fetch('/api/companies');
        if (refreshResponse.ok) {
          const refreshData = (await refreshResponse.json()) as { companies: Company[] };
          setCompanies(refreshData.companies ?? []);
          const refreshedCompany = refreshData.companies?.find(
            (company) => company.name.trim().toLowerCase() === normalizedName
          );

          if (refreshedCompany) {
            return refreshedCompany.id;
          }
        }
      }

      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error ?? 'Failed to create company.');
    }

    const data = (await response.json()) as { company: Company };
    setCompanies((currentCompanies) => [...currentCompanies, data.company]);
    return data.company.id;
  }

  function resetForm() {
    setEditingApplicationId('');
    setTitle('');
    setCompanyName('');
    setJobUrl('');
    setDescription('');
    setStatus('SAVED');
    setOpportunityType('JOB');
    setContactName('');
    setContactEmail('');
    setOutcome('ACTIVE');
    setOutcomeDate('');
    setOutcomeNotes('');
    setAppliedDate('');
    setEmploymentArrangement('');
    setCompensationStatus('');
    setCompensationMin('');
    setCompensationMax('');
    setCompensationCurrency('');
    setCompensationPeriod('');
    setApplicationDeadline('');
    setExpectedStartDate('');
    setDegreeType('');
    setEntryTerm('');
    setEntryYear('');
    setOutreachStage('');
    setUsedResumeId('');
    setNotes('');
    setFormError('');
  }

  function startEdit(application: Application) {
    setEditingApplicationId(application.id);
    setTitle(application.title);
    setCompanyName(application.company?.name ?? '');
    setJobUrl(application.jobUrl ?? '');
    setDescription(application.description ?? '');
    setStatus(application.status);
    setOpportunityType(normalizeOpportunityTypeForForm(application.opportunityType));
    setContactName(application.contactName ?? '');
    setContactEmail(application.contactEmail ?? '');
    setOutcome(application.outcome ?? 'ACTIVE');
    setOutcomeDate(formatDateForInput(application.outcomeDate));
    setOutcomeNotes(application.outcomeNotes ?? '');
    setAppliedDate(formatDateForInput(application.appliedDate));
    setEmploymentArrangement(application.employmentArrangement ?? '');
    setCompensationStatus(application.compensationStatus ?? '');
    setCompensationMin(application.compensationMin == null ? '' : String(application.compensationMin));
    setCompensationMax(application.compensationMax == null ? '' : String(application.compensationMax));
    setCompensationCurrency(application.compensationCurrency ?? '');
    setCompensationPeriod(application.compensationPeriod ?? '');
    setApplicationDeadline(formatDateForInput(application.applicationDeadline));
    setExpectedStartDate(formatDateForInput(application.expectedStartDate));
    setDegreeType(application.degreeType ?? '');
    setEntryTerm(application.entryTerm ?? '');
    setEntryYear(application.entryYear == null ? '' : String(application.entryYear));
    setOutreachStage(application.outreachStage ?? '');
    setUsedResumeId(application.usedResumeId ?? application.usedResume?.id ?? '');
    setNotes(application.notes ?? '');
    setFormError('');
    setIsFormExpanded(true);
    setFocusFormAfterOpen(true);
  }

  function cancelEdit() {
    resetForm();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      let companyId: string | null | undefined;

      if (companyName.trim()) {
        companyId = await getOrCreateCompanyId(companyName);
      } else if (editingApplicationId) {
        companyId = null;
      }

      const isEditing = Boolean(editingApplicationId);
      const response = await fetch(isEditing ? `/api/applications/${editingApplicationId}` : '/api/applications', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          companyId,
          jobUrl,
          description,
          status,
          opportunityType,
          contactName,
          contactEmail,
          outcome,
          outcomeDate: outcomeDate ? new Date(outcomeDate).toISOString() : undefined,
          outcomeNotes,
          appliedDate: appliedDate ? new Date(appliedDate).toISOString() : undefined,
          employmentArrangement: employmentArrangement || null,
          compensationStatus: compensationStatus || null,
          compensationMin: compensationMin || null,
          compensationMax: compensationMax || null,
          compensationCurrency: compensationCurrency || null,
          compensationPeriod: compensationPeriod || null,
          applicationDeadline: applicationDeadline ? new Date(applicationDeadline).toISOString() : null,
          expectedStartDate: expectedStartDate ? new Date(expectedStartDate).toISOString() : null,
          degreeType: isGraduateOpportunityType(opportunityType) ? degreeType || null : null,
          entryTerm: isGraduateOpportunityType(opportunityType) ? entryTerm || null : null,
          entryYear: isGraduateOpportunityType(opportunityType) && entryYear ? Number(entryYear) : null,
          outreachStage: opportunityType === 'GRADUATE_PROFESSOR_OUTREACH' ? outreachStage || null : null,
          usedResumeId: usedResumeId || null,
          notes,
        }),
      });

      if (!response.ok) {
        throw new Error('Could not save opportunity.');
      }

      resetForm();
      setIsFormExpanded(false);
      setFocusFormAfterOpen(false);

      await loadData();
      setSuccessMessage(isEditing ? 'Opportunity updated.' : 'Opportunity created.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save opportunity.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteApplication(applicationId: string) {
    const confirmed = window.confirm('Delete this application?');

    if (!confirmed) {
      return;
    }

    setLoadError('');
    setSuccessMessage('');

    try {
      const response = await fetch(`/api/applications/${applicationId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Could not delete opportunity.');
      }

      if (editingApplicationId === applicationId) {
        resetForm();
      }

      await loadData();
      setSuccessMessage('Opportunity deleted.');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not delete opportunity.');
    }
  }

  function getSelectedFollowUpTiming(applicationId: string) {
    return followUpTimingById[applicationId] ?? 'ONE_WEEK';
  }

  function getSelectedFollowUpCustomDateTime(applicationId: string) {
    if (followUpCustomDateTimeById[applicationId]) {
      return followUpCustomDateTimeById[applicationId];
    }

    return formatDateTimeForInput(getDefaultFollowUpDate(7));
  }

  async function addFollowUpReminder(application: Application) {
    setReminderMessages((currentMessages) => {
      const nextMessages = { ...currentMessages };
      delete nextMessages[application.id];
      return nextMessages;
    });
    setCreatingReminderForId(application.id);

    try {
      const selectedTiming = getSelectedFollowUpTiming(application.id);
      const dueDate = getDueDateForFollowUpTiming(
        selectedTiming,
        selectedTiming === 'CUSTOM' ? getSelectedFollowUpCustomDateTime(application.id) : undefined
      );

      if (!dueDate) {
        throw new Error('Could not create follow-up reminder.');
      }

      const response = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Follow up about ${application.title}`,
          dueDate: dueDate.toISOString(),
          status: 'PENDING',
          applicationId: application.id,
        }),
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error('Could not create follow-up reminder.');
      }

      setReminderMessages((currentMessages) => ({
        ...currentMessages,
        [application.id]: 'Follow-up reminder created.',
      }));
      setSuccessMessage('Follow-up reminder created.');
    } catch (error) {
      setReminderMessages((currentMessages) => ({
        ...currentMessages,
        [application.id]: error instanceof Error ? error.message : 'Could not create follow-up reminder.',
      }));
    } finally {
      setCreatingReminderForId('');
    }
  }

  function clearFilters() {
    setSearchQuery('');
    setOpportunityTypeFilter('ALL');
    setStatusFilter('ALL');
    setOutcomeFilter('ALL');

    const params = new URLSearchParams(searchParams.toString());
    params.delete('type');
    params.delete('status');
    params.delete('outcome');

    const nextSearch = params.toString();
    if (nextSearch !== searchParams.toString()) {
      router.replace(nextSearch ? `${pathname}?${nextSearch}` : pathname, { scroll: false });
    }
  }

  function matchesSearch(application: Application, query: string) {
    if (!query) {
      return true;
    }

    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return true;
    }

    const fields = [application.title, application.company?.name, application.contactName, application.contactEmail]
      .filter((value): value is string => Boolean(value))
      .map((value) => value.toLowerCase());

    return fields.some((value) => value.includes(normalizedQuery));
  }

  function matchesOpportunityType(application: Application) {
    if (opportunityTypeFilter === 'ALL') {
      return true;
    }

    if (opportunityTypeFilter === 'RESEARCH_LAB') {
      return application.opportunityType === 'RESEARCH' || application.opportunityType === 'LAB';
    }

    return application.opportunityType === opportunityTypeFilter;
  }

  function matchesStatus(application: Application) {
    if (statusFilter === 'ALL') {
      return true;
    }

    return application.status === statusFilter;
  }

  function matchesOutcome(application: Application) {
    if (outcomeFilter === 'ALL') {
      return true;
    }

    return (application.outcome ?? 'ACTIVE') === outcomeFilter;
  }

  const filteredApplications = applications.filter(
    (application) =>
      matchesSearch(application, searchQuery) &&
      matchesOpportunityType(application) &&
      matchesStatus(application) &&
      matchesOutcome(application)
  );

  const sortedApplications = [...filteredApplications].sort((left, right) => compareApplications(left, right, sortBy));
  const activeApplications = sortedApplications.filter(isActiveOpportunity);
  const archivedApplications = sortedApplications.filter((application) => !isActiveOpportunity(application));
  const activeApplicationGroups = groupApplications(activeApplications, groupBy);
  const archivedApplicationGroups = groupApplications(archivedApplications, groupBy);
  const displayedOpportunityTypeFilter =
    opportunityTypeFilter === 'RESEARCH' || opportunityTypeFilter === 'LAB'
      ? 'RESEARCH_LAB'
      : opportunityTypeFilter;

  function renderApplicationCardGroups(groups: ApplicationGroup[]) {
    return groups.map((group) => (
      <div key={group.key}>
        {groupBy !== 'NONE' ? (
          <h4 className="mb-2 mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {group.label} <span className="font-normal normal-case">({group.applications.length})</span>
          </h4>
        ) : null}
        <div className="space-y-3">
          {group.applications.map(renderOpportunityCard)}
        </div>
      </div>
    ));
  }

  function renderApplicationTableGroups(groups: ApplicationGroup[], allowFollowUp: boolean) {
    return groups.map((group) => (
      <Fragment key={group.key}>
        {groupBy !== 'NONE' ? (
          <tr className="bg-slate-50 dark:bg-slate-800/70">
            <th
              colSpan={8}
              scope="rowgroup"
              className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
            >
              {group.label} ({group.applications.length})
            </th>
          </tr>
        ) : null}
        {group.applications.map((application) => renderOpportunityTable(application, { allowFollowUp }))}
      </Fragment>
    ));
  }

  const pendingRemindersByApplication = reminders
    .filter((reminder) => reminder.status === 'PENDING' && reminder.application?.id)
    .reduce<Record<string, Reminder[]>>((accumulator, reminder) => {
      const applicationId = reminder.application?.id;

      if (!applicationId) {
        return accumulator;
      }

      if (!accumulator[applicationId]) {
        accumulator[applicationId] = [];
      }

      accumulator[applicationId].push(reminder);
      return accumulator;
    }, {});

  function getNextPendingReminder(applicationId: string) {
    const reminderList = pendingRemindersByApplication[applicationId];

    if (!reminderList || reminderList.length === 0) {
      return null;
    }

    return [...reminderList].sort((left, right) => new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime())[0] ?? null;
  }

  function getNextReminderLabel(applicationId: string) {
    const nextReminder = getNextPendingReminder(applicationId);

    if (!nextReminder) {
      return '—';
    }

    const dueDate = new Date(nextReminder.dueDate);

    if (Number.isNaN(dueDate.getTime())) {
      return '—';
    }

    const timing = getReminderTiming(nextReminder.status, nextReminder.dueDate, new Date());

    if (timing === 'OVERDUE') {
      return 'Overdue';
    }

    if (timing === 'DUE_TODAY') {
      return 'Due today';
    }

    return dueDate.toLocaleDateString();
  }

  function openNewOpportunityForm() {
    resetForm();
    setIsFormExpanded(true);
    setFocusFormAfterOpen(true);
  }

  function renderOpportunityCard(application: Application) {
    const celebrationMessage = getCelebrationMessage(application);

    return (
      <article key={application.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700 dark:bg-slate-900/50">
        {celebrationMessage ? (
          <p className="mb-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{celebrationMessage}</p>
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-medium text-slate-900 dark:text-slate-100">{application.title}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {application.company?.name ?? 'No company'} · {application.status}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {getOpportunityTypeLabel(application.opportunityType)}
              </span>
              {isFinalOutcome(application.outcome) ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  {application.outcome}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => startEdit(application)}
              className="rounded-md border border-slate-300 px-3 py-1 text-sm text-slate-700 dark:border-slate-600 dark:text-slate-200"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => deleteApplication(application.id)}
              className="rounded-md border border-red-200 px-3 py-1 text-sm text-red-700 dark:border-red-800 dark:text-red-300"
            >
              Delete
            </button>
            {isActiveOpportunity(application) ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={getSelectedFollowUpTiming(application.id)}
                  onChange={(event) =>
                    setFollowUpTimingById((current) => ({
                      ...current,
                      [application.id]: event.target.value as FollowUpTimingOption,
                    }))
                  }
                  className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="THREE_DAYS">Remind me in 3 days</option>
                  <option value="ONE_WEEK">Remind me in 1 week</option>
                  <option value="TWO_WEEKS">Remind me in 2 weeks</option>
                  <option value="CUSTOM">Custom date/time</option>
                </select>

                {getSelectedFollowUpTiming(application.id) === 'CUSTOM' ? (
                  <input
                    type="datetime-local"
                    value={getSelectedFollowUpCustomDateTime(application.id)}
                    onChange={(event) =>
                      setFollowUpCustomDateTimeById((current) => ({
                        ...current,
                        [application.id]: event.target.value,
                      }))
                    }
                    className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                  />
                ) : null}

                <button
                  type="button"
                  onClick={() => addFollowUpReminder(application)}
                  disabled={creatingReminderForId === application.id}
                  className="rounded-md border border-sky-300 px-3 py-1 text-sm text-sky-700 disabled:cursor-not-allowed disabled:opacity-70 dark:border-sky-700 dark:text-sky-300"
                >
                  {creatingReminderForId === application.id ? 'Adding...' : 'Add follow-up reminder'}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {reminderMessages[application.id] ? (
          <FeedbackMessage
            variant={reminderMessages[application.id] === 'Follow-up reminder created.' ? 'success' : 'error'}
            message={reminderMessages[application.id]}
            onDismiss={() =>
              setReminderMessages((currentMessages) => {
                const nextMessages = { ...currentMessages };
                delete nextMessages[application.id];
                return nextMessages;
              })
            }
            autoDismissMs={reminderMessages[application.id] === 'Follow-up reminder created.' ? 5000 : undefined}
            className="mt-2"
          />
        ) : null}

        <dl className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
          {application.contactName ? (
            <div>
              <dt className="sr-only">Contact name</dt>
              <dd>Contact: {application.contactName}</dd>
            </div>
          ) : null}
          {application.contactEmail ? (
            <div>
              <dt className="sr-only">Contact email</dt>
              <dd>
                <a className="text-slate-900 underline dark:text-slate-100" href={`mailto:${application.contactEmail}`}>
                  {application.contactEmail}
                </a>
              </dd>
            </div>
          ) : null}
          {application.jobUrl ? (
            <div>
              <dt className="sr-only">Job URL</dt>
              <dd>
                <a className="text-slate-900 underline dark:text-slate-100" href={application.jobUrl} target="_blank" rel="noreferrer">
                  View job posting
                </a>
              </dd>
            </div>
          ) : null}
          {application.appliedDate ? (
            <div>
              <dt className="sr-only">Applied date</dt>
              <dd>Applied: {new Date(application.appliedDate).toLocaleDateString()}</dd>
            </div>
          ) : null}
          {application.employmentArrangement ? (
            <div>
              <dt className="sr-only">Employment arrangement</dt>
              <dd>Arrangement: {formatEnumLabel(application.employmentArrangement)}</dd>
            </div>
          ) : null}
          {formatCompensation(application) ? (
            <div>
              <dt className="sr-only">Compensation</dt>
              <dd>Compensation: {formatCompensation(application)}</dd>
            </div>
          ) : null}
          {application.applicationDeadline ? (
            <div>
              <dt className="sr-only">Application deadline</dt>
              <dd>Deadline: {formatDateOnlyForDisplay(application.applicationDeadline)}</dd>
            </div>
          ) : null}
          {application.expectedStartDate ? (
            <div>
              <dt className="sr-only">Expected start date</dt>
              <dd>Expected start: {formatDateOnlyForDisplay(application.expectedStartDate)}</dd>
            </div>
          ) : null}
          {application.degreeType || application.entryTerm || application.entryYear ? (
            <div>
              <dt className="sr-only">Graduate program details</dt>
              <dd>
                Program: {[
                  application.degreeType === 'PHD' ? 'PhD' : application.degreeType,
                  application.entryTerm ? formatEnumLabel(application.entryTerm) : '',
                  application.entryYear,
                ].filter(Boolean).join(' · ')}
              </dd>
            </div>
          ) : null}
          {application.outreachStage ? (
            <div>
              <dt className="sr-only">Outreach stage</dt>
              <dd>Outreach: {graduateOutreachStages.find((stage) => stage.value === application.outreachStage)?.label ?? formatEnumLabel(application.outreachStage)}</dd>
            </div>
          ) : null}
          {application.outcomeDate ? (
            <div>
              <dt className="sr-only">Outcome date</dt>
              <dd>Outcome: {new Date(application.outcomeDate).toLocaleDateString()}</dd>
            </div>
          ) : null}
          {application.description ? (
            <div>
              <dt className="sr-only">Description</dt>
              <dd>{application.description}</dd>
            </div>
          ) : null}
          {application.notes ? (
            <div>
              <dt className="sr-only">Notes</dt>
              <dd>{application.notes}</dd>
            </div>
          ) : null}
          {application.outcomeNotes ? (
            <div>
              <dt className="sr-only">Outcome notes</dt>
              <dd>{application.outcomeNotes}</dd>
            </div>
          ) : null}
          {application.usedResume ? (
            <div>
              <dt className="sr-only">Resume used</dt>
              <dd>Resume/CV used: {application.usedResume.title}</dd>
            </div>
          ) : null}
        </dl>

      </article>
    );
  }

  function renderOpportunityTable(application: Application, options: { allowFollowUp: boolean }) {
    return (
      <tr key={application.id} className="border-t border-slate-200 dark:border-slate-700">
        <td className="px-3 py-3 align-top">
          <p className="font-medium text-slate-900 dark:text-slate-100">{application.title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{application.company?.name ?? 'No company'}</p>
          <div className="mt-1 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
            {application.degreeType || application.entryTerm || application.entryYear ? (
              <p>
                {[
                  application.degreeType === 'PHD' ? 'PhD' : application.degreeType,
                  application.entryTerm ? formatEnumLabel(application.entryTerm) : '',
                  application.entryYear,
                ].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            {application.outreachStage ? (
              <p>Outreach: {graduateOutreachStages.find((stage) => stage.value === application.outreachStage)?.label ?? formatEnumLabel(application.outreachStage)}</p>
            ) : null}
            {application.employmentArrangement ? <p>{formatEnumLabel(application.employmentArrangement)}</p> : null}
            {formatCompensation(application) ? <p>{formatCompensation(application)}</p> : null}
            {application.applicationDeadline ? <p>Deadline: {formatDateOnlyForDisplay(application.applicationDeadline)}</p> : null}
            {application.expectedStartDate ? <p>Expected start: {formatDateOnlyForDisplay(application.expectedStartDate)}</p> : null}
          </div>
          {application.jobUrl ? (
            <a
              className="mt-1 inline-flex text-xs text-slate-700 underline dark:text-slate-300"
              href={application.jobUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open link
            </a>
          ) : null}
        </td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">{getOpportunityTypeLabel(application.opportunityType)}</td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">{application.status}</td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">{application.outcome ?? 'ACTIVE'}</td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          {application.appliedDate ? new Date(application.appliedDate).toLocaleDateString() : '—'}
        </td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          {application.usedResume?.title ?? '—'}
        </td>
        <td className="px-3 py-3 align-top text-sm text-slate-700 dark:text-slate-200">{getNextReminderLabel(application.id)}</td>
        <td className="px-3 py-3 align-top">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => startEdit(application)}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200"
            >
              Edit
            </button>
            {options.allowFollowUp ? (
              <button
                type="button"
                onClick={() => addFollowUpReminder(application)}
                disabled={creatingReminderForId === application.id}
                className="rounded-md border border-sky-300 px-2.5 py-1 text-xs font-medium text-sky-700 disabled:cursor-not-allowed disabled:opacity-70 dark:border-sky-700 dark:text-sky-300"
              >
                {creatingReminderForId === application.id ? 'Adding...' : 'Add follow-up'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => deleteApplication(application.id)}
              className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 dark:border-red-800 dark:text-red-300"
            >
              Delete
            </button>
          </div>
          {reminderMessages[application.id] ? (
            <FeedbackMessage
              variant={reminderMessages[application.id] === 'Follow-up reminder created.' ? 'success' : 'error'}
              message={reminderMessages[application.id]}
              onDismiss={() =>
                setReminderMessages((currentMessages) => {
                  const nextMessages = { ...currentMessages };
                  delete nextMessages[application.id];
                  return nextMessages;
                })
              }
              autoDismissMs={reminderMessages[application.id] === 'Follow-up reminder created.' ? 5000 : undefined}
              className="mt-2"
            />
          ) : null}
        </td>
      </tr>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-screen-2xl px-6 py-10">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Opportunities</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Track applications, outreach, and follow-ups in one place.</p>
        </header>

        {successMessage ? (
          <FeedbackMessage
            variant="success"
            message={successMessage}
            onDismiss={() => setSuccessMessage('')}
            autoDismissMs={5000}
            className="mb-6"
          />
        ) : null}

        <div className="space-y-6">
          {isFormExpanded ? (
          <section ref={formSectionRef} className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {editingApplicationId ? 'Edit opportunity' : 'New opportunity'}
            </h2>

            <form
              className="mt-4 min-w-0 space-y-4 [&_input]:min-w-0 [&_select]:min-w-0 [&_textarea]:min-w-0 dark:[&_label]:text-slate-200 dark:[&_input]:border-slate-600 dark:[&_input]:bg-slate-800 dark:[&_input]:text-slate-100 dark:[&_select]:border-slate-600 dark:[&_select]:bg-slate-800 dark:[&_select]:text-slate-100 dark:[&_textarea]:border-slate-600 dark:[&_textarea]:bg-slate-800 dark:[&_textarea]:text-slate-100"
              onSubmit={handleSubmit}
            >
              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="opportunityType">
                    Opportunity type
                  </label>
                  <select
                    id="opportunityType"
                    value={opportunityType}
                    onChange={(event) => setOpportunityType(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {opportunityTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="contactName">
                    Contact name
                  </label>
                  <input
                    id="contactName"
                    value={contactName}
                    onChange={(event) => setContactName(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="title">
                    Opportunity Title
                  </label>
                  <input
                    id="title"
                    ref={titleInputRef}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="companyName">
                    Company / School / Organization
                  </label>
                  <input
                    id="companyName"
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="jobUrl">
                    Opportunity URL
                  </label>
                  <input
                    id="jobUrl"
                    type="url"
                    value={jobUrl}
                    onChange={(event) => setJobUrl(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="status">
                    Status
                  </label>
                  <select
                    id="status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {statusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    {isLegacyStatus(status) ? (
                      <option value={status}>{`${status} (Legacy)`}</option>
                    ) : null}
                  </select>
                  {status === 'SAVED' ? (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Available to apply to, but not submitted yet.</p>
                  ) : status === 'INTERESTED' ? (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Interested, but unable to apply yet.</p>
                  ) : null}
                </div>
              </div>

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="contactEmail">
                    Contact email
                  </label>
                  <input
                    id="contactEmail"
                    type="email"
                    value={contactEmail}
                    onChange={(event) => setContactEmail(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="outcome">
                    Outcome
                  </label>
                  <select
                    id="outcome"
                    value={outcome}
                    onChange={(event) => setOutcome(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {outcomeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="outcomeDate">
                    Outcome date
                  </label>
                  <input
                    id="outcomeDate"
                    type="date"
                    value={outcomeDate}
                    onChange={(event) => setOutcomeDate(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="appliedDate">
                    Applied date
                  </label>
                  <input
                    id="appliedDate"
                    type="date"
                    value={appliedDate}
                    onChange={(event) => setAppliedDate(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div />
              </div>

              <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <legend className="px-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Employment and timing</legend>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="employmentArrangement">
                      Employment arrangement
                    </label>
                    <select
                      id="employmentArrangement"
                      value={employmentArrangement}
                      onChange={(event) => setEmploymentArrangement(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Not specified</option>
                      {employmentArrangementOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="applicationDeadline">
                      Application deadline
                    </label>
                    <input
                      id="applicationDeadline"
                      type="date"
                      value={applicationDeadline}
                      onChange={(event) => setApplicationDeadline(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="expectedStartDate">
                      Expected start date
                    </label>
                    <input
                      id="expectedStartDate"
                      type="date"
                      value={expectedStartDate}
                      onChange={(event) => setExpectedStartDate(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="compensationStatus">
                      Compensation
                    </label>
                    <select
                      id="compensationStatus"
                      value={compensationStatus}
                      onChange={(event) => {
                        const nextStatus = event.target.value;
                        setCompensationStatus(nextStatus);
                        if (nextStatus !== 'PAID') {
                          setCompensationMin('');
                          setCompensationMax('');
                          setCompensationCurrency('');
                          setCompensationPeriod('');
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Not specified</option>
                      <option value="PAID">Paid</option>
                      <option value="UNPAID">Unpaid</option>
                      <option value="UNKNOWN">Unknown</option>
                    </select>
                  </div>
                </div>
                {compensationStatus === 'PAID' || compensationMin || compensationMax || compensationCurrency || compensationPeriod ? (
                  <div className="grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="compensationMin">Minimum</label>
                      <input
                        id="compensationMin"
                        type="number"
                        min="0"
                        step="0.01"
                        value={compensationMin}
                        onChange={(event) => setCompensationMin(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="compensationMax">Maximum</label>
                      <input
                        id="compensationMax"
                        type="number"
                        min="0"
                        step="0.01"
                        value={compensationMax}
                        onChange={(event) => setCompensationMax(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="compensationCurrency">Currency</label>
                      <input
                        id="compensationCurrency"
                        value={compensationCurrency}
                        maxLength={3}
                        placeholder="USD"
                        onChange={(event) => setCompensationCurrency(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="compensationPeriod">Pay period</label>
                      <select
                        id="compensationPeriod"
                        value={compensationPeriod}
                        onChange={(event) => setCompensationPeriod(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Not specified</option>
                        {compensationPeriodOptions.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : null}
              </fieldset>

              {isGraduateOpportunityType(opportunityType) ? (
                <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <legend className="px-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Graduate program details</legend>
                  <div className="grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="degreeType">Degree type</label>
                      <select
                        id="degreeType"
                        value={degreeType}
                        onChange={(event) => setDegreeType(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Not specified</option>
                        <option value="MS">MS</option>
                        <option value="PHD">PhD</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="entryTerm">Entry term</label>
                      <select
                        id="entryTerm"
                        value={entryTerm}
                        onChange={(event) => setEntryTerm(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Not specified</option>
                        <option value="SPRING">Spring</option>
                        <option value="SUMMER">Summer</option>
                        <option value="FALL">Fall</option>
                        <option value="WINTER">Winter</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="entryYear">Entry year</label>
                      <input
                        id="entryYear"
                        type="number"
                        min="1900"
                        max="2100"
                        step="1"
                        value={entryYear}
                        onChange={(event) => setEntryYear(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  {opportunityType === 'GRADUATE_PROFESSOR_OUTREACH' ? (
                    <div className="max-w-md">
                      <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="outreachStage">Outreach stage</label>
                      <select
                        id="outreachStage"
                        value={outreachStage}
                        onChange={(event) => setOutreachStage(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Not specified</option>
                        {graduateOutreachStages.map((stage) => (
                          <option key={stage.value} value={stage.value}>{stage.label}</option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </fieldset>
              ) : null}

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="usedResumeId">
                  Resume/CV used (optional)
                </label>
                <select
                  id="usedResumeId"
                  value={usedResumeId}
                  onChange={(event) => setUsedResumeId(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No resume selected</option>
                  {resumes.map((resume) => (
                    <option key={resume.id} value={resume.id}>
                      {resume.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="description">
                  Description
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="notes">
                  Notes
                </label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="outcomeNotes">
                  Outcome notes
                </label>
                <textarea
                  id="outcomeNotes"
                  value={outcomeNotes}
                  onChange={(event) => setOutcomeNotes(event.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {formError ? (
                <FeedbackMessage
                  variant="error"
                  title="Could not save opportunity."
                  message={formError}
                  onDismiss={() => setFormError('')}
                />
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (editingApplicationId ? 'Saving...' : 'Creating...') : editingApplicationId ? 'Save changes' : 'Create application'}
              </button>
              {editingApplicationId ? (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="ml-3 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200"
                >
                  Cancel edit
                </button>
              ) : null}
            </form>
          </section>
          ) : null}

          <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Your opportunities</h2>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {!isFormExpanded ? (
                  <button
                    type="button"
                    onClick={openNewOpportunityForm}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    New opportunity
                  </button>
                ) : !editingApplicationId ? (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setIsFormExpanded(false);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Close form
                  </button>
                ) : null}
                <div className="inline-flex rounded-lg border border-slate-300 p-1 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setViewMode('card')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === 'card'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === 'table'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    Table
                  </button>
                </div>

                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {filteredApplications.length} shown / {applications.length} total
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="searchOpportunities">
                    Search
                  </label>
                  <input
                    id="searchOpportunities"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search by title, company, contact name, or email"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="filterOpportunityType">
                    Opportunity type
                  </label>
                  <select
                    id="filterOpportunityType"
                    value={displayedOpportunityTypeFilter}
                    onChange={(event) => {
                      setOpportunityTypeFilter(event.target.value);
                      updateFilterQuery('type', event.target.value);
                    }}
                    aria-describedby={
                      opportunityTypeFilter === 'RESEARCH' || opportunityTypeFilter === 'LAB'
                        ? 'filterOpportunityTypeHint'
                        : undefined
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="ALL">All types</option>
                    {opportunityTypeFilterOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {opportunityTypeFilter === 'RESEARCH' || opportunityTypeFilter === 'LAB' ? (
                    <p id="filterOpportunityTypeHint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      This direct link shows only {opportunityTypeFilter === 'RESEARCH' ? 'Research' : 'Lab'} records.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setOpportunityTypeFilter('RESEARCH_LAB');
                          updateFilterQuery('type', 'RESEARCH_LAB');
                        }}
                        className="font-medium underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        Show both
                      </button>
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="filterStatus">
                    Status
                  </label>
                  <select
                    id="filterStatus"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      updateFilterQuery('status', event.target.value);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="ALL">All statuses</option>
                    {statusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="filterOutcome">
                    Outcome
                  </label>
                  <select
                    id="filterOutcome"
                    value={outcomeFilter}
                    onChange={(event) => {
                      setOutcomeFilter(event.target.value);
                      updateFilterQuery('outcome', event.target.value);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="ALL">All outcomes</option>
                    {outcomeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="groupApplications">
                    Group by
                  </label>
                  <select
                    id="groupApplications"
                    value={groupBy}
                    onChange={(event) => setGroupBy(event.target.value as GroupBy)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {groupByOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200" htmlFor="sortApplications">
                    Sort by
                  </label>
                  <select
                    id="sortApplications"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SortBy)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {sortByOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            </div>

            {isLoading ? <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Loading opportunities...</p> : null}
            {loadError ? (
              <FeedbackMessage
                variant="error"
                title="Could not load opportunities."
                message={loadError}
                onDismiss={() => setLoadError('')}
                className="mt-4"
              />
            ) : null}

            {!isLoading && !loadError && applications.length === 0 ? (
              <EmptyState
                title="No opportunities yet"
                description="Create your first opportunity to start tracking applications and outreach."
                className="mt-4 p-6"
              />
            ) : null}

            {!isLoading && !loadError && applications.length > 0 && filteredApplications.length === 0 ? (
              <EmptyState
                title="No matches found"
                description="No opportunities match your current search or filters."
                className="mt-4 p-6"
              />
            ) : null}

            <div className="mt-4 space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Active / Ongoing</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Opportunities where outcome is ACTIVE.
                </p>
                {activeApplications.length === 0 ? (
                  <EmptyState
                    title="No active opportunities"
                    description="Active opportunities will appear here when outcome is ACTIVE."
                    className="mt-3 p-6"
                  />
                ) : viewMode === 'card' ? (
                  <div className="mt-3 space-y-3">{renderApplicationCardGroups(activeApplicationGroups)}</div>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="min-w-[980px] w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70">
                        <tr>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Opportunity</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Type</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Status</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Outcome</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Applied</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Resume/CV</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Next reminder</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-slate-900">
                        {renderApplicationTableGroups(activeApplicationGroups, true)}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Archive / Final outcomes</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Outcomes: ACCEPTED, REJECTED, NO_RESPONSE, WITHDRAWN, ARCHIVED.
                </p>
                {archivedApplications.length === 0 ? (
                  <EmptyState
                    title="No archived or final opportunities"
                    description="Archived and final-outcome opportunities will appear here."
                    className="mt-3 p-6"
                  />
                ) : viewMode === 'card' ? (
                  <div className="mt-3 space-y-3">{renderApplicationCardGroups(archivedApplicationGroups)}</div>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table className="min-w-[980px] w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70">
                        <tr>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Opportunity</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Type</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Status</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Outcome</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Applied</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Resume/CV</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Next reminder</th>
                          <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-slate-900">
                        {renderApplicationTableGroups(archivedApplicationGroups, false)}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600 dark:text-slate-300">Loading opportunities...</p>}>
      <ApplicationsPageContent />
    </Suspense>
  );
}
