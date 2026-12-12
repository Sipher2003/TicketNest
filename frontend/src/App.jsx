export default function App() {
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
            <div className="mb-8">
              <h2 className="text-2xl font-semibold tracking-tight">
                Create your account
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Join TicketNest to discover and book upcoming events.
              </p>
            </div>

            <form
              className="space-y-5"
              onSubmit={(event) => event.preventDefault()}
            >
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-200"
                  htmlFor="name"
                >
                  Name
                </label>
                <input
                  autoComplete="name"
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                  id="name"
                  name="name"
                  placeholder="Your name"
                  required
                  type="text"
                />
              </div>
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-200"
                  htmlFor="email"
                >
                  Email
                </label>
                <input
                  autoComplete="email"
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                  id="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  type="email"
                />
              </div>
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-200"
                  htmlFor="password"
                >
                  Password
                </label>
                <input
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                  id="password"
                  name="password"
                  placeholder="Create a password"
                  required
                  type="password"
                />
              </div>
              <button
                className="w-full rounded-xl bg-indigo-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:ring-offset-2 focus:ring-offset-slate-950"
                type="submit"
              >
                Register
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
