import { ShowDetailsApi, ShowDetailsView } from "@/types/cinema";

export function toShowDetailsApi(show: ShowDetailsView): ShowDetailsApi {
  return {
    ...show,
    startAt: show.startAt.toISOString(),
    endAt: show.endAt.toISOString(),
    seats: show.seats.map((seat) => ({
      ...seat,
      lockedUntil: seat.lockedUntil ? seat.lockedUntil.toISOString() : null,
    })),
  };
}
