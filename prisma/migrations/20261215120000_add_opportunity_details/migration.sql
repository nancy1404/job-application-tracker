-- CreateEnum
CREATE TYPE "EmploymentArrangement" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'OTHER');

-- CreateEnum
CREATE TYPE "CompensationStatus" AS ENUM ('PAID', 'UNPAID', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "CompensationPeriod" AS ENUM ('HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "GraduateDegreeType" AS ENUM ('MS', 'PHD', 'OTHER');

-- CreateEnum
CREATE TYPE "GraduateEntryTerm" AS ENUM ('SPRING', 'SUMMER', 'FALL', 'WINTER');

-- CreateEnum
CREATE TYPE "GraduateOutreachStage" AS ENUM ('NOT_CONTACTED', 'EMAIL_SENT', 'REPLIED', 'MEETING_SCHEDULED', 'MEETING_COMPLETED', 'CLOSED');

-- AlterEnum
ALTER TYPE "OpportunityType" ADD VALUE 'GRADUATE_PROFESSOR_OUTREACH';
ALTER TYPE "OpportunityType" ADD VALUE 'GRADUATE_PROGRAM';

-- AlterTable
ALTER TABLE "job_applications"
ADD COLUMN "employmentArrangement" "EmploymentArrangement",
ADD COLUMN "compensationStatus" "CompensationStatus",
ADD COLUMN "compensationMin" DECIMAL(12,2),
ADD COLUMN "compensationMax" DECIMAL(12,2),
ADD COLUMN "compensationCurrency" VARCHAR(3),
ADD COLUMN "compensationPeriod" "CompensationPeriod",
ADD COLUMN "applicationDeadline" DATE,
ADD COLUMN "expectedStartDate" DATE,
ADD COLUMN "degreeType" "GraduateDegreeType",
ADD COLUMN "entryTerm" "GraduateEntryTerm",
ADD COLUMN "entryYear" INTEGER,
ADD COLUMN "outreachStage" "GraduateOutreachStage";
