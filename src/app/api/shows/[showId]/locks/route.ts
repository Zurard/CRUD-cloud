import { SeatState } from "@prisma/client";
import { addMinutes } from "date-fns";
import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCK_WINDOW_MINUTES } from "@/lib/cinema";
import { prisma } from "@/lib/prisma";

const lockSchema = z.object({
  seatIds: z.array(z.string().min(1)).min(1).max(8),
  lockToken: z.string().min(8).max(120),
});

type Params = {
  params: Promise<{ showId: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { showId } = await params;
  const body = await request.json();
  const parsed = lockSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const now = new Date();
  const lockUntil = addMinutes(now, LOCK_WINDOW_MINUTES);

  try {
    await prisma.$transaction(async (tx) => {
      const seatStates = await tx.showSeatStatus.findMany({
        where: {
          showId,
          seatId: { in: parsed.data.seatIds },
        },
      });

      if (seatStates.length !== parsed.data.seatIds.length) {
        throw new Error("One or more seats are invalid");
      }

      const blocked = seatStates.find((seatState) => {
        if (seatState.state === SeatState.BOOKED) {
          return true;
        }

        if (seatState.state === SeatState.AVAILABLE) {
          return false;
        }

        if (seatState.lockedBy === parsed.data.lockToken) {
          return false;
        }

        return !seatState.lockedUntil || seatState.lockedUntil > now;
      });

      if (blocked) {
        throw new Error("One or more seats are already locked/booked");
      }

      await tx.showSeatStatus.updateMany({
        where: {
          showId,
          seatId: { in: parsed.data.seatIds },
        },
        data: {
          state: SeatState.LOCKED,
          lockedBy: parsed.data.lockToken,
          lockedAt: now,
          lockedUntil: lockUntil,
        },
      });
    });

    return NextResponse.json({
      showId,
      lockToken: parsed.data.lockToken,
      lockUntil: lockUntil.toISOString(),
      seatIds: parsed.data.seatIds,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not lock seats";
    return NextResponse.json({ message }, { status: 409 });
  }
}
