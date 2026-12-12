# Event Ticket Booking System

A full-stack event ticket booking application built as a strict TDD kata. The
FastAPI backend provides authentication, event administration and discovery,
ticket booking, booking history, and cancellation. The React frontend provides
responsive registration, login, event browsing, search, booking, and account
management.

## Project structure

- `backend/` — FastAPI application, dependencies, and pytest suite
- `frontend/` — React, Vite, Tailwind, and Vitest application
- `prompts/` — complete AI chat/session history for the assessment
- `screenshots/` — application screenshots for submission
- `.github/` — repository configuration

## Prerequisites

- Python 3.13 or another supported Python 3 version
- Node.js 22 or newer
- npm 10 or newer

## Backend setup

From the repository root:

```powershell
cd backend
python -m pip install -r requirements.txt
$env:JWT_SECRET_KEY = "replace-with-a-long-random-secret"
python -m uvicorn app.main:app --reload
```

FastAPI is available at `http://127.0.0.1:8000`. Interactive API documentation
is available at `http://127.0.0.1:8000/docs`.

To provision or update the administrator account:

```powershell
$env:TICKETNEST_ADMIN_EMAIL = "admin@example.com"
$env:TICKETNEST_ADMIN_PASSWORD = "Use-A-Strong-Password"
python -m app.bootstrap_admin
```

Environment variables:

- `JWT_SECRET_KEY` — private key used to sign login tokens
- `TICKETNEST_DATABASE_PATH` — optional SQLite database path
- `TICKETNEST_ADMIN_EMAIL` — bootstrap administrator email
- `TICKETNEST_ADMIN_PASSWORD` — bootstrap administrator password

SQLite is the persistent database used for this kata. Do not commit a database
file or real credentials.

## Frontend setup

Keep the FastAPI server running, then open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal, normally
`http://localhost:5173`. `/api` requests are proxied to
`http://127.0.0.1:8000` by default.

Frontend commands:

```text
npm test         # Run Vitest tests
npm run build    # Create a production build
npm run dev      # Start the Vite development server
npm run preview  # Preview the production build
```

## Backend tests

```powershell
cd backend
python -m pytest
```

The suite uses a fresh temporary SQLite database for every test through
`backend/tests/conftest.py`.

## Frontend tests

```powershell
cd frontend
npm test
npm run build
```

## API summary

- `POST /api/auth/register` — register a user
- `POST /api/auth/login` — log in and receive a bearer token
- `GET /api/events` — list upcoming events
- `GET /api/events/search` — filter events
- `POST /api/events` — create an event, admin only
- `PUT /api/events/{id}` — update an event, admin only
- `DELETE /api/events/{id}` — delete an event, admin only
- `POST /api/events/{id}/add-seats` — add seats, admin only
- `POST /api/events/{id}/book` — book tickets
- `GET /api/bookings/me` — list the signed-in user's bookings
- `POST /api/bookings/{id}/cancel` — cancel an owned booking before event start

## Test report

See [test-report.md](./test-report.md) for the latest backend and frontend
validation results.

## Screenshots

Application screenshots are available in [screenshots/](./screenshots):

- [Registration redesign](./screenshots/registration.png)
- [Upcoming events redesign](./screenshots/dashboard-redesign.png)
- [Mobile upcoming events redesign](./screenshots/dashboard-mobile-redesign.png)
- [Booking review redesign](./screenshots/booking-review-redesign.png)
- [Booking confirmed redesign](./screenshots/booking-confirmed-redesign.png)
- [My Bookings redesign](./screenshots/my-bookings-redesign.png)
- [Admin event management redesign](./screenshots/manage-events-redesign.png)
- [Event dashboard](./screenshots/dashboard.png)
- [Booking confirmation](./screenshots/booking-confirmation.png)
- [My Bookings](./screenshots/my-bookings.png)
- [Admin event management](./screenshots/admin-events.png)

## My AI Usage

I used GitHub Copilot using Copilot SDK in VS Code for this assessment.

- I used it to inspect requirements, create the project structure, and produce
  initial FastAPI, pytest, React, and Tailwind scaffolding.
- I used strict test-first cycles: add a focused test, run it red, implement
  only the behavior that makes it green, rerun tests, and commit refactors or
  coverage changes separately when appropriate.
- I used it to implement authentication, password hashing, JWT handling,
  SQLite schema and migrations, event CRUD/search, transactional booking,
  booking history/cancellation, and the frontend registration/login/dashboard
  flows.
- AI-assisted output was reviewed and validated through tests and builds. The
  final design, feature decisions, implementation details, and commit history
  reflect my direct review and use of the project.
- AI was also used to prepare commit summaries, descriptions, and co-author
  trailers. Every commit that used AI assistance includes the Copilot co-author
  trailer.

## AI chat history

The complete AI chat/session transcript for this assessment is stored in
[prompts/](./prompts). It is retained as an original session export and is not
summarized or converted.

## Backend configuration

Set `JWT_SECRET_KEY` to a secure, private value before running the backend. The
backend uses it to sign login access tokens; tests use a separate test-only key.

To create or update the administrator account, set `TICKETNEST_ADMIN_EMAIL` and
`TICKETNEST_ADMIN_PASSWORD`, then run `python -m app.bootstrap_admin` from
`backend/`. These credentials are read from the environment, not public
registration requests.

## Frontend development

From `frontend/`, run `npm install` to install dependencies, `npm run dev` to
start the Vite development server, `npm test` to run the frontend tests, or
`npm run build` to create a production build.
