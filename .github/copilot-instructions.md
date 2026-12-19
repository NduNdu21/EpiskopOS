# EpiskopOS Repository Guidance

## Project layout

EpiskopOS is split into independently installed Node.js applications:

- `frontend/` - React 19 + Vite application. Pages live in `src/pages/`, shared layout/navigation components in `src/components/`, API calls in `src/api.js`, and Socket.IO setup in `src/socket.js`.
- `backend/` - Express 5 MVC-style API and Socket.IO server. Routes are in `src/routes/`, SQL/controller logic in `src/controllers/`, auth and username middleware in `src/middleware/`, and database/web-push configuration in `src/config/`.
- `backend/db/schema.sql` - PostgreSQL/Supabase schema used to initialize test databases and deployments.
- `.github/workflows/` - frontend CI, backend integration tests, and scheduled backend jobs.

The root `package.json` is only a shared dependency container; run application commands from `frontend/` or `backend/`.

## Build and run commands

### Frontend

```bash
cd frontend
npm ci
npm run dev
npm run lint
npm run build
npm run preview
```

The CI-equivalent frontend check is `npm run lint && npm run build`. Vite reads `VITE_API_BASE`, `VITE_SOCKET_URL`, and `VITE_VAPID_PUBLIC_KEY`.

### Backend

```bash
cd backend
npm ci
npm run dev
npm start
npm test
```

Run one Jest test file:

```bash
cd backend
npm test -- src/tests/events.scoping.test.js
```

The same form works for unit tests, for example `npm test -- src/middleware/authMiddleware.test.js`.

Backend tests require PostgreSQL and are integration-heavy. Mirror CI:

```bash
createdb episkopos_test
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/db/schema.sql
cd backend
DATABASE_URL="$TEST_DATABASE_URL" TEST_DATABASE_URL="$TEST_DATABASE_URL" \
JWT_SECRET=test-secret-key NODE_ENV=test npm test
```

CI provides PostgreSQL 17, applies `backend/db/schema.sql`, and sets `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=test`, and test VAPID credentials. The application also expects `DATABASE_URL` and `JWT_SECRET`; VAPID variables are required for push configuration.

## Architecture and data flow

- `backend/src/server.js` loads environment variables and starts `src/app.js`'s HTTP server. `src/app.js` exports `{ app, server, io }` so tests can use Supertest without binding a port.
- Express mounts route modules under `/api/auth`, `/api/events`, `/api/users`, `/api/messages`, `/api/attendance`, `/api/push`, plus `/internal` for scheduled jobs. Global CORS, JSON parsing, and rate limiters are configured before route mounting.
- Controllers contain the SQL and business logic; routes select middleware and controller functions. `backend/src/config/db.js` creates the shared `pg` pool and uses SSL only for Supabase URLs.
- Frontend routing is centralized in `frontend/src/App.jsx`. Protected routes require a token, while backend `requireUsername` middleware also rejects authenticated users who have not set a username.
- Authentication uses a one-hour HS256 JWT containing `id`, `role`, `organization_id`, and `username`. The username migration deliberately exempts `PATCH /api/auth/username` from `requireUsername`.
- Socket.IO authenticates the JWT in `io.use`, auto-joins `general:<organization_id>`, joins team rooms by the token role, and validates service membership before joining an event room.

## Multi-tenancy conventions

Every tenant-owned query must include `organization_id` from `req.organization_id`, never an organization ID supplied by the client. This applies to reads, writes, parent-record checks, notification subscriptions, message filters, and Socket.IO room membership.

For organization-scoped SQL:

1. Use the JWT-derived `req.organization_id` or `req.user.organization_id`.
2. Put `organization_id` in both the relevant SQL predicate and, when inserting, the insert values.
3. Before updating or deleting a child record, verify parent ownership through a join or separate parent query where the row itself does not carry `organization_id`.
4. Use organization-scoped Socket.IO rooms for broadcasts; derive the organization from the verified socket token.

The tests in `backend/src/tests/*.scoping.test.js` verify cross-organization isolation for events, users, messages, attendance, and sockets. Add corresponding scoping coverage when changing one of these surfaces.

## Backend conventions

- Routes are mounted from smallest to largest specificity where dynamic `/:id` routes could otherwise shadow named routes. For example, event `/:id/segments` routes follow `/live` and `/current`.
- Protected routers should apply `authMiddleware` followed by `requireUsername`, except `/api/auth/username`, which must remain reachable to set the missing username.
- Admin actions check `req.user.role === "admin"` inside controllers. The assignable registration roles are only `sound`, `lighting`, and `media`; `admin` is not accepted by public registration.
- Normalized usernames are trimmed and organization-local uniqueness is enforced by the `(organization_id, username)` database constraint. Invite codes are trimmed and uppercased.
- `getTeamFromRole()` is the source of role-to-team mapping for team messaging and Socket.IO team rooms.
- Database parameter values use numbered `$1`, `$2`, ... placeholders; do not interpolate request values into SQL.
- `makeTestToken` in `backend/src/tests/testAuth.js` is the shared JWT helper for unit or integration tests. Its payload should include every auth claim middleware is expected to consume.

## Frontend conventions

- `frontend/src/api.js` is the shared fetch wrapper. API URLs use `VITE_API_BASE`, Bearer tokens come from `localStorage.token`, and `handleResponse` owns 401/403 username redirects.
- `frontend/src/socket.js` provides the singleton authenticated Socket.IO connection. Use `getSocket()` and `disconnectSocket()` instead of constructing separate connections in pages.
- Route-level shell/UI composition goes through `App.jsx` and `Layout`; use `ProtectedRoute` for authenticated pages.
- Tailwind theme tokens are centralized in `frontend/tailwind.config.js`; preserve the existing `canvas`, `surface`, `ink`, `accent`, and `stage-*` token families and React 19/ES module style.
- Frontend pages are JSX and services are plain ES modules. The ESLint config enables React Hooks and Fast Refresh rules and treats unused variables as errors.
