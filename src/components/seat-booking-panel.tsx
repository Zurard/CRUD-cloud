"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SeatState } from "@prisma/client";
import { formatCurrencyINR } from "@/lib/cinema";
import { ShowDetailsApi } from "@/types/cinema";

type Props = {
  show: ShowDetailsApi;
};

type BookingResponse = {
  confirmationCode: string;
  message?: string;
};

export function SeatBookingPanel({ show }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [lockToken] = useState(() => crypto.randomUUID());
  const [lockUntil, setLockUntil] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const seatById = useMemo(() => {
    return new Map(show.seats.map((seat) => [seat.id, seat]));
  }, [show.seats]);

  const selectedSeats = selected.map((id) => seatById.get(id)).filter(Boolean);
  const total = selectedSeats.reduce((sum, seat) => sum + (seat?.price ?? 0), 0);

  async function lockSeats() {
    if (selected.length === 0) {
      setMessage("Select at least one seat to continue.");
      return;
    }

    setLoading(true);
    setMessage(null);

    const response = await fetch(`/api/shows/${show.id}/locks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seatIds: selected,
        lockToken,
      }),
    });

    const payload = await response.json();
    setLoading(false);

    if (!response.ok) {
      setMessage(payload.message ?? "Could not lock selected seats.");
      router.refresh();
      return;
    }

    setLockUntil(payload.lockUntil);
    setMessage("Seats locked. Complete mock payment now.");
  }

  async function completeBooking() {
    if (!lockUntil) {
      setMessage("Lock seats first before payment.");
      return;
    }

    if (customerName.trim().length < 2 || customerEmail.trim().length < 5) {
      setMessage("Enter valid name and email.");
      return;
    }

    setLoading(true);
    setMessage(null);

    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showId: show.id,
        seatIds: selected,
        lockToken,
        customerName,
        customerEmail,
      }),
    });

    const payload = (await response.json()) as BookingResponse;
    setLoading(false);

    if (!response.ok || !payload.confirmationCode) {
      setMessage(payload.message ?? "Booking failed. Try again.");
      router.refresh();
      return;
    }

    router.push(`/bookings/${payload.confirmationCode}`);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="card overflow-hidden p-4">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-[var(--muted)]">Screen this side</p>
          <button className="btn-ghost text-sm" onClick={() => router.refresh()} type="button">
            Refresh Seats
          </button>
        </div>
        <div className="mb-5 rounded-md border border-[var(--line)] bg-black/20 py-2 text-center text-xs tracking-[0.28em] text-[var(--muted)]">
          SCREEN
        </div>

        <div className="space-y-2">
          {Array.from(new Set(show.seats.map((seat) => seat.rowLabel))).map((row) => {
            const rowSeats = show.seats.filter((seat) => seat.rowLabel === row);
            return (
              <div key={row} className="grid grid-cols-[24px_1fr] items-center gap-2">
                <span className="text-xs text-[var(--muted)]">{row}</span>
                <div className="grid grid-cols-10 gap-1.5">
                  {rowSeats.map((seat) => {
                    const isSelected = selected.includes(seat.id);
                    const isBlocked = seat.state === SeatState.BOOKED || seat.state === SeatState.LOCKED;

                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={isBlocked}
                        className="seat"
                        data-state={seat.state}
                        data-selected={isSelected}
                        onClick={() => {
                          if (isBlocked) {
                            return;
                          }

                          setSelected((current) =>
                            current.includes(seat.id)
                              ? current.filter((item) => item !== seat.id)
                              : [...current, seat.id],
                          );
                        }}
                        title={`${row}${seat.seatNumber} - ${seat.priceLabel}`}
                      >
                        {seat.seatNumber}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <aside className="card p-4">
        <h2 className="text-lg font-semibold">Checkout</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Mock payment only for college demo.</p>

        <div className="mt-4 rounded-md border border-[var(--line)] p-3 text-sm">
          <p className="text-[var(--muted)]">Selected seats</p>
          <p className="mt-1 font-mono text-sm">
            {selectedSeats.length
              ? selectedSeats
                  .map((seat) => `${seat?.rowLabel}${seat?.seatNumber}`)
                  .filter(Boolean)
                  .join(", ")
              : "No seats selected"}
          </p>
          <p className="mt-3 text-[var(--muted)]">Total</p>
          <p className="text-lg font-semibold">{formatCurrencyINR(total)}</p>
        </div>

        <div className="mt-4 space-y-2">
          <input
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="Customer name"
            className="w-full rounded-md border border-[var(--line)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <input
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            placeholder="Email"
            type="email"
            className="w-full rounded-md border border-[var(--line)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="mt-4 flex gap-2">
          <button className="btn-ghost flex-1" type="button" onClick={lockSeats} disabled={loading}>
            {loading ? "Processing..." : "Lock Seats"}
          </button>
          <button className="btn-primary flex-1" type="button" onClick={completeBooking} disabled={loading}>
            Pay & Confirm
          </button>
        </div>

        {lockUntil ? (
          <p className="mt-3 text-xs text-[var(--muted)]">
            Lock valid until {new Date(lockUntil).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
          </p>
        ) : null}
        {message ? <p className="mt-3 text-sm text-[var(--accent)]">{message}</p> : null}
      </aside>
    </div>
  );
}
