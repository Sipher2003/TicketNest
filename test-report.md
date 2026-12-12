# Test Report

Reported on: 2026-12-12

## Backend

Command:

```text
cd backend
python -m pytest
```

Result:

```text
13 passed, 1 warning
```

The warning is a pytest plugin deprecation warning from `anyio`:

```text
PytestRemovedIn10Warning: PytestRemovedIn10Warning: _pytest.python.CallSpec2
has been renamed to CallSpec.
```

Tests cover registration, login and role response, protected event listing,
seeded-admin event creation, regular-user event denial, event updates, event
deletion, name search, seat additions, booking and seat reduction, booking
privacy, cancellation, duplicate cancellation, cancellation ownership, invalid
ticket counts, over-capacity requests, and past-event bookings.

## Frontend

Command:

```text
cd frontend
npm test
npm run build
```

Frontend test result:

```text
10 tests passed
```

Frontend production build result:

```text
vite build completed successfully
```

## Runtime validation

Runtime servers were started locally and probed:

- FastAPI `/docs`: HTTP `200`
- FastAPI protected `/api/events` without a token: HTTP `401`
- Vite frontend: HTTP `200`
- Registration, login, event dashboard, booking, My Bookings, and admin event
  management flows were exercised in the browser
- The PDF-derived frontend redesign was exercised at desktop and mobile widths
