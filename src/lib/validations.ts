import {
  ApplicationStatus,
  CompensationPeriod,
  CompensationStatus,
  EmploymentArrangement,
  GraduateDegreeType,
  GraduateEntryTerm,
  GraduateOutreachStage,
  OpportunityOutcome,
  OpportunityType,
  ReminderStatus,
  WeeklyGoalType,
} from '@prisma/client';
import { z } from 'zod';

const optionalEmptyString = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }

  return value;
}, z.string().trim().min(1).optional());

const optionalUrlString = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }

  return value;
}, z.string().trim().url().optional());

const optionalEmailString = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }

  return value;
}, z.string().trim().email().optional());

const optionalDateInput = z.preprocess((value) => {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return undefined;
  }

  return value;
}, z.union([z.string().datetime(), z.date()]).optional());

const emptyStringToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

const nullableDateOnlyInput = z.preprocess(
  (value) => (value == null ? null : emptyStringToNull(value)),
  z
    .union([
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
      }, 'Invalid date'),
      z.string().datetime(),
      z.date(),
    ])
    .nullable()
    .optional()
);

const optionalNullableCompensationAmount = z.preprocess(
  emptyStringToNull,
  z
    .union([
      z
        .number()
        .finite()
        .nonnegative()
        .max(9999999999.99)
        .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, 'Use no more than 2 decimal places.'),
      z.string().trim().regex(/^\d{1,10}(?:\.\d{1,2})?$/, 'Enter a valid non-negative amount.'),
    ])
    .nullable()
    .optional()
);

const optionalNullableCurrency = z.preprocess(
  emptyStringToNull,
  z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code.').nullable().optional()
);

const nullableEntryYear = z.preprocess(
  emptyStringToNull,
  z
    .union([z.number().int(), z.string().regex(/^\d{4}$/).transform(Number)])
    .pipe(z.number().int().min(1900, 'Enter a year from 1900 to 2100.').max(2100, 'Enter a year from 1900 to 2100.'))
    .nullable()
    .optional()
);

const optionalDateTimeString = z.preprocess((value) => {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return undefined;
  }

  return value;
}, z.string().datetime().optional());

const resumeFileMimeTypeSchema = z.enum([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

const optionalResumeFileMimeType = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }

  return value;
}, resumeFileMimeTypeSchema.optional());

const optionalResumeFileSizeBytes = z.preprocess((value) => {
  if (value == null || value === '') {
    return undefined;
  }

  return value;
}, z.coerce.number().int().positive().max(5 * 1024 * 1024).optional());

const applicationFieldsSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  companyId: optionalEmptyString,
  usedResumeId: optionalEmptyString,
  jobUrl: optionalUrlString,
  description: z.string().trim().optional(),
  status: z.nativeEnum(ApplicationStatus).default(ApplicationStatus.SAVED),
  opportunityType: z.nativeEnum(OpportunityType).default(OpportunityType.JOB),
  contactName: z.string().trim().optional(),
  contactEmail: optionalEmailString,
  outcome: z.nativeEnum(OpportunityOutcome).default(OpportunityOutcome.ACTIVE),
  outcomeDate: optionalDateInput,
  outcomeNotes: z.string().trim().optional(),
  appliedDate: optionalDateInput,
  employmentArrangement: z.preprocess(
    emptyStringToNull,
    z.nativeEnum(EmploymentArrangement).nullable().optional()
  ),
  compensationStatus: z.preprocess(emptyStringToNull, z.nativeEnum(CompensationStatus).nullable().optional()),
  compensationMin: optionalNullableCompensationAmount,
  compensationMax: optionalNullableCompensationAmount,
  compensationCurrency: optionalNullableCurrency,
  compensationPeriod: z.preprocess(emptyStringToNull, z.nativeEnum(CompensationPeriod).nullable().optional()),
  applicationDeadline: nullableDateOnlyInput,
  expectedStartDate: nullableDateOnlyInput,
  degreeType: z.preprocess(emptyStringToNull, z.nativeEnum(GraduateDegreeType).nullable().optional()),
  entryTerm: z.preprocess(emptyStringToNull, z.nativeEnum(GraduateEntryTerm).nullable().optional()),
  entryYear: nullableEntryYear,
  outreachStage: z.preprocess(emptyStringToNull, z.nativeEnum(GraduateOutreachStage).nullable().optional()),
  notes: z.string().trim().optional(),
});

function validateCompensationRange(
  data: {
    compensationMin?: number | string | null;
    compensationMax?: number | string | null;
    opportunityType?: OpportunityType;
    outreachStage?: GraduateOutreachStage | null;
  },
  context: z.RefinementCtx
) {
  if (
    data.compensationMin != null &&
    data.compensationMax != null &&
    Number(data.compensationMin) > Number(data.compensationMax)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['compensationMax'],
      message: 'Maximum compensation must be greater than or equal to minimum compensation.',
    });
  }

  if (
    data.outreachStage != null &&
    data.opportunityType !== undefined &&
    data.opportunityType !== OpportunityType.GRADUATE_PROFESSOR_OUTREACH
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['outreachStage'],
      message: 'Outreach stage is only available for graduate professor outreach opportunities.',
    });
  }
}

export const createApplicationSchema = applicationFieldsSchema.superRefine(validateCompensationRange);
export const updateApplicationSchema = applicationFieldsSchema.partial().superRefine(validateCompensationRange);

export const createResumeSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').default('Untitled Resume'),
  content: z.string().trim().min(1, 'Resume content is required'),
  isDefault: z.boolean().default(false),
  fileUrl: optionalUrlString,
  filePathname: optionalEmptyString,
  fileName: optionalEmptyString,
  fileMimeType: optionalResumeFileMimeType,
  fileSizeBytes: optionalResumeFileSizeBytes,
  uploadedAt: optionalDateTimeString,
});

export const updateResumeSchema = createResumeSchema.partial();

export const createCompanySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required'),
  website: optionalUrlString,
  location: z.string().trim().optional(),
});

export const updateCompanySchema = createCompanySchema.partial();

export const createReminderSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  dueDate: z.union([z.string().datetime(), z.date()]),
  status: z.nativeEnum(ReminderStatus).default(ReminderStatus.PENDING),
  notes: z.string().trim().optional(),
  applicationId: optionalEmptyString,
});

export const updateReminderSchema = createReminderSchema.partial();

export const createAiInsightRequestSchema = z.object({
  resumeId: z.string().trim().min(1, 'Resume is required'),
});

export const weeklyGoalInputSchema = z.object({
  goalType: z.nativeEnum(WeeklyGoalType),
  targetCount: z.coerce.number().int().min(1, 'Target count must be at least 1').max(99, 'Target count must be 99 or less'),
});

export const weeklyGoalsUpsertSchema = z
  .object({
    weekStartDate: z.coerce.date(),
    goals: z.array(weeklyGoalInputSchema).min(1, 'At least one goal is required').max(3, 'No more than 3 goals are allowed'),
  })
  .superRefine((value, context) => {
    const seenGoalTypes = new Set<WeeklyGoalType>();

    value.goals.forEach((goal, index) => {
      if (seenGoalTypes.has(goal.goalType)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Duplicate goal types are not allowed.',
          path: ['goals', index, 'goalType'],
        });
        return;
      }

      seenGoalTypes.add(goal.goalType);
    });
  });

export const updateProfileSchema = z.object({
  name: z.preprocess((value) => {
    if (typeof value === 'string' && value.trim() === '') {
      return undefined;
    }

    return value;
  }, z.string().trim().max(80, 'Name must be 80 characters or fewer').optional()),
  preferredName: z.preprocess((value) => {
    if (typeof value === 'string' && value.trim() === '') {
      return undefined;
    }

    return value;
  }, z.string().trim().max(50, 'Preferred name must be 50 characters or fewer').optional()),
  githubUrl: optionalUrlString,
  linkedinUrl: optionalUrlString,
  portfolioUrl: optionalUrlString,
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type CreateResumeInput = z.infer<typeof createResumeSchema>;
export type UpdateResumeInput = z.infer<typeof updateResumeSchema>;
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;
export type CreateAiInsightRequestInput = z.infer<typeof createAiInsightRequestSchema>;
export type WeeklyGoalInput = z.infer<typeof weeklyGoalInputSchema>;
export type WeeklyGoalsUpsertInput = z.infer<typeof weeklyGoalsUpsertSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
