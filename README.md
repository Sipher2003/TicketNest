# Event Ticket Booking System

A full-stack event ticket booking application built as a TDD kata. The backend
uses FastAPI and pytest; the frontend will use React.

## Project structure

- `backend/` — FastAPI application, dependencies, and pytest suite
- `frontend/` — frontend application
- `prompts/` — AI session history for the assessment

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
