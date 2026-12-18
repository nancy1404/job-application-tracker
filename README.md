# Application Tracker (Next.js Capstone)

A full-stack Application Tracker for managing opportunities across jobs, internships, research/lab roles, graduate programs, and outreach.

The app focuses on practical workflow tracking:
- current stage tracking with status
- final/archive tracking with outcome
- resume usage, follow-up reminders, and dashboard progress visibility

## Product Purpose

This project helps users organize opportunity pipelines in one place, from initial interest to final outcomes.

It is designed as a portfolio-ready capstone with strong fundamentals:
- user authentication
- user-scoped CRUD APIs
- production-oriented deployment flow (GitHub + Vercel)

## Main Features

- Auth: credential signup/signin with NextAuth v4
- Opportunities: create/update/delete opportunities in the Applications page
- Opportunity tracking scope: jobs, internships, research/lab roles, graduate programs, and outreach
- Opportunity types: Job, Internship, Research / Lab, Undergraduate Professor Outreach, Graduate Professor Outreach, Graduate Program, and Other Outreach; Research and Lab remain distinct stored types but share one user-facing category
- Status workflow (current stage): INTERESTED, SAVED, APPLIED, INTERVIEW, OFFER
- Outcome workflow (final/archive): ACTIVE, ACCEPTED, REJECTED, NO_RESPONSE, WITHDRAWN, ARCHIVED
- Active vs Final sections: split by outcome (not status)
- Applications organization: search and validated URL filters for type/status/outcome, Group By status/type/company, and Sort By recently updated, newest, oldest, name A–Z/Z–A, or deadline
- Applications view toggle: card view and spreadsheet-style table view; filters, grouping, and sorting work in both
- Table view reminder visibility: Next reminder column for each opportunity
- Calendar Overview: monthly calendar of deadlines, expected start dates, and pending reminders, with optional applied and outcome dates
- Dashboard activity analytics: weekly, monthly, yearly, and all-time views, with calendar-period navigation for weeks, months, and years
- Activity metrics: Opportunities Added uses `createdAt`; Applications Submitted uses `appliedDate` and includes archived opportunities. Historical interview and offer events are not tracked and are not reported as period analytics
- Dashboard navigation: clickable active-status and opportunity-type summaries link to filtered Applications; KPI cards link to related pages
- Dashboard summaries: retained status donut chart, outcomes, reminders, activity analytics, and weekly goal progress
- Weekly goals: set targets for adding opportunities, applying to opportunities, and completing follow-ups; progress is shown on the dashboard card
- Reminder notification: dashboard alert with Dismiss and Hide for today behavior
- Profile page: edit formal display name, preferred name, and personal profile links
- Account security: change passwords from Profile → Account Security by providing the current password; successful changes revoke active sessions and require users to sign in again
- Password hashing: new signup and changed passwords use scrypt; existing bcrypt hashes remain supported for backward compatibility
- Dashboard greeting: uses preferred name first when available
- Resume/CV library: manage resumes and optionally link one resume used per opportunity
- Resume/CV file links: track external file links only; files are not uploaded to app storage
- Profile links: save GitHub, LinkedIn, and portfolio URLs
- Reminders/follow-ups: Pending counts all incomplete reminders; Overdue means the due time has passed; Upcoming means due now or later (including due today). Dashboard, Applications, and Reminders use consistent local-time classification
- Responsive layout and dark mode support across core pages; existing system font and donut chart design are retained
- Consistent feedback UX: shared success/error/empty-state message patterns across key dashboard pages
- Dashboard shell footer: subtle copyright line
- App metadata and favicon branding: Application Tracker

Phase 5 adds dashboard analytics and organization features using existing application and reminder data. It does not change user records or the database schema, and requires no new database migration.

## Tech Stack

- Next.js 14 App Router + TypeScript
- Tailwind CSS
- Prisma ORM + Neon PostgreSQL
- NextAuth v4 (credentials)
- Zod validation
- GitHub Actions (CI) + Vercel deployment

## High-Level Data Model

Core entities:
- User
- JobApplication (internal model name used for broad opportunity tracking)
- Company
- Resume
- Reminder
- AiInsight (legacy data retained; not used by the active application)

Relationship overview:
- A user owns many applications, resumes, reminders, and companies.
- An application can link to one company and one used resume.
- Reminders can be linked to an application.
- Existing AI insight records remain stored per application + resume pair; the active application no longer generates or displays them.

The User model also includes `sessionVersion` (default `0`) for JWT session revocation and nullable `passwordChangeNextAllowedAt` for password-change cooldown tracking.

Legacy bcrypt hashes retain bcrypt's 72-byte password truncation behavior. For affected passwords longer than 72 UTF-8 bytes, the discarded suffix cannot be recovered from the hash; eliminating the resulting prefix-matching risk requires an independently verified password reset or change.

## Local Setup

1. Install dependencies

```bash
npm install
```

2. Create local environment file

```bash
cp .env.example .env
```

3. Generate Prisma client and run migrations

```bash
npx prisma generate
npx prisma migrate dev
```

4. Start development server

```bash
npm run dev
```

5. Production build check

```bash
npm run build
```

## Environment Variables

Set these in `.env` (never commit secrets):

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="replace-with-a-strong-random-secret"
```

Existing `AiInsight` database records are retained as legacy data. AI insight generation and display are not part of the active application.

## Deployment (Vercel)

- Push to GitHub (main branch)
- Import the repo in Vercel
- Configure env vars in Vercel Project Settings:
  - `DATABASE_URL`
  - `NEXTAUTH_URL`
  - `NEXTAUTH_SECRET`
- Use Neon production connection string for `DATABASE_URL`
- Apply Prisma migrations to the target database before deploying code that depends on new schema fields (use `npx prisma migrate deploy` for production)
- Set `NEXTAUTH_URL` to the deployed Vercel URL

## Portfolio Summary

This capstone demonstrates end-to-end product development with Next.js:
- authenticated multi-entity CRUD
- clear status/outcome workflow design
- practical dashboard and reminder UX
- production deployment and CI-ready project structure

It highlights building a focused, user-friendly tracking product with optional AI augmentation rather than AI-first dependency.

## Future Work

- Direct resume/CV upload and first-party storage (intentionally deferred in current version to avoid storage/billing risk)
- Email reminder delivery (currently in-app reminder tracking only)
- Recent activity timeline for opportunity, resume, and reminder updates
- Admin analytics for aggregate usage and pipeline insights
