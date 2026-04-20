import Link from "next/link";
import { addMinutes, isValid, parseISO } from "date-fns";
import { format } from "date-fns";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formatCurrencyINR } from "@/lib/cinema";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createShowSchema = z.object({
  movieId: z.string().min(1),
  screenId: z.string().min(1),
  startAt: z.string().min(1),
  basePrice: z.coerce.number().int().min(100).max(2000),
});

const deleteShowSchema = z.object({
  showId: z.string().min(1),
});

export default async function AdminPage() {
  async function createShow(formData: FormData) {
    "use server";

    const parsed = createShowSchema.safeParse({
      movieId: formData.get("movieId"),
      screenId: formData.get("screenId"),
      startAt: formData.get("startAt"),
      basePrice: formData.get("basePrice"),
    });

    if (!parsed.success) {
      return;
    }

    const startAt = parseISO(parsed.data.startAt);

    if (!isValid(startAt)) {
      return;
    }

    await prisma.$transaction(async (tx) => {
      const [movie, screenSeats] = await Promise.all([
        tx.movie.findUnique({
          where: { id: parsed.data.movieId },
          select: { id: true, durationMin: true },
        }),
        tx.seat.findMany({
          where: { screenId: parsed.data.screenId },
          select: { id: true },
        }),
      ]);

      if (!movie || screenSeats.length === 0) {
        return;
      }

      const show = await tx.show.create({
        data: {
          movieId: parsed.data.movieId,
          screenId: parsed.data.screenId,
          startAt,
          endAt: addMinutes(startAt, movie.durationMin + 15),
          basePrice: parsed.data.basePrice,
        },
      });

      await tx.showSeatStatus.createMany({
        data: screenSeats.map((seat) => ({
          showId: show.id,
          seatId: seat.id,
        })),
      });
    });

    revalidatePath("/");
    revalidatePath("/admin");
  }

  async function deleteShow(formData: FormData) {
    "use server";

    const parsed = deleteShowSchema.safeParse({
      showId: formData.get("showId"),
    });

    if (!parsed.success) {
      return;
    }

    const bookingCount = await prisma.booking.count({
      where: { showId: parsed.data.showId },
    });

    if (bookingCount > 0) {
      return;
    }

    await prisma.show.delete({
      where: { id: parsed.data.showId },
    });

    revalidatePath("/");
    revalidatePath("/admin");
  }

  const [shows, movies, screens, bookingStats, recentBookings] = await Promise.all([
    prisma.show.findMany({
      orderBy: { startAt: "asc" },
      take: 24,
      include: {
        movie: true,
        screen: true,
      },
    }),
    prisma.movie.findMany({
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        durationMin: true,
      },
    }),
    prisma.screen.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
      },
    }),
    prisma.booking.aggregate({
      _sum: {
        totalAmount: true,
      },
      _count: {
        _all: true,
      },
    }),
    prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        show: {
          include: {
            movie: true,
          },
        },
      },
    }),
  ]);

  return (
    <main className="app-shell flex flex-col gap-5 py-8 md:py-12">
      <div className="flex items-end justify-between">
        <div>
          <p className="pill inline-flex">Admin</p>
          <h1 className="mt-3 text-2xl font-semibold">Operations Dashboard</h1>
        </div>
        <Link href="/" className="btn-ghost text-sm">
          Back to booking
        </Link>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="card p-4">
          <p className="text-sm text-(--muted)">Total bookings</p>
          <h2 className="mt-2 text-2xl font-semibold">{bookingStats._count._all}</h2>
        </article>
        <article className="card p-4">
          <p className="text-sm text-(--muted)">Gross revenue</p>
          <h2 className="mt-2 text-2xl font-semibold">{formatCurrencyINR(bookingStats._sum.totalAmount ?? 0)}</h2>
        </article>
        <article className="card p-4">
          <p className="text-sm text-(--muted)">Upcoming shows</p>
          <h2 className="mt-2 text-2xl font-semibold">{shows.length}</h2>
        </article>
      </section>

      <section className="card p-4">
        <h2 className="text-lg font-semibold">Create Show</h2>
        <form action={createShow} className="mt-3 grid gap-3 md:grid-cols-5 md:items-end">
          <label className="md:col-span-2">
            <span className="mb-1 block text-xs uppercase tracking-wide text-(--muted)">Movie</span>
            <select
              name="movieId"
              required
              className="w-full rounded-md border border-(--line) bg-(--surface) px-3 py-2 text-sm outline-none focus:border-(--accent)"
            >
              {movies.map((movie) => (
                <option key={movie.id} value={movie.id}>
                  {movie.title} ({movie.durationMin}m)
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1 block text-xs uppercase tracking-wide text-(--muted)">Screen</span>
            <select
              name="screenId"
              required
              className="w-full rounded-md border border-(--line) bg-(--surface) px-3 py-2 text-sm outline-none focus:border-(--accent)"
            >
              {screens.map((screen) => (
                <option key={screen.id} value={screen.id}>
                  {screen.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1 block text-xs uppercase tracking-wide text-(--muted)">Start</span>
            <input
              type="datetime-local"
              name="startAt"
              required
              className="w-full rounded-md border border-(--line) bg-(--surface) px-3 py-2 text-sm outline-none focus:border-(--accent)"
            />
          </label>

          <label>
            <span className="mb-1 block text-xs uppercase tracking-wide text-(--muted)">Base Price (₹)</span>
            <div className="flex gap-2">
              <input
                type="number"
                name="basePrice"
                min={100}
                max={2000}
                step={10}
                defaultValue={260}
                required
                className="w-full rounded-md border border-(--line) bg-(--surface) px-3 py-2 text-sm outline-none focus:border-(--accent)"
              />
              <button className="btn-primary" type="submit">
                Add
              </button>
            </div>
          </label>
        </form>
      </section>

      <section className="card p-4">
        <h2 className="text-lg font-semibold">Show Schedule</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-175 text-left text-sm">
            <thead className="text-(--muted)">
              <tr>
                <th className="py-2">Movie</th>
                <th className="py-2">Screen</th>
                <th className="py-2">Start</th>
                <th className="py-2">Price</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shows.map((show) => (
                <tr key={show.id} className="border-t border-(--line)">
                  <td className="py-2">{show.movie.title}</td>
                  <td className="py-2 text-(--muted)">{show.screen.name}</td>
                  <td className="py-2 text-(--muted)">{format(show.startAt, "dd MMM, hh:mm a")}</td>
                  <td className="py-2 text-(--muted)">{formatCurrencyINR(show.basePrice)}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-3">
                      <Link className="text-(--accent)" href={`/shows/${show.id}`}>
                        Open
                      </Link>
                      <form action={deleteShow}>
                        <input type="hidden" name="showId" value={show.id} />
                        <button className="text-(--danger)" type="submit">
                          Remove
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-(--muted)">Shows with bookings are protected from removal.</p>
      </section>

      <section className="card p-4">
        <h2 className="text-lg font-semibold">Recent Bookings</h2>
        <div className="mt-3 grid gap-3">
          {recentBookings.length ? (
            recentBookings.map((booking) => (
              <article key={booking.id} className="rounded-md border border-(--line) p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono">{booking.confirmationCode}</p>
                  <p className="text-(--muted)">{formatCurrencyINR(booking.totalAmount)}</p>
                </div>
                <p className="mt-1">{booking.show.movie.title}</p>
                <p className="mt-1 text-(--muted)">{booking.customerName}</p>
              </article>
            ))
          ) : (
            <p className="text-sm text-(--muted)">No bookings yet.</p>
          )}
        </div>
      </section>
    </main>
  );
}
