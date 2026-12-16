# Architecture: Job Application Tracker

## 1. Overview
This project is a portfolio application for individual job seekers. It allows users to sign in, manage opportunities and resumes, create reminders, and view dashboard analytics.

The architecture is intentionally practical and not over-engineered. It prioritizes shipping a working, deployable product with modern full-stack patterns.

---

## 2. High-Level Architecture

### Frontend layer
- Built with Next.js + TypeScript
- Uses the App Router
- Renders pages for authentication, dashboard, applications, resumes, reminders, and calendar
- Communicates with the backend through Next.js Route Handlers

### API/backend layer
- Implemented with Next.js Route Handlers / API routes
- Handles:
  - authentication/session logic
  - CRUD for applications
  - resume text storage
  - reminders
  - dashboard analytics
- Validates input using Zod

### Database layer
- PostgreSQL hosted on Neon
- Stores users, applications, companies, resumes, reminders, and weekly goals. The legacy `AiInsight` table is retained but unused by the active application.

### Authentication/session layer
- Auth.js manages login, session, and protected routes
- Sessions are tied to the authenticated user

### Deployment layer
- Vercel hosts the Next.js app and API routes
- Neon provides the PostgreSQL database
- Environment variables store secrets securely

---

## 3. System Context

```mermaid
flowchart LR
    U[User Browser] --> F[Next.js Frontend]
    F --> A[Next.js Route Handlers]
    A --> P[Prisma ORM]
    P --> D[(Neon PostgreSQL)]
    A --> Auth[Auth.js Session Layer]
    F --> V[Vercel Hosting]
```

---

## 4. Core User Flows

### A. User sign up / sign in
1. User opens sign-in or sign-up page.
2. Frontend submits credentials to Auth.js.
3. Auth.js validates credentials and creates or loads the user session.
4. Session is stored securely.
5. User is redirected to the dashboard or application list.

### B. Creating a job application
1. User fills out a form with job title, company, status, job description, and date.
2. Frontend validates the data.
3. The app sends a POST request to the applications API route.
4. The route verifies authentication.
5. Prisma creates the application record in PostgreSQL.
6. The UI refreshes to show the new application.

### C. Updating application stage/status
1. User changes the application stage from Applied to Interview, Offer, Rejected, etc.
2. Frontend sends an update request.
3. Backend verifies the application belongs to the current authenticated user.
4. Prisma updates the application row.
5. Dashboard counters and lists refresh.

### D. Saving resume text
1. User pastes resume text into the resume form.
2. Frontend validates the input.
3. The app sends the resume text to the resume API route.
4. Prisma stores the latest resume snapshot for the user.
5. The UI confirms it was saved.

### E. Creating and completing reminders
1. User creates a reminder with title, date, and notes.
2. Frontend sends it to the reminders API route.
3. Prisma stores the reminder for the current user.
4. User can later mark it completed.
5. The reminder status updates in the database.

### F. Loading dashboard analytics
1. User opens the dashboard.
2. Frontend requests analytics data from the analytics route.
3. Backend aggregates counts by stage and recent activity.
4. Recharts renders the visual summary.

---

## 5. Backend/API Module Breakdown

### Auth routes
- POST /api/auth/signup
- POST /api/auth/signin
- POST /api/auth/signout
- GET /api/auth/session

Responsibilities:
- Register users
- Authenticate users
- Create or destroy sessions
- Protect private routes

### Application routes
- GET /api/applications
- GET /api/applications/:id
- POST /api/applications
- PATCH /api/applications/:id
- DELETE /api/applications/:id

Responsibilities:
- Create, list, update, and delete applications
- Enforce user ownership
- Support search/filtering by status, company, or title

### Resume routes
- GET /api/resume
- POST /api/resume
- PUT /api/resume

Responsibilities:
- Save or update the user’s resume text
- Return the latest saved resume

### Company routes
- GET /api/companies
- POST /api/companies
- GET /api/companies/:id

Responsibilities:
- Store and retrieve company metadata
- Allow reuse of companies across applications

### Reminder routes
- GET /api/reminders
- POST /api/reminders
- PATCH /api/reminders/:id
- DELETE /api/reminders/:id

Responsibilities:
- Create reminders for follow-up or interviews
- Mark reminders as completed

### Analytics routes
- GET /api/analytics/dashboard

Responsibilities:
- Return summary metrics such as:
  - total applications
  - applications by stage
  - recent activity
  - reminder counts

---

## 6. Frontend Structure

### App routes/pages
- /signin
- /signup
- /dashboard
- /applications
- /applications/new
- /applications/[id]
- /resume
- /reminders

### Page-level components
- Sign-in page
- Sign-up page
- Dashboard page
- Application list page
- Application detail page
- New application page
- Resume page
- Reminders page

### Shared UI components
- App layout
- Navbar/sidebar
- Page header
- Card
- Empty state
- Button
- Modal
- Status badge

### Forms
- Sign-in form
- Sign-up form
- Application form
- Resume form
- Reminder form

### Dashboard components
- Summary cards
- Stage breakdown chart
- Recent applications list
- Upcoming reminders list

---

## 7. Authentication Flow

### How Auth.js works
- Auth.js is configured for credentials-based authentication.
- On sign-in, Auth.js validates credentials and creates a session.
- The session is tied to the authenticated user ID.
- Protected routes and API endpoints check the session before allowing access.

### How protected routes work
- Middleware or route guards redirect unauthenticated users to /signin.
- The session is checked before rendering private pages.
- API routes also verify the session before performing database operations.

### How user-specific data is secured
- Every database query is scoped to the current user ID.
- The backend never allows access to another user’s data.

Example access rule:
- “Find applications where userId = currentSessionUser.id”

---

## 8. Database Interaction Flow

### Prisma connection to Neon PostgreSQL
- Prisma is configured with a connection string to the Neon instance.
- Prisma Client is used in route handlers and server-side data access code.
- Prisma handles migrations, schema validation, and typed queries.

### Recommended data models

#### User
- id
- email
- passwordHash
- createdAt

#### Application
- id
- userId
- companyId
- title
- description
- status
- appliedDate
- notes
- createdAt
- updatedAt

#### Company
- id
- name
- website
- location
- createdAt

#### Resume
- id
- userId
- content
- createdAt

#### Reminder
- id
- userId
- title
- dueDate
- completed
- notes
- createdAt

#### AiInsight (legacy table; inactive)
- id
- userId
- applicationId
- score
- strengths
- gaps
- suggestions
- createdAt

### Relationship summary
- One User has many Applications, Reminders, Resumes, and legacy AiInsights
- One Application belongs to one User and may belong to one Company
- A legacy AiInsight belongs to one Application and one User

### Database access pattern
- Read operations fetch data for the authenticated user only
- Mutations validate input before writing to Prisma
- Errors are returned as clear JSON responses

---

## 9. Retained Legacy Data

The Prisma `AiInsight` model and `ai_insights` table remain in the database to preserve historical records. The active application has no AI insight UI, API route, or OpenAI integration.

---

## 10. REST vs GraphQL Recommendation

### Recommendation: REST
REST is the better fit for this MVP.

Why:
- simpler to implement in Next.js Route Handlers
- easier for a portfolio project to reason about
- sufficient for CRUD, auth, reminders, analytics, and dashboard data
- faster to ship within 3 weeks

GraphQL would add unnecessary complexity for this scope.

---

## 11. Security and Privacy Considerations

### User data isolation
- Every API request must verify the logged-in user
- Database queries must always be filtered by the current user ID
- Users cannot access another person’s application or account data

### Environment variables
Sensitive values should be stored in Vercel environment variables:
- DATABASE_URL
- AUTH_SECRET
- AUTH_URL or NEXTAUTH_URL

### Safe handling of resume/job text
- Validate input length and format
- Avoid logging full resume content unnecessarily
- Sanitize incoming text before storing
- Keep the app aligned with basic privacy expectations

### Additional safeguards
- Use secure password hashing
- Validate all inputs with Zod
- Return structured errors rather than exposing internals

---

## 12. Deployment Architecture

### How the app runs on Vercel
- The Next.js frontend and API routes are deployed together on Vercel
- Vercel handles HTTPS, routing, and hosting
- The app uses server-side route handlers for authentication and application workflows

### How it connects to Neon
- Prisma uses the Neon PostgreSQL connection string
- The app connects to the database at runtime for all persistent operations

### Required environment variables
- DATABASE_URL
- AUTH_SECRET
- AUTH_URL or NEXTAUTH_URL

### Deployment notes and risks
- Prisma migrations must be run during deployment or setup
- Ensure the Neon database is reachable from Vercel
- Confirm auth redirects work correctly in production

---

## 13. Recommended MVP Scope

### Included in v1
- User sign-in/sign-up
- Application CRUD
- Application stage tracking
- Saving job description and company details
- Resume text storage
- Reminder creation/completion
- Basic dashboard analytics
- Search/filtering by status/company/title

### Explicitly out of scope for v1
- PDF parsing or advanced resume extraction
- multi-user/team collaboration
- email/SMS reminder delivery
- full ATS integrations
- large analytics dashboards
- background jobs or queue-based processing

---

## 14. Suggested Implementation Order
1. Create the Next.js project and configure Auth.js
2. Set up Prisma and Neon PostgreSQL
3. Build user authentication and protected routes
4. Implement application CRUD
5. Add resume text persistence
6. Add reminders
7. Build dashboard analytics and polished UI
8. Deploy to Vercel and test end to end

---

## 15. Final Recommendation
The recommended architecture is:
- Next.js + TypeScript frontend
- Next.js Route Handlers for backend logic
- PostgreSQL on Neon
- Prisma ORM
- Auth.js for authentication
- Tailwind + shadcn/ui for UI
- Zod + react-hook-form for validation
- Recharts for charts
- Vercel for deployment

This setup is modern, realistic, and well-suited for a 3-week portfolio MVP that demonstrates strong full-stack development skills without becoming over-engineered.
