import { useEffect, useState } from 'react';

const API_HEADERS = (token) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

function Logo() {
  return (
    <div className="brand" aria-label="Outpost">
      <span className="brand-mark" aria-hidden="true">
        <span>▦</span>
      </span>
      <span className="brand-name">outpost.</span>
    </div>
  );
}

function TicketIllustration() {
  return (
    <div className="auth-art" aria-hidden="true">
      <div className="art-ticket">
        <span className="art-cut art-cut-left" />
        <span className="art-cut art-cut-right" />
        <div className="art-ticket-main">
          <span className="art-ring ring-1" />
          <span className="art-ring ring-2" />
          <span className="art-ring ring-3" />
          <span className="art-ring ring-4" />
        </div>
        <div className="art-ticket-stub">
          <span />
          <span />
          <span />
        </div>
      </div>
      <span className="art-stripe stripe-left" />
      <span className="art-stripe stripe-right" />
      <div className="art-copy">
        <strong>Go out more.</strong>
        <span>A little less scrolling. A little more showing up.</span>
      </div>
    </div>
  );
}

function EventArtwork({ category }) {
  const type = String(category || '').toLowerCase();
  if (type.includes('conference') || type.includes('idea')) {
    return (
      <div className="event-art art-ideas">
        {Array.from({ length: 10 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>
    );
  }
  if (type.includes('sport')) {
    return (
      <div className="event-art art-sport">
        {Array.from({ length: 10 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>
    );
  }
  return (
    <div className="event-art art-sound">
      {Array.from({ length: 10 }).map((_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

function TextField({ id, label, name, type = 'text', placeholder, required = true, autoComplete, defaultValue }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
      />
    </div>
  );
}

function StatusMessage({ error, success }) {
  if (!error && !success) return null;
  return (
    <p className={error ? 'status status-error' : 'status status-success'} role={error ? 'alert' : 'status'}>
      {error ? <span aria-hidden="true">ⓘ</span> : <span aria-hidden="true">✓</span>}
      {error || success}
    </p>
  );
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatShortDate(value) {
  if (!value) return { weekday: '', day: '' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { weekday: '', day: '' };
  return {
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date).toUpperCase(),
    day: date.getDate(),
  };
}

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export default function App() {
  const [authView, setAuthView] = useState('register');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [category, setCategory] = useState('');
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
  const [reviewEvent, setReviewEvent] = useState(null);
  const [reviewTickets, setReviewTickets] = useState(1);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [cancelCandidate, setCancelCandidate] = useState(null);
  const [cancelledBooking, setCancelledBooking] = useState(null);
  const [eventBeingUpdated, setEventBeingUpdated] = useState(null);
  const [eventToAddSeats, setEventToAddSeats] = useState(null);
  const [eventToDelete, setEventToDelete] = useState(null);
  const [adminResult, setAdminResult] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('ticketnest_access_token');
    if (token) loadEvents(token);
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
      const params = new URLSearchParams();
      if (value.trim()) params.set('name', value.trim());
      if (category) params.set('category', category);
      const endpoint = params.size
        ? `/api/events/search?${params.toString()}`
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

  function chooseCategory(value) {
    setCategory(value);
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;
    setEventsLoading(true);
    setEventsError('');
    const params = new URLSearchParams();
    if (eventSearch.trim()) params.set('name', eventSearch.trim());
    if (value) params.set('category', value);
    fetch(params.size ? `/api/events/search?${params.toString()}` : '/api/events', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error('Unable to search upcoming events.');
        return response.json();
      })
      .then(setEvents)
      .catch(() => setEventsError('Unable to search upcoming events.'))
      .finally(() => setEventsLoading(false));
  }

  async function handleRegistration(event) {
    event.preventEvent = true;
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const registration = {
      name: formData.get('name'),
      email: formData.get('email'),
      password: formData.get('password'),
    };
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
        setErrorMessage(Array.isArray(result.detail) ? result.detail.map((issue) => issue.msg).join(' ') : result.detail || 'Registration could not be completed.');
        return;
      }
      setSuccessMessage('Account created successfully. You can now sign in.');
      form.reset();
    } catch {
      setErrorMessage('Unable to reach the server. Check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.get('email'),
          password: formData.get('password'),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrorMessage(result.detail || 'Sign-in could not be completed.');
        return;
      }
      localStorage.setItem('ticketnest_access_token', result.access_token);
      localStorage.setItem('ticketnest_user_role', result.role || 'user');
      setUserRole(result.role || 'user');
      setIsSignedIn(true);
      setActivePage('events');
      await loadEvents(result.access_token);
    } catch {
      setErrorMessage('Unable to reach the server. Check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function openReview(event) {
    setReviewEvent(event);
    setReviewTickets(ticketCounts[event.id] ?? 1);
  }

  async function confirmBooking() {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token || !reviewEvent) return;
    setEventsError('');
    try {
      const response = await fetch(`/api/events/${reviewEvent.id}/book`, {
        method: 'POST',
        headers: API_HEADERS(token),
        body: JSON.stringify({ tickets: reviewTickets }),
      });
      const result = await response.json();
      if (!response.ok) {
        setEventsError(result.detail || 'Could not complete the booking.');
        setReviewEvent(null);
        setActivePage('events');
        return;
      }
      setConfirmedBooking({
        ...result,
        event: reviewEvent,
        tickets: reviewTickets,
      });
      setReviewEvent(null);
    } catch {
      setEventsError('Unable to reach the server.');
      setReviewEvent(null);
      setActivePage('events');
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

  async function confirmCancellation() {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token || !cancelCandidate) return;
    try {
      const response = await fetch(`/api/bookings/${cancelCandidate.id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok) {
        setBookingsError(result.detail || 'Unable to cancel this booking.');
        setCancelCandidate(null);
        setActivePage('bookings');
        return;
      }
      setCancelledBooking({ ...cancelCandidate, status: 'cancelled' });
      setCancelCandidate(null);
    } catch {
      setBookingsError('Unable to reach the server.');
      setCancelCandidate(null);
      setActivePage('bookings');
    }
  }

  async function createEvent(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token) return;
    setEventsError('');
    setAdminResult(null);
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: API_HEADERS(token),
        body: JSON.stringify({
          ...data,
          ticket_price: Number(data.ticket_price),
          seats_available: Number(data.seats_available),
          starts_at: new Date(data.starts_at).toISOString(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Event wasn’t created');
      setAdminResult({ type: 'success', title: 'Event created', detail: `${result.name} is now in the public lineup.` });
      form.reset();
      await loadEvents(token);
    } catch (error) {
      setAdminResult({ type: 'error', title: 'Event wasn’t created', detail: error.message });
    }
  }

  async function saveEventUpdate(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token || !eventBeingUpdated) return;
    setEventsError('');
    setAdminResult(null);
    try {
      const response = await fetch(`/api/events/${eventBeingUpdated.id}`, {
        method: 'PUT',
        headers: API_HEADERS(token),
        body: JSON.stringify({
          event_code: data.event_code,
          name: data.name,
          venue: data.venue,
          category: data.category,
          starts_at: new Date(data.starts_at).toISOString(),
          ticket_price: Number(data.ticket_price),
          seats_available: Number(data.seats_available),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Event wasn’t updated');
      setAdminResult({ type: 'success', title: 'Event updated', detail: `${result.name} has been saved.` });
      setEventBeingUpdated(null);
      setActivePage('manage');
      await loadEvents(token);
    } catch (error) {
      setAdminResult({ type: 'error', title: 'Event wasn’t updated', detail: error.message });
    }
  }

  async function confirmDeleteEvent() {
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token || !eventToDelete) return;
    try {
      const response = await fetch(`/api/events/${eventToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.detail || 'Event wasn’t deleted');
      }
      setAdminResult({ type: 'success', title: 'Event deleted', detail: `${eventToDelete.name} was removed from the lineup.` });
      setEventToDelete(null);
      setActivePage('manage');
      await loadEvents(token);
    } catch (error) {
      setAdminResult({ type: 'error', title: 'Event wasn’t deleted', detail: error.message });
    }
  }

  async function saveAddedSeats(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const token = localStorage.getItem('ticketnest_access_token');
    if (!token || !eventToAddSeats) return;
    const seats = Number(data.seats);
    if (!Number.isInteger(seats) || seats < 1) {
      setAdminResult({ type: 'error', title: 'Seats weren’t added', detail: 'Enter a whole number of at least 1.' });
      return;
    }
    try {
      const response = await fetch(`/api/events/${eventToAddSeats.id}/add-seats`, {
        method: 'POST',
        headers: API_HEADERS(token),
        body: JSON.stringify({ seats }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Seats weren’t added');
      setAdminResult({ type: 'success', title: 'Seats added', detail: `${seats} seats added. ${result.seats_available} seats are now available.` });
      setEventToAddSeats(null);
      setActivePage('manage');
      await loadEvents(token);
    } catch (error) {
      setAdminResult({ type: 'error', title: 'Seats weren’t added', detail: error.message });
    }
  }

  function signOut() {
    localStorage.removeItem('ticketnest_access_token');
    localStorage.removeItem('ticketnest_user_role');
    setIsSignedIn(false);
    setUserRole('user');
    setEvents([]);
    setBookings([]);
    setActivePage('events');
  }

  function openBookings() {
    setActivePage('bookings');
    loadBookings();
  }

  function showManageEvents() {
    setActivePage('manage');
    setAdminResult(null);
  }

  const signedInHeader = (
    <header className="site-header">
      <Logo />
      <nav className="main-nav" aria-label="Account navigation">
        <button
          type="button"
          className={activePage === 'events' ? 'nav-link active' : 'nav-link'}
          onClick={() => setActivePage('events')}
        >
          Events
        </button>
        <button
          type="button"
          className={activePage === 'bookings' ? 'nav-link active' : 'nav-link'}
          onClick={openBookings}
        >
          My Bookings
        </button>
        {userRole === 'admin' && (
          <button
            type="button"
            className={activePage === 'manage' || activePage.startsWith('admin-') ? 'nav-link active' : 'nav-link'}
            onClick={showManageEvents}
          >
            Manage
          </button>
        )}
        <button type="button" className="nav-link" onClick={signOut}>
          Sign out
        </button>
      </nav>
    </header>
  );

  if (!isSignedIn) {
    return (
      <main className="auth-page">
        <header className="auth-header">
          <Logo />
        </header>
        <section className="auth-layout">
          <div className="auth-form-wrap">
            {authView === 'register' ? (
              <>
                <p className="eyebrow">Your outpost account</p>
                <h1 className="display-heading">Create an account</h1>
                <p className="page-lede">Find local events and keep all your tickets in one place.</p>
                <form className="auth-form" onSubmit={handleRegistration}>
                  <StatusMessage error={errorMessage} success={successMessage} />
                  <TextField
                    id="register-name"
                    label="Full name"
                    name="name"
                    placeholder="e.g. Maya Patel"
                    autoComplete="name"
                  />
                  <TextField
                    id="register-email"
                    label="Email address"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                  <TextField
                    id="register-password"
                    label="Password"
                    name="password"
                    type="password"
                    placeholder="Create a password"
                    autoComplete="new-password"
                  />
                  <p className="field-hint">Use at least 8 characters.</p>
                  <button className="primary-button" disabled={isSubmitting} type="submit">
                    <span>{isSubmitting ? 'Creating account...' : 'Register'}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <p className="auth-switch">
                    Already registered?{' '}
                    <button type="button" onClick={() => { setAuthView('login'); setErrorMessage(''); setSuccessMessage(''); }}>
                      Sign in
                    </button>
                  </p>
                </form>
              </>
            ) : (
              <>
                <p className="eyebrow">Good to see you</p>
                <h1 className="display-heading">Welcome back</h1>
                <p className="page-lede">Log in to book events and manage your tickets.</p>
                <form className="auth-form" onSubmit={handleLogin}>
                  <StatusMessage error={errorMessage} success={successMessage} />
                  <TextField
                    id="login-email"
                    label="Email address"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                  <TextField
                    id="login-password"
                    label="Password"
                    name="password"
                    type="password"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />
                  <button className="primary-button" disabled={isSubmitting} type="submit">
                    <span>{isSubmitting ? 'Signing in...' : 'Log in'}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <p className="auth-switch">
                    New to Outpost?{' '}
                    <button type="button" onClick={() => { setAuthView('register'); setErrorMessage(''); setSuccessMessage(''); }}>
                      Create account
                    </button>
                  </p>
                </form>
              </>
            )}
          </div>
          <TicketIllustration />
        </section>
        <footer className="site-footer">OUTPOST / TICKETS</footer>
      </main>
    );
  }

  if (reviewEvent) {
    const total = Number(reviewEvent.ticket_price) * reviewTickets;
    return (
      <main className="app-page">
        {signedInHeader}
        <section className="review-page">
          <button type="button" className="back-link" onClick={() => setReviewEvent(null)}>← Back to events</button>
          <p className="eyebrow">Reserve your tickets</p>
          <h1 className="display-heading review-heading">Review booking</h1>
          <p className="page-lede">Check the details before you confirm.</p>
          <div className="review-card">
            <h2>{reviewEvent.name}</h2>
            <p>{reviewEvent.venue} · {formatDate(reviewEvent.starts_at)}</p>
            <div className="review-rule" />
            <div className="review-row">
              <label htmlFor="review-tickets">Tickets</label>
              <select
                id="review-tickets"
                value={reviewTickets}
                onChange={(event) => setReviewTickets(Number(event.target.value))}
              >
                {Array.from({ length: Math.max(1, reviewEvent.seats_available) }, (_, index) => index + 1).slice(0, 10).map((count) => (
                  <option key={count} value={count}>{count} {count === 1 ? 'ticket' : 'tickets'}</option>
                ))}
              </select>
            </div>
            <p className="availability">{reviewEvent.seats_available} available · ${reviewEvent.ticket_price} per ticket</p>
            <div className="review-rule" />
            <div className="review-total"><span>Total</span><strong>${total.toFixed(2)}</strong></div>
          </div>
          <button type="button" className="primary-button wide" onClick={confirmBooking}>
            <span>Confirm booking</span><span aria-hidden="true">→</span>
          </button>
        </section>
        <footer className="site-footer">OUTPOST / TICKETS</footer>
      </main>
    );
  }

  if (confirmedBooking) {
    const event = confirmedBooking.event;
    return (
      <main className="app-page">
        {signedInHeader}
        <section className="success-page">
          <button type="button" className="back-link" onClick={() => { setConfirmedBooking(null); setActivePage('events'); }}>← Back to events</button>
          <p className="eyebrow">Booking update</p>
          <h1 className="display-heading">Booking confirmed</h1>
          <p className="page-lede">Your tickets are saved in My Bookings.</p>
          <div className="confirmed-card">
            <span className="confirmed-check" aria-hidden="true">✓</span>
            <h2>{event.name}</h2>
            <p>{event.venue} · {formatDate(event.starts_at)}</p>
            <div className="confirmed-rule" />
            <div className="confirmed-row"><span>Quantity</span><strong>{confirmedBooking.tickets} {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'}</strong></div>
            <div className="confirmed-row"><span>Total</span><strong>${confirmedBooking.total_price?.toFixed(2) || '0.00'}</strong></div>
            <span className="status-pill">Confirmed</span>
          </div>
          <button type="button" className="primary-button wide" onClick={() => { setConfirmedBooking(null); openBookings(); }}>
            <span>View My Bookings</span><span aria-hidden="true">→</span>
          </button>
        </section>
        <footer className="site-footer">OUTPOST / TICKETS</footer>
      </main>
    );
  }

  if (cancelCandidate) {
    return (
      <main className="app-page">
        {signedInHeader}
        <section className="success-page">
          <button type="button" className="back-link" onClick={() => setCancelCandidate(null)}>← Back to My Bookings</button>
          <p className="eyebrow">Manage your tickets</p>
          <h1 className="display-heading">Cancel booking?</h1>
          <p className="page-lede">This will release both tickets. This action can’t be undone.</p>
          <div className="confirm-card">
            <h2>{cancelCandidate.event_name}</h2>
            <p>{cancelCandidate.venue} · {formatDate(cancelCandidate.starts_at)}</p>
            <div className="confirmed-rule" />
            <div className="confirmed-row"><span>Quantity</span><strong>{cancelCandidate.tickets} {cancelCandidate.tickets === 1 ? 'ticket' : 'tickets'}</strong></div>
          </div>
          <button type="button" className="primary-button wide" onClick={confirmCancellation}>
            <span>Yes, cancel booking</span>
          </button>
          <button type="button" className="secondary-button wide" onClick={() => setCancelCandidate(null)}>Keep booking</button>
        </section>
        <footer className="site-footer">OUTPOST / TICKETS</footer>
      </main>
    );
  }

  if (cancelledBooking) {
    return (
      <main className="app-page">
        {signedInHeader}
        <section className="success-page">
          <button type="button" className="back-link" onClick={() => { setCancelledBooking(null); openBookings(); }}>← Back to My Bookings</button>
          <p className="eyebrow">Booking update</p>
          <h1 className="display-heading">Booking cancelled</h1>
          <p className="page-lede">Your tickets have been released and the booking stays in your history.</p>
          <div className="confirmed-card">
            <span className="confirmed-check" aria-hidden="true">✓</span>
            <h2>{cancelledBooking.event_name}</h2>
            <p>{cancelledBooking.venue} · {formatDate(cancelledBooking.starts_at)}</p>
            <div className="confirmed-rule" />
            <div className="confirmed-row"><span>Quantity</span><strong>{cancelledBooking.tickets} {cancelledBooking.tickets === 1 ? 'ticket' : 'tickets'}</strong></div>
            <span className="status-pill cancelled">Cancelled</span>
          </div>
          <button type="button" className="primary-button wide" onClick={() => { setCancelledBooking(null); openBookings(); }}>
            <span>View My Bookings</span><span aria-hidden="true">→</span>
          </button>
        </section>
        <footer className="site-footer">OUTPOST / TICKETS</footer>
      </main>
    );
  }

  return (
    <main className="app-page">
      {signedInHeader}

      {activePage === 'events' && (
        <section className="events-page">
          <div className="page-title-row">
            <div>
              <p className="eyebrow">The local event guide</p>
              <h1 className="display-heading">Upcoming events</h1>
              <p className="page-lede">Find something worth going out for.</p>
            </div>
            <div className="edition-card">
              <span>The June edition</span>
              <strong>11–13 June 2027</strong>
            </div>
          </div>

          <div className="search-row">
            <label className="search-field" htmlFor="event-search">
              <span aria-hidden="true">⌕</span>
              <input
                id="event-search"
                aria-label="Search events"
                type="search"
                value={eventSearch}
                onChange={(event) => searchEvents(event.target.value)}
                placeholder="Search by event name"
              />
            </label>
            <select
              className="category-select"
              aria-label="Category"
              value={category}
              onChange={(event) => chooseCategory(event.target.value)}
            >
              <option value="">All categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div className="lineup-heading">
            <p className="eyebrow">The lineup</p>
            <span>{events.length} {events.length === 1 ? 'event' : 'events'}</span>
          </div>

          {eventsLoading && <p className="loading-state" role="status">Loading events...</p>}
          {eventsError && <p className="status status-error" role="alert"><span aria-hidden="true">ⓘ</span>{eventsError}</p>}
          {!eventsLoading && !eventsError && events.length === 0 && (
            <div className="empty-state">
              <h2>No events found</h2>
              <p>Try another name or category.</p>
            </div>
          )}

          <div className="event-grid">
            {events.map((event, index) => (
              <article className="event-card" key={event.id}>
                <EventArtwork category={event.category} />
                <div className="event-card-body">
                  <p className="event-index">{event.category} / {String(index + 1).padStart(2, '0')}</p>
                  <h2>{event.name}</h2>
                  <div className="event-meta">
                    <p><span aria-hidden="true">▣</span>{formatDate(event.starts_at)}</p>
                    <p><span aria-hidden="true">⌖</span>{event.venue}</p>
                  </div>
                  <div className="event-rule" />
                  <div className="event-price-row">
                    <p><strong>${event.ticket_price}</strong> <span>/ ticket</span></p>
                    <p>{event.seats_available > 0 ? `${event.seats_available} seats left` : '0 seats left'}</p>
                  </div>
                  {event.seats_available > 0 ? (
                    <div className="event-action-row">
                      <select
                        aria-label={`Ticket count for ${event.name}`}
                        value={ticketCounts[event.id] ?? 1}
                        onChange={(changeEvent) =>
                          setTicketCounts((current) => ({
                            ...current,
                            [event.id]: Number(changeEvent.target.value),
                          }))
                        }
                      >
                        {Array.from({ length: Math.min(10, event.seats_available) }, (_, count) => count + 1).map((count) => (
                          <option key={count} value={count}>{count} {count === 1 ? 'ticket' : 'tickets'}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => openReview(event)}>
                        <span>Book</span><span aria-hidden="true">→</span>
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="sold-out" disabled>Sold out</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activePage === 'bookings' && (
        <section className="bookings-page">
          <div className="page-title-row">
            <div>
              <p className="eyebrow">Your ticket wallet</p>
              <h1 className="display-heading">My bookings</h1>
              <p className="page-lede">Review your tickets and manage upcoming plans.</p>
            </div>
          </div>
          <div className="lineup-heading">
            <p className="eyebrow">Booking history</p>
            <span>{bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'}</span>
          </div>
          {bookingsLoading && <p className="loading-state" role="status">Loading bookings...</p>}
          {bookingsError && <p className="status status-error" role="alert"><span aria-hidden="true">ⓘ</span>{bookingsError}</p>}
          {!bookingsLoading && !bookingsError && bookings.length === 0 && (
            <div className="empty-state">
              <h2>No bookings yet</h2>
              <p>Book an upcoming event and it will appear here.</p>
            </div>
          )}
          <div className="booking-list">
            {bookings.map((booking) => {
              const shortDate = formatShortDate(booking.starts_at);
              return (
                <article className="booking-card" key={booking.id}>
                  <div className="booking-date">
                    <span>{shortDate.weekday} / {new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(booking.starts_at))}</span>
                    <strong>{shortDate.day}</strong>
                  </div>
                  <div className="booking-main">
                    <span className={`booking-status ${booking.status}`}>{booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</span>
                    <h2>{booking.event_name}</h2>
                    <p>{booking.venue}</p>
                  </div>
                  <div className="booking-facts">
                    <p><span>Quantity</span><strong>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</strong></p>
                    <p><span>Total paid</span><strong>${booking.total_price?.toFixed ? booking.total_price.toFixed(2) : booking.total_price}</strong></p>
                    <p><span>Booked on</span><strong>{formatDate(booking.booked_at).replace(/ at /i, ', ')}</strong></p>
                  </div>
                  {booking.status === 'confirmed' ? (
                    <button type="button" className="cancel-button" onClick={() => setCancelCandidate(booking)}>
                      Cancel booking
                    </button>
                  ) : (
                    <span className="no-action">No action needed</span>
                  )}
                </article>
              );
            })}
          </div>
          <p className="booking-note">You can cancel a confirmed booking any time before the event begins.</p>
        </section>
      )}

      {activePage === 'manage' && (
        <section className="manage-page">
          <div className="page-title-row">
            <div>
              <p className="eyebrow">Outpost / Event operations</p>
              <h1 className="display-heading">Manage events</h1>
              <p className="page-lede">Publish events, edit the lineup and manage ticket availability.</p>
            </div>
            {userRole === 'admin' && <span className="admin-badge">Admin</span>}
          </div>

          {adminResult && (
            <div className={`admin-result ${adminResult.type}`}>
              <span aria-hidden="true">{adminResult.type === 'success' ? '✓' : 'ⓘ'}</span>
              <div><strong>{adminResult.title}</strong><p>{adminResult.detail}</p></div>
            </div>
          )}

          <div className="manage-layout">
            <form className="create-event-card" onSubmit={createEvent}>
              <h2>Create event</h2>
              <p>Add a new event to the public lineup.</p>
              <div className="form-grid">
                <TextField id="event-code" label="Event code" name="event_code" placeholder="e.g. JAZZ-0611" />
                <div className="field">
                  <label htmlFor="event-category">Category</label>
                  <select id="event-category" name="category" required defaultValue="">
                    <option value="" disabled>Select</option>
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </div>
                <TextField id="event-name" label="Event name" name="name" placeholder="e.g. After Hours Jazz" />
                <TextField id="event-venue" label="Venue" name="venue" placeholder="e.g. The Blue Room" />
                <TextField id="event-start" label="Date and time" name="starts_at" type="datetime-local" />
                <div className="form-grid two-small">
                  <TextField id="event-price" label="Ticket price (USD)" name="ticket_price" type="number" placeholder="0.00" />
                  <TextField id="event-seats" label="Seat count" name="seats_available" type="number" placeholder="0" />
                </div>
              </div>
              <button type="submit" className="primary-button"><span>+ Create event</span></button>
            </form>

            <div className="existing-events">
              <div className="existing-heading"><h2>Existing events</h2><span>{events.length} events</span></div>
              {events.length === 0 && <div className="empty-state compact"><h2>No events yet</h2></div>}
              {events.map((event) => (
                <article className="existing-event-card" key={event.id}>
                  <div className="existing-event-meta">
                    <span className={`category-tag ${String(event.category).toLowerCase()}`}>{String(event.category).toUpperCase()}</span>
                    <span className="event-code-tag">{event.event_code}</span>
                    {event.seats_available === 0
                      ? <span className="sold-label">Sold out</span>
                      : <span>{event.seats_available} seats</span>}
                  </div>
                  <h3>{event.name}</h3>
                  <p>{event.venue} · {formatDate(event.starts_at)} · ${event.ticket_price}</p>
                  <div className="existing-actions">
                    <button type="button" onClick={() => { setEventBeingUpdated(event); setActivePage('admin-update'); }}>Update</button>
                    <button type="button" onClick={() => { setEventToAddSeats(event); setActivePage('admin-seats'); }}>+ Add seats</button>
                    <button type="button" className="danger" onClick={() => { setEventToDelete(event); setActivePage('admin-delete'); }}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activePage === 'admin-update' && eventBeingUpdated && (
        <section className="operation-page">
          <button type="button" className="back-link" onClick={() => setActivePage('manage')}>← Back to Manage events</button>
          <p className="eyebrow">Event operations</p>
          <h1 className="display-heading">Update event</h1>
          <p className="page-lede">Edit the details shown in the public lineup.</p>
          <form className="operation-card" onSubmit={saveEventUpdate}>
            {adminResult && <div className={`admin-result ${adminResult.type}`}><strong>{adminResult.title}</strong></div>}
            <div className="form-grid">
              <TextField id="update-code" label="Event code" name="event_code" defaultValue={eventBeingUpdated.event_code} />
              <div className="field">
                <label htmlFor="update-category">Category</label>
                <select id="update-category" name="category" defaultValue={eventBeingUpdated.category}>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>
              <TextField id="update-name" label="Event name" name="name" defaultValue={eventBeingUpdated.name} />
              <TextField id="update-venue" label="Venue" name="venue" defaultValue={eventBeingUpdated.venue} />
              <TextField id="update-start" label="Date and time" name="starts_at" type="datetime-local" defaultValue={toDateTimeLocal(eventBeingUpdated.starts_at)} />
              <div className="form-grid two-small">
                <TextField id="update-price" label="Ticket price (USD)" name="ticket_price" type="number" defaultValue={eventBeingUpdated.ticket_price} />
                <TextField id="update-seats" label="Seat count" name="seats_available" type="number" defaultValue={eventBeingUpdated.seats_available} />
              </div>
            </div>
            <input type="hidden" name="id" value={eventBeingUpdated.id} />
            <button type="submit" className="primary-button"><span>Save changes</span><span aria-hidden="true">→</span></button>
            <button type="button" className="secondary-button" onClick={() => setActivePage('manage')}>Discard changes</button>
          </form>
        </section>
      )}

      {activePage === 'admin-seats' && eventToAddSeats && (
        <section className="operation-page">
          <button type="button" className="back-link" onClick={() => setActivePage('manage')}>← Back to Manage events</button>
          <p className="eyebrow">Event operations</p>
          <h1 className="display-heading">Add seats</h1>
          <p className="page-lede">Increase ticket availability for this event.</p>
          <form className="operation-card seats-card" onSubmit={saveAddedSeats}>
            <div className="operation-event-summary">
              <span className="category-tag">{String(eventToAddSeats.event_code).toUpperCase()}</span>
              <h2>{eventToAddSeats.name}</h2>
              <p>{eventToAddSeats.venue} · {formatDate(eventToAddSeats.starts_at)}</p>
              <div className="review-rule" />
              <p className="availability">{eventToAddSeats.seats_available} seats currently available</p>
            </div>
            <TextField id="additional-seats" label="Additional seats" name="seats" type="number" placeholder="10" />
            <button type="submit" className="primary-button"><span>+ Confirm and add seats</span></button>
            <button type="button" className="secondary-button" onClick={() => setActivePage('manage')}>Cancel</button>
          </form>
        </section>
      )}

      {activePage === 'admin-delete' && eventToDelete && (
        <section className="operation-page">
          <button type="button" className="back-link" onClick={() => setActivePage('manage')}>← Back to Manage events</button>
          <p className="eyebrow">Event operations</p>
          <h1 className="display-heading">Delete event?</h1>
          <p className="page-lede">This removes the event from the public lineup and can’t be undone.</p>
          <div className="operation-card">
            <div className="operation-event-summary">
              <span className="category-tag">{String(eventToDelete.event_code).toUpperCase()}</span>
              <h2>{eventToDelete.name}</h2>
              <p>{eventToDelete.venue} · {formatDate(eventToDelete.starts_at)}</p>
            </div>
            <button type="button" className="primary-button danger-button" onClick={confirmDeleteEvent}>Delete event</button>
            <button type="button" className="secondary-button" onClick={() => setActivePage('manage')}>Keep event</button>
          </div>
        </section>
      )}

      <footer className="site-footer">
        OUTPOST / TICKETS
        {activePage.startsWith('admin') && <span>Event operations</span>}
      </footer>
    </main>
  );
}
