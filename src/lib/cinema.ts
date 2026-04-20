import { SeatState } from "@prisma/client";

export const LOCK_WINDOW_MINUTES = 5;

export const seatCategoryMultiplier: Record<string, number> = {
  PREMIUM: 1.5,
  REGULAR: 1,
  ECONOMY: 0.8,
};

export function resolveSeatPrice(basePrice: number, category: string): number {
  const multiplier = seatCategoryMultiplier[category] ?? 1;
  return Math.round(basePrice * multiplier);
}

export function isSeatBookable(
  state: SeatState,
  lockedUntil: Date | null,
  lockedBy: string | null,
  lockToken: string,
  now: Date,
): boolean {
  if (state === SeatState.AVAILABLE) {
    return true;
  }

  if (state !== SeatState.LOCKED) {
    return false;
  }

  if (lockedBy === lockToken) {
    return true;
  }

  return Boolean(lockedUntil && lockedUntil < now);
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
