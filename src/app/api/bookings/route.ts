import { randomUUID } from "node:crypto";
import { SeatState } from "@prisma/client";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { isSeatBookable, resolveSeatPrice } from "@/lib/cinema";
import { insertAnalyticsIfConfigured, publishBookingEventIfConfigured, uploadTicketIfConfigured } from "@/lib/gcp";
import { prisma } from "@/lib/prisma";

const bookingSchema = z.object({
  showId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(8),
  lockToken: z.string().min(8).max(120),
  customerName: z.string().min(2).max(80),
  customerEmail: z.string().email(),
});

function code() {
  const value = Math.floor(100000 + Math.random() * 900000);
  return `NOC-${value}`;
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = bookingSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid booking payload" }, { status: 400 });
  }

  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const show = await tx.show.findUnique({
        where: { id: parsed.data.showId },
        include: {
          movie: true,
        },
      });

      if (!show) {
        throw new Error("Show does not exist");
      }

      const seatStates = await tx.showSeatStatus.findMany({
        where: {
          showId: parsed.data.showId,
          seatId: {
            in: parsed.data.seatIds,
          },
        },
        include: {
          seat: true,
        },
      });

      if (seatStates.length !== parsed.data.seatIds.length) {
        throw new Error("Some seats are invalid");
      }

      for (const seatState of seatStates) {
        const ok = isSeatBookable(
          seatState.state,
          seatState.lockedUntil,
          seatState.lockedBy,
          parsed.data.lockToken,
          now,
        );

        if (!ok) {
          throw new Error("Some selected seats are not available");
        }
      }

      const totalAmount = seatStates.reduce((sum, seatState) => {
        return sum + resolveSeatPrice(show.basePrice, seatState.seat.category);
      }, 0);

      const confirmationCode = code();

      const booking = await tx.booking.create({
        data: {
          showId: parsed.data.showId,
          customerName: parsed.data.customerName,
          customerEmail: parsed.data.customerEmail,
          totalAmount,
          confirmationCode,
          seats: {
            create: seatStates.map((seatState) => ({
              seatId: seatState.seatId,
            })),
          },
          payment: {
            create: {
              amount: totalAmount,
              paymentRef: `MOCK-${randomUUID().slice(0, 12).toUpperCase()}`,
              status: "SUCCESS",
            },
          },
        },
      });

      await tx.showSeatStatus.updateMany({
        where: {
          showId: parsed.data.showId,
          seatId: { in: parsed.data.seatIds },
        },
        data: {
          state: SeatState.BOOKED,
          bookingId: booking.id,
          lockedBy: null,
          lockedAt: null,
          lockedUntil: null,
        },
      });

      const qrData = JSON.stringify({
        bookingId: booking.id,
        confirmationCode: booking.confirmationCode,
        customerEmail: booking.customerEmail,
      });

      const qrDataUrl = await QRCode.toDataURL(qrData, {
        width: 280,
        margin: 1,
      });

      const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, "");
      const qrBuffer = Buffer.from(qrBase64, "base64");

      const filePath = await uploadTicketIfConfigured(
        `tickets/${booking.confirmationCode}.png`,
        qrBuffer,
        "image/png",
      );

      const ticket = await tx.ticket.create({
        data: {
          bookingId: booking.id,
          qrData,
          filePath,
        },
      });

      return {
        booking,
        ticket,
        show,
        seatLabels: seatStates.map((seatState) => `${seatState.seat.rowLabel}${seatState.seat.seatNumber}`),
      };
    });

    await Promise.allSettled([
      publishBookingEventIfConfigured({
        eventType: "BOOKING_CONFIRMED",
        bookingId: result.booking.id,
        confirmationCode: result.booking.confirmationCode,
        showId: result.booking.showId,
        amount: result.booking.totalAmount,
        seatCount: parsed.data.seatIds.length,
        eventAt: now.toISOString(),
      }),
      insertAnalyticsIfConfigured({
        booking_id: result.booking.id,
        confirmation_code: result.booking.confirmationCode,
        movie_title: result.show.movie.title,
        show_id: result.booking.showId,
        amount: result.booking.totalAmount,
        seat_count: parsed.data.seatIds.length,
        created_at: now.toISOString(),
      }),
    ]);

    return NextResponse.json(
      {
        bookingId: result.booking.id,
        confirmationCode: result.booking.confirmationCode,
        amount: result.booking.totalAmount,
        customerName: result.booking.customerName,
        seatLabels: result.seatLabels,
        ticketFilePath: result.ticket.filePath,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Booking failed";
    return NextResponse.json({ message }, { status: 409 });
  }
}
