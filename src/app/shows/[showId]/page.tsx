import Link from "next/link";
import { format } from "date-fns";
import { notFound } from "next/navigation";
import { SeatBookingPanel } from "@/components/seat-booking-panel";
import { toShowDetailsApi } from "@/lib/serializers";
import { getShowById } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ showId: string }>;
};

export default async function ShowPage({ params }: Props) {
  const { showId } = await params;
  const show = await getShowById(showId);

  if (!show) {
    notFound();
  }

  return (
    <main className="app-shell flex flex-col gap-6 py-8 md:py-12">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/" className="text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
            ← Back to movies
          </Link>
          <h1 className="mt-2 text-2xl font-semibold">{show.movie.title}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {format(show.startAt, "EEE, dd MMM - hh:mm a")} • {show.screen.name}
          </p>
          <p className="mt-1 text-xs uppercase tracking-wide text-[var(--muted)]">Select seats and confirm booking</p>
        </div>
      </div>

      <SeatBookingPanel show={toShowDetailsApi(show)} />
    </main>
  );
}
