import { SeatState } from "@prisma/client";

export type ShowSeatView = {
  id: string;
  rowLabel: string;
  seatNumber: number;
  category: string;
  price: number;
  priceLabel: string;
  state: SeatState;
  lockedUntil: Date | null;
};

export type ShowDetailsView = {
  id: string;
  startAt: Date;
  endAt: Date;
  basePrice: number;
  movie: {
    id: string;
    title: string;
    durationMin: number;
    language: string;
    genre: string;
    rating: string;
    synopsis: string;
    posterPath: string | null;
  };
  screen: {
    id: string;
    name: string;
  };
  seats: ShowSeatView[];
};

export type ShowDetailsApi = Omit<ShowDetailsView, "startAt" | "endAt" | "seats"> & {
  startAt: string;
  endAt: string;
  seats: Array<Omit<ShowSeatView, "lockedUntil"> & { lockedUntil: string | null }>;
};
