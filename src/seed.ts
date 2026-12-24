// Seeds demo data: 2 films, 2 halls, 4 showings on different dates, 1 booking.
// Idempotent: every record is looked up by its natural key first, so a rerun adds nothing.
import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import { BookingSeat } from './bookings/entities/booking-seat.entity.js';
import { Booking } from './bookings/entities/booking.entity.js';
import { AppDataSource } from './database/data-source.js';
import { Film } from './films/entities/film.entity.js';
import { Hall } from './halls/entities/hall.entity.js';
import { Showing } from './showings/entities/showing.entity.js';

const FILMS = [
  { title: 'Дюна: Частина друга', durationMinutes: 166, releaseYear: 2024 },
  { title: 'Тіні забутих предків', durationMinutes: 97, releaseYear: 1965 },
];

const HALLS = [
  { name: 'Зал 1', rows: 8, seatsPerRow: 12 },
  { name: 'Малий зал', rows: 4, seatsPerRow: 6 },
];

const SHOWINGS = [
  { film: 0, hall: 0, startsAt: '2027-06-01T17:00:00.000Z', price: 15000 },
  { film: 1, hall: 1, startsAt: '2027-06-02T16:30:00.000Z', price: 9000 },
  { film: 0, hall: 1, startsAt: '2027-06-03T18:00:00.000Z', price: 12000 },
  { film: 1, hall: 0, startsAt: '2027-06-04T15:00:00.000Z', price: 11000 },
];

const BOOKING = {
  showing: 0,
  seats: [
    { row: 5, seat: 6 },
    { row: 5, seat: 7 },
  ],
};

async function findOrCreate<T extends object>(
  manager: EntityManager,
  entity: new () => T,
  where: Partial<T>,
  data: Partial<T>,
): Promise<{ record: T; created: boolean }> {
  const repo = manager.getRepository(entity);
  const existing = await repo.findOneBy(where as never);
  if (existing) return { record: existing, created: false };
  return {
    record: await repo.save(repo.create(data as never) as T),
    created: true,
  };
}

async function seed(manager: EntityManager): Promise<string[]> {
  const report: string[] = [];

  const films: Film[] = [];
  for (const data of FILMS) {
    const { record, created } = await findOrCreate(
      manager,
      Film,
      { title: data.title, releaseYear: data.releaseYear },
      data,
    );
    films.push(record);
    if (created) report.push(`фільм "${record.title}"`);
  }

  const halls: Hall[] = [];
  for (const data of HALLS) {
    const { record, created } = await findOrCreate(
      manager,
      Hall,
      { name: data.name },
      data,
    );
    halls.push(record);
    if (created) report.push(`зал "${record.name}"`);
  }

  const showings: Showing[] = [];
  for (const data of SHOWINGS) {
    const startsAt = new Date(data.startsAt);
    const hallId = halls[data.hall].id;
    const { record, created } = await findOrCreate(
      manager,
      Showing,
      { hallId, startsAt },
      { filmId: films[data.film].id, hallId, startsAt, price: data.price },
    );
    showings.push(record);
    if (created) report.push(`сеанс ${data.startsAt}`);
  }

  const showing = showings[BOOKING.showing];
  const alreadyBooked = await manager.existsBy(BookingSeat, {
    showingId: showing.id,
    row: BOOKING.seats[0].row,
    seat: BOOKING.seats[0].seat,
  });
  if (!alreadyBooked) {
    const booking = await manager.save(
      manager.create(Booking, {
        showingId: showing.id,
        totalPrice: showing.price * BOOKING.seats.length,
      }),
    );
    await manager.insert(
      BookingSeat,
      BOOKING.seats.map((seat) => ({
        ...seat,
        bookingId: booking.id,
        showingId: showing.id,
      })),
    );
    report.push(`бронювання ${BOOKING.seats.length} місць`);
  }

  return report;
}

async function main(): Promise<void> {
  await AppDataSource.initialize();
  try {
    const pending = await AppDataSource.showMigrations();
    if (pending) {
      throw new Error(
        'Є незастосовані міграції. Спочатку виконайте: npm run migration:run',
      );
    }
    const report = await AppDataSource.transaction((manager) => seed(manager));
    console.log(
      report.length > 0
        ? `Додано: ${report.join(', ')}`
        : 'Дані вже є в базі, нічого не додано',
    );
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
