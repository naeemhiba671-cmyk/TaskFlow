# TaskFlow

> A full-stack project management dashboard for organizing projects, managing tasks, collaborating with team members, and tracking progress.

TaskFlow is a responsive React and TypeScript application backed by a secure Node.js and Express REST API. It supports role-based access, JWT authentication, email verification, password recovery, PostgreSQL persistence, and a Kanban-style task workflow.

---

## Features

### Authentication and account security

- Owner bootstrap registration and Member account registration
- Email and password login
- Password hashing with bcrypt
- JWT-based authentication
- Email verification before account login
- Verification email resend
- Password reset through expiring email links
- Password update for authenticated users
- Authentication endpoint rate limiting
- Protected API routes and role checks
- Confirmation dialog before sign-out

### Project management

- Create projects with names, descriptions, and custom colors
- View project collections and project-level task statistics
- Update existing project information
- Delete projects
- Track total and completed task counts per project
- Scope project access according to the current user's permissions

### Task management

- Create tasks with:
  - Title
  - Description
  - Status
  - Priority
  - Due date
  - Project
  - Assignee
- View tasks in a structured list or Kanban board
- Move tasks between:
  - To do
  - In progress
  - Completed
- Update task properties
- Delete tasks
- Assign tasks to visible users
- Filter the task interface by project and status

### Dashboard and collaboration

- Workspace statistics
- Recent task activity
- Team member visibility
- Assigned-task counts
- User role management
- Task search across titles and descriptions
- Project search across names and descriptions
- Team member search across names, roles, and emails
- Notifications panel
- Global search results with direct navigation

### User interface

- Responsive desktop and mobile layouts
- Persistent light and dark themes
- React Router navigation
- Axios API integration
- Loading and error states
- Reusable form and modal components
- Lucide icon library
- Context-based authenticated user state

---

## Role-Based Access

TaskFlow uses two account roles: **Owner** and **Member**.

| Capability | Owner | Member |
| --- | :---: | :---: |
| View the workspace dashboard | Yes | Yes |
| Create projects | Yes | Yes |
| View project collections | Workspace-wide | Owned projects |
| Update or delete projects | Workspace-wide | Own projects |
| Create tasks | Yes | Yes |
| Update or delete tasks | Workspace-wide | Created or assigned tasks |
| Assign a task to another member | Yes | No |
| View all workspace members | Yes | No |
| View member emails and assigned work | Yes | No |
| Change a user's role | Yes | No |
| View own profile and assigned tasks | Yes | Yes |
| Access another member's account details | No | No |

### Owner

- Reviews workspace-wide projects and task activity.
- Views all workspace users and their assigned work.
- Manages team roles.
- Cannot change their own role.
- Has full API-level Owner permissions.

### Member

- Manages projects created by that member.
- Creates tasks and may assign them only to themselves.
- Updates or deletes tasks they created or are assigned to.
- Views only their own account and assigned work.
- Cannot view or modify another member's account details.
- Cannot change account roles.

### Account setup workflow

1. The first registered account may bootstrap the workspace as an Owner.
2. Additional Owner registrations are rejected once an Owner exists.
3. Public registration creates Member accounts.
4. New accounts receive an email verification link.
5. Accounts must verify their email before signing in.
6. Password reset links remain valid for 30 minutes.
7. Email verification links remain valid for 24 hours.

---

## Application Screens

TaskFlow includes the following main interface areas:

- Authentication and account registration
- Dashboard
- Projects
- Kanban board
- Tasks
- Team management
- Password reset
- Email verification


---

## Technology Stack

### Frontend

| Technology | Purpose |
| --- | --- |
| React 18 | Component-based user interface |
| TypeScript | Static typing and improved maintainability |
| React Router | Client-side navigation |
| Axios | HTTP API communication |
| Vite | Development server and production build tool |
| Lucide React | Interface icons |
| CSS | Responsive application styling |
| Context API | Current-user state management |
| Local Storage | Authentication and theme persistence |

### Backend

| Technology | Purpose |
| --- | --- |
| Node.js 20+ | JavaScript runtime |
| Express | REST API framework |
| JavaScript ES Modules | Server implementation |
| PostgreSQL | Production database |
| pg-mem | Disposable in-memory database |
| bcryptjs | Password hashing |
| JSON Web Tokens | Stateless authentication |
| Nodemailer | SMTP email delivery |
| Helmet | HTTP security headers |
| CORS | Cross-origin API policy |
| Express Rate Limit | Authentication brute-force protection |
| dotenv | Environment configuration |

### Development and delivery

- npm
- Nodemon
- Concurrently
- Node.js built-in test runner
- GitHub Actions
- GitHub dependency auditing
- Git
- npm lock files

---

## System Architecture

```text
Browser
   |
   | HTTP/JSON + Bearer JWT
   v
React + TypeScript Client
   |
   | Axios REST requests
   v
Express REST API
   |
   +-- JWT authentication
   +-- Role authorization
   +-- Business-rule validation
   +-- Email workflows
   |
   v
PostgreSQL or pg-mem Database
```

The frontend is served by Vite during development and built into `client/dist` for production. The Express server exposes REST endpoints under `/api` and handles authentication, authorization, validation, database access, and email delivery.

---

## Database Model

### `users`

Stores account details and authentication state:

- Name and email
- bcrypt password hash
- Owner or Member role
- Email verification state
- Verification token hash and expiration
- Password reset token hash and expiration
- Account creation date

### `projects`

Stores project information:

- Name
- Description
- Color
- Owner
- Creation date

Deleting a project sets its task project references to `NULL`.

### `tasks`

Stores task information:

- Title
- Description
- Status
- Priority
- Due date
- Project
- Assignee
- Creator
- Creation and update dates

Task status is restricted to `todo`, `in_progress`, or `done`. Task priority is restricted to `low`, `medium`, or `high`.

---

## API Overview

The server exposes a REST API under `/api`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check API and database health |
| `POST` | `/api/auth/register` | Register an account |
| `POST` | `/api/auth/login` | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Get the authenticated account |
| `POST` | `/api/auth/resend-verification` | Resend an email verification link |
| `GET` | `/api/auth/verify-email` | Verify an account email |
| `POST` | `/api/auth/forgot-password` | Request a password reset |
| `POST` | `/api/auth/reset-password` | Reset a forgotten password |
| `POST` | `/api/auth/change-password` | Change the current user's password |
| `GET` | `/api/dashboard` | Get role-scoped dashboard data |
| `GET` | `/api/projects` | List accessible projects |
| `POST` | `/api/projects` | Create a project |
| `PATCH` | `/api/projects/:id` | Update a project |
| `DELETE` | `/api/projects/:id` | Delete a project |
| `GET` | `/api/tasks` | List accessible tasks |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` | `/api/tasks/:id` | Update a task |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/team` | Get role-visible team data |
| `GET` | `/api/search` | Search tasks, projects, and users |
| `PATCH` | `/api/team/:id/role` | Change a user's role |

Protected routes expect a bearer token:

```http
Authorization: Bearer <jwt>
```

---

## Project Structure

```text
TaskFlow/
├── .github/
│   └── workflows/
│       └── ci.yml
├── client/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   ├── style.css
│   │   └── vite-env.d.ts
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/
│   ├── migrations/
│   ├── test/
│   ├── .env.example
│   ├── index.js
│   ├── package.json
│   ├── package-lock.json
│   └── schema.sql
├── .gitattributes
├── .gitignore
├── LICENSE
├── package.json
├── package-lock.json
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- PostgreSQL, or use the built-in disposable in-memory database

### 1. Clone the repository

```bash
git clone <your-github-repository-url>
cd TaskFlow
```

### 2. Install dependencies

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Configure environment variables

Copy the example environment files:

```bash
copy server\.env.example server\.env
copy client\.env.example client\.env
```

On macOS or Linux:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Use the in-memory database for the quickest setup:

```env
USE_MEMORY_DB=true
JWT_SECRET=replace_with_a_long_random_secret
EMAIL_MODE=console
```

The in-memory database is reset whenever the API server restarts.

### 4. Start the application

```bash
npm run dev
```

Open:

- Frontend: `http://localhost:5173`
- API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

### PostgreSQL setup

1. Create a PostgreSQL database named `taskflow`.
2. Run `server/schema.sql`.
3. Set `USE_MEMORY_DB=false`.
4. Configure `DATABASE_URL`.
5. Set a strong `JWT_SECRET`.
6. Configure SMTP variables if email delivery is required.

Example connection URL:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/taskflow
```

---

## Environment Variables

### Server

| Variable | Description |
| --- | --- |
| `PORT` | Express server port |
| `DATABASE_URL` | PostgreSQL connection URL |
| `USE_MEMORY_DB` | Use `true` for the disposable database |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `CLIENT_URL` | Allowed frontend origin |
| `APP_URL` | Public frontend URL for email links |
| `EMAIL_MODE` | `console` or `smtp` |
| `EMAIL_FROM` | Sender name and address |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | Enable secure SMTP |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |

### Client

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Base URL of the TaskFlow REST API |

Do not commit real `.env` files. Use only the `.env.example` files as templates.

---

## Available Commands

Run commands from the project root:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the frontend and backend |
| `npm run build` | Build the production frontend |
| `npm run check` | Check server syntax and build the frontend |
| `npm test --prefix server` | Run server integration tests |

### Individual services

```bash
npm run dev --prefix server
npm run dev --prefix client
npm run build --prefix client
npm test --prefix server
```

---

## Testing

The server integration suite validates important authentication and authorization workflows:

- Owner bootstrap
- Public Member registration
- Role restrictions
- Email verification
- Login enforcement
- Password reset
- Password updates
- API role behavior

Run the suite:

```bash
npm test --prefix server
```

---

## Continuous Integration

The GitHub Actions workflow in `.github/workflows/ci.yml` runs on pushes and pull requests.

It performs:

- Dependency installation
- Server syntax validation
- Server integration tests
- Production frontend build
- Server dependency audit
- Client dependency audit

---

## Security Practices

- bcrypt password hashing
- JWT authentication
- Server-side authorization checks
- Email verification before login
- Expiring verification and reset tokens
- Rate limiting on authentication routes
- Helmet security headers
- CORS origin configuration
- Environment-based secret management
- Input and password length validation
- PostgreSQL parameterized queries

For production deployment:

- Use HTTPS
- Use a strong, randomly generated JWT secret
- Use a managed PostgreSQL database
- Do not enable the memory database in production
- Do not use console email mode in production
- Store SMTP credentials in an environment-secret manager
- Restrict CORS to trusted frontend origins
- Configure database backups and monitoring

---

## Deployment Notes

The Express server can be deployed on a Node.js hosting platform. The React frontend can be deployed as static files from `client/dist`.

Configure the deployed environment with:

- Production database URL
- Strong JWT secret
- Public frontend URL
- Allowed frontend CORS origin
- SMTP provider credentials
- `EMAIL_MODE=smtp`
- `USE_MEMORY_DB=false`

Set `VITE_API_URL` to the public API URL before building the frontend.

---

## License

This project is licensed under the [MIT License](LICENSE).
