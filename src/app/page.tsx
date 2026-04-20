import Link from "next/link";
import { format } from "date-fns";
import { formatCurrencyINR } from "@/lib/cinema";
import { getHomeData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const movies = await getHomeData();

  return (
    <main className="app-shell flex flex-col gap-8 py-8 md:py-12">
      <section className="card px-5 py-5 md:px-7 md:py-7">
        <div className="mb-4 flex flex-wrap gap-2">
          <p className="pill inline-flex">Single Hall Demo</p>
          <p className="pill inline-flex">District Style</p>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">Night Owl Cinema</h1>
        <p className="mt-3 max-w-2xl text-sm text-(--muted) md:text-base">
          Book seats in under a minute with a blue-night booking experience. This project runs on Next.js
          with Cloud SQL, Cloud Storage, Pub/Sub, and BigQuery.
        </p>
        <div className="mt-6 flex gap-3">
          <Link className="btn-primary" href="#now-showing">
            Book Tickets
          </Link>
          <Link className="btn-ghost" href="/admin">
            Admin View
          </Link>
        </div>
      </section>

      <section id="now-showing" className="flex flex-col gap-4">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold md:text-2xl">Now Showing</h2>
          <p className="text-xs text-(--muted)">All prices start from {formatCurrencyINR(260)}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {movies.map((movie) => (
            <article key={movie.id} className="card p-4 transition-colors hover:border-(--accent)">
              <div className="mb-3 flex flex-wrap gap-2">
                <span className="pill">{movie.genre}</span>
                <span className="pill">{movie.language}</span>
                <span className="pill">{movie.rating}</span>
              </div>
              <h3 className="text-lg font-semibold">{movie.title}</h3>
              <p className="mt-2 line-clamp-3 min-h-14.5 text-sm text-(--muted)">{movie.synopsis}</p>
              <p className="mt-3 text-xs uppercase tracking-wide text-(--muted)">{movie.durationMin} min</p>

              <div className="mt-4 flex flex-col gap-2 border-t border-(--line) pt-4">
                {movie.shows.length === 0 ? (
                  <p className="text-sm text-(--muted)">No upcoming shows</p>
                ) : (
                  movie.shows.map((show) => (
                    <Link
                      key={show.id}
                      href={`/shows/${show.id}`}
                      className="flex items-center justify-between rounded-md border border-(--line) px-3 py-2 text-sm hover:border-(--accent)"
                    >
                      <span>{format(show.startAt, "EEE, dd MMM - hh:mm a")}</span>
                      <span className="text-(--muted)">{show.screen.name}</span>
                    </Link>
                  ))
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
