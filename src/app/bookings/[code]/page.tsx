import Link from "next/link";
import { format } from "date-fns";
import { notFound } from "next/navigation";
import { formatCurrencyINR } from "@/lib/cinema";
import { getBookingByCode } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ code: string }>;
};

export default async function BookingDetailsPage({ params }: Props) {
  const { code } = await params;
  const booking = await getBookingByCode(code);

  if (!booking) {
    notFound();
  }

  return (
    <main className="app-shell py-8 md:py-12">
      <section className="card mx-auto max-w-2xl p-5 md:p-7">
        <p className="pill inline-flex">Booking Confirmed</p>
        <h1 className="mt-4 text-2xl font-semibold">{booking.show.movie.title}</h1>
        <p className="mt-1 text-sm text-(--muted)">
          {format(booking.show.startAt, "EEE, dd MMM yyyy - hh:mm a")} • {booking.show.screen.name}
        </p>
        <p className="mt-1 text-xs uppercase tracking-wide text-(--muted)">Night booking pass</p>

        <div className="mt-5 grid gap-3 rounded-lg border border-(--line) p-4 text-sm md:grid-cols-2">
          <div>
            <p className="text-(--muted)">Confirmation code</p>
            <p className="font-mono text-base">{booking.confirmationCode}</p>
          </div>
          <div>
            <p className="text-(--muted)">Customer</p>
            <p>{booking.customerName}</p>
          </div>
          <div>
            <p className="text-(--muted)">Seats</p>
            <p className="font-mono">
              {booking.seats.map((item) => `${item.seat.rowLabel}${item.seat.seatNumber}`).join(", ")}
            </p>
          </div>
          <div>
            <p className="text-(--muted)">Amount paid</p>
            <p>{formatCurrencyINR(booking.totalAmount)}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/" className="btn-primary">
            Book Another Show
          </Link>
          <Link href="/admin" className="btn-ghost">
            Go to Admin
          </Link>
        </div>
        <p className="mt-4 text-xs text-(--muted)">
          Ticket QR file path: {booking.ticket?.filePath ?? "Not uploaded (set GCP bucket env to enable)"}
        </p>
      </section>
    </main>
  );
}
