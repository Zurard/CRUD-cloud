import { SeatState } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatCurrencyINR, resolveSeatPrice } from "@/lib/cinema";

export async function getHomeData() {
  const movies = await prisma.movie.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      shows: {
        where: {
          startAt: {
            gte: new Date(),
          },
        },
        orderBy: { startAt: "asc" },
        include: {
          screen: true,
        },
        take: 6,
      },
    },
  });

  return movies;
}

export async function getShowById(showId: string) {
  const show = await prisma.show.findUnique({
    where: { id: showId },
    include: {
      movie: true,
      screen: {
        include: {
          seats: {
            orderBy: [{ rowLabel: "asc" }, { seatNumber: "asc" }],
          },
        },
      },
      seatStates: true,
    },
  });

  if (!show) {
    return null;
  }

  const now = new Date();
  const seatStateById = new Map(show.seatStates.map((seatState) => [seatState.seatId, seatState]));

  const seats = show.screen.seats.map((seat) => {
    const seatState = seatStateById.get(seat.id);
    const isExpiredLock =
      seatState?.state === SeatState.LOCKED && seatState.lockedUntil && seatState.lockedUntil < now;
    const effectiveState = isExpiredLock ? SeatState.AVAILABLE : seatState?.state ?? SeatState.AVAILABLE;
    const price = resolveSeatPrice(show.basePrice, seat.category);

    return {
      id: seat.id,
      rowLabel: seat.rowLabel,
      seatNumber: seat.seatNumber,
      category: seat.category,
      price,
      priceLabel: formatCurrencyINR(price),
      state: effectiveState,
      lockedUntil: isExpiredLock ? null : seatState?.lockedUntil ?? null,
    };
  });

  return {
    id: show.id,
    startAt: show.startAt,
    endAt: show.endAt,
    basePrice: show.basePrice,
    movie: show.movie,
    screen: {
      id: show.screen.id,
      name: show.screen.name,
    },
    seats,
  };
}

export async function getBookingByCode(code: string) {
  return prisma.booking.findUnique({
    where: { confirmationCode: code },
    include: {
      show: {
        include: {
          movie: true,
          screen: true,
        },
      },
      seats: {
        include: {
          seat: true,
        },
      },
      ticket: true,
      payment: true,
    },
  });
}
