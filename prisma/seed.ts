import { addDays, addMinutes, setHours, setMinutes } from "date-fns";
import { PrismaClient, SeatState } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.ticket.deleteMany();
  await prisma.paymentMock.deleteMany();
  await prisma.bookingSeat.deleteMany();
  await prisma.showSeatStatus.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.show.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.screen.deleteMany();
  await prisma.movie.deleteMany();

  const screen = await prisma.screen.create({
    data: {
      name: "Screen 1",
    },
  });

  const rows = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const seatsPerRow = 10;

  const seatRows = rows.flatMap((rowLabel, index) => {
    const category = index < 2 ? "PREMIUM" : index < 6 ? "REGULAR" : "ECONOMY";

    return Array.from({ length: seatsPerRow }).map((_, i) => ({
      screenId: screen.id,
      rowLabel,
      seatNumber: i + 1,
      category,
    }));
  });

  await prisma.seat.createMany({
    data: seatRows,
  });

  const seats = await prisma.seat.findMany({
    where: { screenId: screen.id },
    orderBy: [{ rowLabel: "asc" }, { seatNumber: "asc" }],
  });

  const movies = await Promise.all([
    prisma.movie.create({
      data: {
        title: "Midnight Circuit",
        durationMin: 132,
        language: "English",
        genre: "Sci-Fi Thriller",
        rating: "UA 13+",
        synopsis:
          "A robotics engineer races against a blackout deadline when a sentient metro system starts predicting crimes before they happen.",
      },
    }),
    prisma.movie.create({
      data: {
        title: "Monsoon Letters",
        durationMin: 118,
        language: "Hindi",
        genre: "Romance Drama",
        rating: "U",
        synopsis:
          "Two architects reconnect through misplaced letters during Mumbai's heaviest monsoon in a decade.",
      },
    }),
    prisma.movie.create({
      data: {
        title: "Court No. 7",
        durationMin: 140,
        language: "Hindi",
        genre: "Legal Drama",
        rating: "UA 16+",
        synopsis:
          "An idealistic lawyer takes a forgotten class-action case against a powerful media empire.",
      },
    }),
  ]);

  const baseDate = new Date();
  const slots = [
    { hour: 10, minute: 0 },
    { hour: 14, minute: 0 },
    { hour: 18, minute: 0 },
    { hour: 21, minute: 30 },
  ];

  const shows = [];

  for (let day = 0; day < 3; day++) {
    for (let i = 0; i < slots.length; i++) {
      const movie = movies[(day + i) % movies.length];
      const start = setMinutes(setHours(addDays(baseDate, day), slots[i].hour), slots[i].minute);
      const end = addMinutes(start, movie.durationMin + 15);

      const show = await prisma.show.create({
        data: {
          movieId: movie.id,
          screenId: screen.id,
          startAt: start,
          endAt: end,
          basePrice: i >= 2 ? 320 : 260,
        },
      });

      shows.push(show);
    }
  }

  for (const show of shows) {
    await prisma.showSeatStatus.createMany({
      data: seats.map((seat) => ({
        showId: show.id,
        seatId: seat.id,
        state: SeatState.AVAILABLE,
      })),
    });
  }

  console.log(`Seeded ${movies.length} movies, ${shows.length} shows and ${seats.length} seats.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
