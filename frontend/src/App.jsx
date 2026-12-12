import { useEffect, useState } from 'react';

export default function App() {
  const [authView, setAuthView] = useState('register');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [ticketCounts, setTicketCounts] = useState({});
  const [bookingMessage, setBookingMessage] = useState('');
  const [seatAdditions, setSeatAdditions] = useState({});
  const [activePage, setActivePage] = useState('events');
  const [userRole, setUserRole] = useState(
    localStorage.getItem('ticketnest_user_role') || 'user',
  );
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');
  const [isSignedIn, setIsSignedIn] = useState(
    Boolean(localStorage.getItem('ticketnest_access_token')),
  );

  useEffect(() => {
    const token = localStorage.getItem('ticketnest_access_token');
    if (token) {
      loadEvents(token);
    }
  }, []);

  async function loadEvents(token) {
    setEventsLoading(true);
    setEventsError('');
    try {
      const response = await fetch('/api/events', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setEventsError('Unable to load upcoming events.');
        return;
      }
      setEvents(await response.json());
    } catch {
      setEventsError('Unable to reach the server.');
    } finally {
      setEventsLoading(false);
    }
  }

  async function searchEvents(value) {
    setEventSearch(value);
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    setEventsLoading(true);
    setEventsError('');
    try {
      const endpoint = value.trim()
        ? `/api/events/search?name=${encodeURIComponent(value.trim())}`
        : '/api/events';
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setEventsError('Unable to search upcoming events.');
        return;
      }
      setEvents(await response.json());
    } catch {
      setEventsError('Unable to reach the server.');
    } finally {
      setEventsLoading(false);
    }
  }

  async function bookEvent(eventId) {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    const tickets = Number(ticketCounts[eventId] ?? 1);
    setBookingMessage('');
    setEventsError('');

    try {
      const response = await fetch(`/api/events/${eventId}/book`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tickets }),
      });
      const result = await response.json();
      if (!response.ok) {
        setEventsError(result.detail || 'Could not complete the booking.');
        return;
      }
      setBookingMessage(`${tickets} tickets booked successfully.`);
      await loadEvents(token);
    } catch {
      setEventsError('Unable to reach the server.');
    }
  }

  async function loadBookings() {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    setBookingsLoading(true);
    setBookingsError('');
    try {
      const response = await fetch('/api/bookings/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setBookingsError('Unable to load your bookings.');
        return;
      }
      setBookings(await response.json());
    } catch {
      setBookingsError('Unable to reach the server.');
    } finally {
      setBookingsLoading(false);
    }
  }

  async function cancelBooking(bookingId) {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    try {
      const response = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = await response.json();
        setBookingsError(result.detail || 'Unable to cancel this booking.');
        return;
      }
      await loadBookings();
    } catch {
      setBookingsError('Unable to reach the server.');
    }
  }

  function openBookings() {
    setActivePage('bookings');
    loadBookings();
  }

  async function createEvent(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const eventData = Object.fromEntries(new FormData(form).entries());
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    setEventsError('');
    setBookingMessage('');
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...eventData,
          ticket_price: Number(eventData.ticket_price),
          seats_available: Number(eventData.seats_available),
          starts_at: new Date(eventData.starts_at).toISOString(),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setEventsError(result.detail || 'Unable to create event.');
        return;
      }
      setBookingMessage(`Event ${result.event_code} created successfully.`);
      form.reset();
      await loadEvents(token);
    } catch {
      setEventsError('Unable to reach the server.');
    }
  }

  async function updateEvent(event) {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    setEventsError('');
    setBookingMessage('');
    try {
      const response = await fetch(`/api/events/${event.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          event_code: event.event_code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          starts_at: event.starts_at,
          ticket_price: event.ticket_price,
          seats_available: event.seats_available,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setEventsError(result.detail || 'Unable to update event.');
        return;
      }
      setBookingMessage(`Event ${result.event_code} updated successfully.`);
      await loadEvents(token);
    } catch {
      setEventsError('Unable to reach the server.');
    }
  }

  async function deleteEvent(eventId) {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;

    setEventsError('');
    setBookingMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = await response.json();
        setEventsError(result.detail || 'Unable to delete event.');
        return;
      }
      setBookingMessage('Event deleted successfully.');
      await loadEvents(token);
    } catch {
      setEventsError('Unable to reach the server.');
    }
  }

  async function addSeats(eventId) {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;
    const seats = Number(seatAdditions[eventId] ?? 1);
    if (!Number.isInteger(seats) || seats < 1) {
      setEventsError('Seats must be a whole number of at least 1.');
      return;
    }

    setEventsError('');
    setBookingMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}/add-seats`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ seats }),
      });
      const result = await response.json();
      if (!response.ok) {
        setEventsError(result.detail || 'Unable to add seats.');
        return;
      }
      setBookingMessage(`${seats} seats added successfully.`);
      await loadEvents(token);
    } catch {
      setEventsError('Unable to reach the server.');
    }
  }

  function switchAuthView(view) {
    setAuthView(view);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleRegistration(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const registration = Object.fromEntries(new FormData(form).entries());
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registration),
      });
      const result = await response.json();

      if (!response.ok) {
        const detail = result.detail;
        setErrorMessage(
          Array.isArray(detail)
            ? detail.map((issue) => issue.msg).join(' ')
            : detail || 'Registration could not be completed.',
        );
        return;
      }

      setSuccessMessage('Account created successfully. You can now sign in.');
      form.reset();
    } catch {
      setErrorMessage(
        'Unable to reach the server. Check your connection and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const credentials = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      const result = await response.json();

      if (!response.ok) {
        setErrorMessage(result.detail || 'Sign-in could not be completed.');
        return;
      }

      localStorage.setItem('ticketnest_access_token', result.access_token);
      if (result.role) {
        localStorage.setItem('ticketnest_user_role', result.role);
        setUserRole(result.role);
      }
      setSuccessMessage('Signed in successfully.');
      setIsSignedIn(true);
      await loadEvents(result.access_token);
    } catch {
      setErrorMessage(
        'Unable to reach the server. Check your connection and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-slate-100 sm:py-16">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-6xl flex-col">
        <header className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-xl bg-indigo-400 font-black text-slate-950"
          >
            T
          </div>
          <span className="text-xl font-bold tracking-tight">TicketNest</span>
        </header>

        {isSignedIn ? (
          <section className="flex-1 py-12">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-indigo-300">
                  {activePage === 'events'
                    ? 'Discover'
                    : activePage === 'bookings'
                      ? 'Tickets'
                      : 'Administration'}
                </p>
                <h1 className="mt-2 text-4xl font-semibold tracking-tight">
                  {activePage === 'events'
                    ? 'Upcoming events'
                    : activePage === 'bookings'
                      ? 'My Bookings'
                      : 'Manage Events'}
                </h1>
              </div>
              <nav className="flex items-center gap-2" aria-label="Account navigation">
                <button
                  type="button"
                  className="rounded-xl border border-white/10 px-3 py-2 text-sm"
                  onClick={() => setActivePage('events')}
                >
                  Events
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-white/10 px-3 py-2 text-sm"
                  onClick={openBookings}
                >
                  My Bookings
                </button>
                {userRole === 'admin' && (
                  <button
                    type="button"
                    className="rounded-xl border border-white/10 px-3 py-2 text-sm"
                    onClick={() => setActivePage('manage')}
                  >
                    Manage Events
                  </button>
                )}
                <button
                  type="button"
                  className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300"
                  onClick={() => {
                    localStorage.removeItem('ticketnest_access_token');
                    localStorage.removeItem('ticketnest_user_role');
                    setIsSignedIn(false);
                    setEvents([]);
                    setUserRole('user');
                  }}
                >
                  Sign out
                </button>
              </nav>
            </div>

            {activePage === 'events' ? (
              <>
                <div className="mb-6">
                  <label
                    className="mb-2 block text-sm font-medium text-slate-200"
                    htmlFor="event-search"
                  >
                    Search events
                  </label>
                  <input
                    aria-label="Search events"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                    id="event-search"
                    type="search"
                    value={eventSearch}
                    onChange={(event) => searchEvents(event.target.value)}
                    placeholder="Search by event name"
                  />
                </div>
            {eventsLoading && (
              <p className="text-slate-400" role="status">
                Loading events...
              </p>
            )}
            {eventsError && (
              <p className="text-rose-300" role="alert">
                {eventsError}
              </p>
            )}
            {bookingMessage && (
              <p className="mb-5 text-emerald-300" role="status">
                {bookingMessage}
              </p>
            )}
            {!eventsLoading && events.length === 0 && !eventsError && (
              <p className="text-slate-400">No upcoming events yet.</p>
            )}
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="rounded-3xl border border-white/10 bg-white/[0.04] p-6"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
                    {event.category}
                  </p>
                  <h2 className="mt-3 text-2xl font-semibold">{event.name}</h2>
                  <p className="mt-2 text-slate-400">{event.venue}</p>
                  <div className="mt-6 flex items-center justify-between gap-3">
                    <p className="font-semibold">${event.ticket_price}</p>
                    <div className="flex items-center gap-2">
                      <label
                        className="sr-only"
                        htmlFor={`ticket-count-${event.id}`}
                      >
                        Ticket count
                      </label>
                      <input
                        id={`ticket-count-${event.id}`}
                        aria-label="Ticket count"
                        type="number"
                        min="1"
                        max={event.seats_available}
                        value={ticketCounts[event.id] ?? 1}
                        onChange={(changeEvent) =>
                          setTicketCounts((current) => ({
                            ...current,
                            [event.id]: changeEvent.target.value,
                          }))
                        }
                        className="w-16 rounded-lg border border-white/10 bg-slate-900 px-2 py-2 text-center"
                      />
                      <button
                        type="button"
                        onClick={() => bookEvent(event.id)}
                        disabled={event.seats_available < 1}
                        className="rounded-xl bg-indigo-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {event.seats_available < 1 ? 'Sold out' : 'Book'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
              </>
            ) : activePage === 'bookings' ? (
              <>
                {bookingsLoading && (
                  <p className="text-slate-400" role="status">
                    Loading bookings...
                  </p>
                )}
                {bookingsError && (
                  <p className="text-rose-300" role="alert">
                    {bookingsError}
                  </p>
                )}
                {!bookingsLoading && bookings.length === 0 && !bookingsError && (
                  <p className="text-slate-400">You have no bookings yet.</p>
                )}
                <div className="grid gap-5 md:grid-cols-2">
                  {bookings.map((booking) => (
                    <article
                      key={booking.id}
                      className="rounded-3xl border border-white/10 bg-white/[0.04] p-6"
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
                        {booking.status}
                      </p>
                      <h2 className="mt-3 text-2xl font-semibold">
                        {booking.event_name}
                      </h2>
                      <p className="mt-2 text-slate-400">
                        {booking.venue} · {booking.tickets} tickets
                      </p>
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => cancelBooking(booking.id)}
                          className="mt-5 rounded-xl border border-rose-300/30 px-4 py-2 text-sm font-semibold text-rose-200"
                        >
                          Cancel
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
                <form
                  className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6"
                  onSubmit={createEvent}
                >
                  <h2 className="text-xl font-semibold">Create Event</h2>
                  {eventsError && (
                    <p className="text-sm text-rose-300" role="alert">
                      {eventsError}
                    </p>
                  )}
                  {bookingMessage && (
                    <p className="text-sm text-emerald-300" role="status">
                      {bookingMessage}
                    </p>
                  )}
                  <label className="block text-sm" htmlFor="event-code">
                    Event code
                  </label>
                  <input
                    id="event-code"
                    name="event_code"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="event-name">
                    Event name
                  </label>
                  <input
                    id="event-name"
                    name="name"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="event-venue">
                    Venue
                  </label>
                  <input
                    id="event-venue"
                    name="venue"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="event-category">
                    Category
                  </label>
                  <input
                    id="event-category"
                    name="category"
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="event-start">
                    Date and time
                  </label>
                  <input
                    id="event-start"
                    name="starts_at"
                    required
                    type="datetime-local"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="ticket-price">
                    Ticket price
                  </label>
                  <input
                    id="ticket-price"
                    name="ticket_price"
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <label className="block text-sm" htmlFor="seats-available">
                    Seats available
                  </label>
                  <input
                    id="seats-available"
                    name="seats_available"
                    required
                    min="0"
                    type="number"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-400 px-4 py-3 font-semibold text-slate-950"
                  >
                    Create Event
                  </button>
                </form>
                <div>
                  <h2 className="mb-4 text-xl font-semibold">Existing events</h2>
                  {events.map((event) => (
                    <article
                      key={event.id}
                      className="mb-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                    >
                      <h3 className="font-semibold">{event.name}</h3>
                      <p className="text-sm text-slate-400">
                        {event.event_code} · {event.seats_available} seats
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateEvent(event)}
                          className="rounded-lg border border-white/10 px-3 py-2 text-sm"
                        >
                          Update
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEvent(event.id)}
                          className="rounded-lg border border-rose-300/30 px-3 py-2 text-sm text-rose-200"
                        >
                          Delete
                        </button>
                        <label className="sr-only" htmlFor={`add-seats-${event.id}`}>
                          Add seats
                        </label>
                        <input
                          id={`add-seats-${event.id}`}
                          aria-label="Add seats"
                          type="number"
                          min="1"
                          value={seatAdditions[event.id] ?? 1}
                          onChange={(changeEvent) =>
                            setSeatAdditions((current) => ({
                              ...current,
                              [event.id]: changeEvent.target.value,
                            }))
                          }
                          className="w-16 rounded-lg border border-white/10 bg-slate-900 px-2 py-2 text-center"
                        />
                        <button
                          type="button"
                          onClick={() => addSeats(event.id)}
                          className="rounded-lg border border-indigo-300/30 px-3 py-2 text-sm text-indigo-200"
                        >
                          Add seats
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
        <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1fr_0.85fr]">
          <div className="mx-auto max-w-xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.24em] text-indigo-300">
              Find your next moment
            </p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
              Make room for
              <span className="block text-indigo-300">something memorable.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
              Discover events worth looking forward to, all in one place.
            </p>
          </div>

          <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-2xl shadow-black/30 sm:p-9">
            {authView === 'register' ? (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-semibold tracking-tight">
                    Create your account
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Join TicketNest to discover and book upcoming events.
                  </p>
                </div>
                <form className="space-y-5" onSubmit={handleRegistration}>
                  <AuthMessages
                    errorMessage={errorMessage}
                    successMessage={successMessage}
                  />
                  <TextField id="name" label="Name" name="name" type="text" />
                  <TextField
                    id="email"
                    label="Email"
                    name="email"
                    type="email"
                  />
                  <TextField
                    id="password"
                    label="Password"
                    name="password"
                    type="password"
                  />
                  <button
                    className="w-full rounded-xl bg-indigo-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-indigo-300 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isSubmitting}
                    type="submit"
                  >
                    {isSubmitting ? 'Creating account...' : 'Register'}
                  </button>
                  <button
                    className="w-full text-sm font-medium text-indigo-300"
                    type="button"
                    onClick={() => switchAuthView('login')}
                  >
                    Already have an account? Sign in
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-semibold tracking-tight">
                    Welcome back
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Sign in to view and book upcoming events.
                  </p>
                </div>
                <form className="space-y-5" onSubmit={handleLogin}>
                  <AuthMessages
                    errorMessage={errorMessage}
                    successMessage={successMessage}
                  />
                  <TextField
                    id="email"
                    label="Email"
                    name="email"
                    type="email"
                  />
                  <TextField
                    id="password"
                    label="Password"
                    name="password"
                    type="password"
                  />
                  <button
                    className="w-full rounded-xl bg-indigo-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-indigo-300 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isSubmitting}
                    type="submit"
                  >
                    {isSubmitting ? 'Signing in...' : 'Log in'}
                  </button>
                  <button
                    className="w-full text-sm font-medium text-indigo-300"
                    type="button"
                    onClick={() => switchAuthView('register')}
                  >
                    New to TicketNest? Register
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
        )}
      </div>
    </main>
  );
}

function AuthMessages({ errorMessage, successMessage }) {
  return (
    <>
      {errorMessage && (
        <p
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p
          className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
          role="status"
        >
          {successMessage}
        </p>
      )}
    </>
  );
}

function TextField({ id, label, name, type }) {
  return (
    <div>
      <label
        className="mb-2 block text-sm font-medium text-slate-200"
        htmlFor={id}
      >
        {label}
      </label>
      <input
        autoComplete={type === 'password' ? 'current-password' : type}
        className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
        id={id}
        name={name}
        required
        type={type}
      />
    </div>
  );
}
