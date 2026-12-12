import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from './App.jsx';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('registration screen', () => {
  it('shows the fields needed to create an account', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /create an account/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /register/i }),
    ).toBeInTheDocument();
  });

  it('submits registration details and confirms account creation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 1,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);

    fireEvent.change(screen.getByLabelText(/name/i), {
      target: { value: 'Ada Lovelace' },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'SecurePass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            name: 'Ada Lovelace',
            email: 'ada@example.com',
            password: 'SecurePass123!',
          }),
        }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      /account created/i,
    );
  });
});

describe('sign-in screen', () => {
  it('lets existing users switch from registration to sign in', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      screen.getByRole('heading', { name: /welcome back/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /log in/i }),
    ).toBeInTheDocument();
  });
});

describe('event dashboard', () => {
  it('shows upcoming event cards for a signed-in user', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 1,
            event_code: 'CONCERT-001',
            name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            ticket_price: 75,
            seats_available: 500,
          },
        ],
      }),
    );

    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /upcoming events/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Summer Concert')).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^book$/i })).toBeInTheDocument();
  });

  it('searches events by name', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 1,
            event_code: 'CONCERT-001',
            name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            ticket_price: 75,
            seats_available: 500,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [],
      });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByText('Summer Concert');

    fireEvent.change(screen.getByRole('searchbox', { name: /search events/i }), {
      target: { value: 'Jazz' },
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/search?name=Jazz',
        expect.objectContaining({
          headers: { Authorization: 'Bearer test-token' },
        }),
      );
    });
  });

  it('books tickets from an event card', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 1,
            event_code: 'CONCERT-001',
            name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            ticket_price: 75,
            seats_available: 500,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          id: 1,
          event_id: 1,
          tickets: 2,
          total_price: 150,
          status: 'confirmed',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByText('Summer Concert');

    fireEvent.change(screen.getByLabelText(/ticket count/i), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^book$/i }));

    expect(
      await screen.findByRole('heading', { name: /review booking/i }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /confirm booking/i }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/1/book',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
          body: JSON.stringify({ tickets: 2 }),
        }),
      );
    });
    expect(
      await screen.findByRole('heading', { name: /booking confirmed/i }),
    ).toBeInTheDocument();
  });

  it('shows the logged-in user bookings and cancellation controls', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 11,
            event_id: 1,
            event_code: 'CONCERT-001',
            event_name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            tickets: 2,
            total_price: 150,
            booked_at: '2030-01-01T12:00:00+00:00',
            status: 'confirmed',
          },
        ],
      });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByRole('heading', { name: /upcoming events/i });

    fireEvent.click(
      screen.getByRole('button', { name: /my bookings/i }),
    );

    expect(
      await screen.findByRole('heading', { name: /my bookings/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Summer Concert')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /cancel/i }),
    ).toBeInTheDocument();
  });

  it('shows admin event management controls to an admin', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    localStorage.setItem('ticketnest_user_role', 'admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [],
      }),
    );

    render(<App />);
    await screen.findByRole('heading', { name: /upcoming events/i });

    fireEvent.click(
      screen.getByRole('button', { name: /^manage$/i }),
    );

    expect(
      await screen.findByRole('heading', { name: /manage events/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/event code/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /create event/i }),
    ).toBeInTheDocument();
  });

  it('shows update, delete, and add-seats controls for an existing event', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    localStorage.setItem('ticketnest_user_role', 'admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 1,
            event_code: 'CONCERT-001',
            name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            ticket_price: 75,
            seats_available: 500,
          },
        ],
      }),
    );

    render(<App />);
    await screen.findByRole('heading', { name: /upcoming events/i });
    fireEvent.click(
      screen.getByRole('button', { name: /^manage$/i }),
    );

    expect(
      await screen.findByRole('heading', { name: /manage events/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /update/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add seats/i })).toBeInTheDocument();
  });

  it('posts added seats from an existing event card', async () => {
    localStorage.setItem('ticketnest_access_token', 'test-token');
    localStorage.setItem('ticketnest_user_role', 'admin');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 1,
            event_code: 'CONCERT-001',
            name: 'Summer Concert',
            venue: 'City Arena',
            category: 'concert',
            starts_at: '2030-07-15T19:30:00+00:00',
            ticket_price: 75,
            seats_available: 500,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 1,
          event_code: 'CONCERT-001',
          name: 'Summer Concert',
          venue: 'City Arena',
          category: 'concert',
          starts_at: '2030-07-15T19:30:00+00:00',
          ticket_price: 75,
          seats_available: 510,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [],
      });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByRole('heading', { name: /upcoming events/i });
    fireEvent.click(
      screen.getByRole('button', { name: /^manage$/i }),
    );
    await screen.findByRole('heading', { name: /manage events/i });

    fireEvent.click(
      screen.getByRole('button', { name: /\+ add seats/i }),
    );
    await screen.findByRole('heading', { name: /^add seats$/i });

    fireEvent.change(screen.getByLabelText(/additional seats/i), {
      target: { value: '10' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /confirm and add seats/i }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/1/add-seats',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ seats: 10 }),
        }),
      );
    });
  });
});
