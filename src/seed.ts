// Seeds demo data: 2 films, 2 halls, 4 showings on different dates, 1 booking.
// Idempotent: records are matched by natural keys, and the booking uses the same
// "all seats free" condition as the API, so a rerun adds nothing.
import { existsSync } from 'node:fs';
import mongoose, { Types } from 'mongoose';
import { validate } from './config/env.validation.js';
import { Film, FilmSchema } from './films/schemas/film.schema.js';
import {
  HALL_NAME_COLLATION,
  Hall,
  HallSchema,
} from './halls/schemas/hall.schema.js';
import { Showing, ShowingSchema } from './showings/schemas/showing.schema.js';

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

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const env = validate(process.env);
  await mongoose.connect(env.MONGODB_URI);

  const FilmModel = mongoose.model(Film.name, FilmSchema);
  const HallModel = mongoose.model(Hall.name, HallSchema);
  const ShowingModel = mongoose.model(Showing.name, ShowingSchema);
  await Promise.all([FilmModel.init(), HallModel.init(), ShowingModel.init()]);

  const report: string[] = [];

  const films = [];
  for (const data of FILMS) {
    const res = await FilmModel.findOneAndUpdate(
      { title: data.title, releaseYear: data.releaseYear },
      { $setOnInsert: data },
      { upsert: true, returnDocument: 'after', includeResultMetadata: true },
    );
    films.push(res.value!);
    if (!res.lastErrorObject?.updatedExisting)
      report.push(`фільм "${data.title}"`);
  }

  const halls = [];
  for (const data of HALLS) {
    const res = await HallModel.findOneAndUpdate(
      { name: data.name },
      { $setOnInsert: data },
      {
        upsert: true,
        returnDocument: 'after',
        includeResultMetadata: true,
        collation: HALL_NAME_COLLATION,
      },
    );
    halls.push(res.value!);
    if (!res.lastErrorObject?.updatedExisting)
      report.push(`зал "${data.name}"`);
  }

  const showings = [];
  for (const data of SHOWINGS) {
    const hall = halls[data.hall];
    const seats = [];
    for (let row = 1; row <= hall.rows; row++) {
      for (let seat = 1; seat <= hall.seatsPerRow; seat++)
        seats.push({ row, seat, bookingId: null });
    }
    const startsAt = new Date(data.startsAt);
    const res = await ShowingModel.findOneAndUpdate(
      { hall: hall._id, startsAt },
      {
        $setOnInsert: {
          film: films[data.film]._id,
          hall: hall._id,
          startsAt,
          price: data.price,
          seats,
          bookings: [],
        },
      },
      { upsert: true, returnDocument: 'after', includeResultMetadata: true },
    );
    showings.push(res.value!);
    if (!res.lastErrorObject?.updatedExisting)
      report.push(`сеанс ${data.startsAt}`);
  }

  const showing = showings[BOOKING.showing];
  const bookingId = new Types.ObjectId();
  const booked = await ShowingModel.updateOne(
    {
      _id: showing._id,
      $and: BOOKING.seats.map(({ row, seat }) => ({
        seats: { $elemMatch: { row, seat, bookingId: null } },
      })),
    },
    {
      $set: { 'seats.$[s].bookingId': bookingId },
      $push: {
        bookings: {
          _id: bookingId,
          seats: BOOKING.seats,
          totalPrice: showing.price * BOOKING.seats.length,
          createdAt: new Date(),
        },
      },
    },
    {
      arrayFilters: [
        {
          $or: BOOKING.seats.map(({ row, seat }) => ({
            's.row': row,
            's.seat': seat,
          })),
        },
      ],
    },
  );
  if (booked.matchedCount === 1)
    report.push(`бронювання ${BOOKING.seats.length} місць`);

  console.log(
    report.length > 0
      ? `Додано: ${report.join(', ')}`
      : 'Дані вже є в базі, нічого не додано',
  );
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
