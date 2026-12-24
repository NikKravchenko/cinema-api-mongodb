import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { Client } from 'pg';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';

// e2e tests use a separate database "<DB_NAME>_test" so dev data is never touched.
if (existsSync('.env')) process.loadEnvFile('.env');
const baseDb = process.env.DB_NAME ?? 'cinema';
process.env.DB_NAME = `${baseDb}_test`;

const { AppModule } = await import('../src/app.module.js');
const { buildTypeOrmOptions } =
  await import('../src/database/typeorm.options.js');

const db = {
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'cinema',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME,
};

describe('Cinema API with PostgreSQL (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const admin = new Client({ ...db, user: db.username, database: baseDb });
    await admin.connect();
    const exists = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [db.database],
    );
    if (exists.rowCount === 0)
      await admin.query(`CREATE DATABASE "${db.database}"`);
    await admin.end();

    dataSource = new DataSource(buildTypeOrmOptions(db));
    await dataSource.initialize();
    await dataSource.runMigrations();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE booking_seats, bookings, showings, halls, films RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
    await dataSource?.destroy();
  });

  async function createShowing(startsAt = '2031-05-01T18:00:00.000Z') {
    const server = app.getHttpServer();
    const film = await request(server)
      .post('/films')
      .send({ title: 'Dune', durationMinutes: 166, releaseYear: 2024 })
      .expect(201);
    const hall = await request(server)
      .post('/halls')
      .send({ name: 'Hall 1', rows: 3, seatsPerRow: 5 })
      .expect(201);
    const showing = await request(server)
      .post('/showings')
      .send({
        filmId: film.body.id,
        hallId: hall.body.id,
        startsAt,
        price: 12500,
      })
      .expect(201);
    return { film: film.body, hall: hall.body, showing: showing.body };
  }

  it('keeps HW1 behaviour for halls and showings', async () => {
    const { hall, showing } = await createShowing();
    const res = await request(app.getHttpServer())
      .get(`/halls/${hall.id}`)
      .expect(200);
    expect(res.body.seats).toHaveLength(15);
    expect(showing).toMatchObject({ filmTitle: 'Dune', hallName: 'Hall 1' });
  });

  it('pages, filters and sorts showings in the database', async () => {
    const { film, hall } = await createShowing('2031-05-01T09:00:00.000Z');
    for (const startsAt of [
      '2031-05-01T20:00:00.000Z',
      '2031-05-01T12:00:00.000Z',
      '2031-05-02T10:00:00.000Z',
    ]) {
      await request(app.getHttpServer())
        .post('/showings')
        .send({ filmId: film.id, hallId: hall.id, startsAt, price: 100 })
        .expect(201);
    }
    const page = await request(app.getHttpServer())
      .get('/showings?date=2031-05-01&limit=2&page=2&sort=desc')
      .expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, limit: 2 });
    expect(
      page.body.items.map((s: { startsAt: string }) => s.startsAt),
    ).toEqual(['2031-05-01T09:00:00.000Z']);
    await request(app.getHttpServer()).get('/showings?limit=101').expect(400);
    await request(app.getHttpServer()).get('/showings?sort=up').expect(400);
  });

  it('books in a transaction: 409 leaves nothing behind, cancel frees seats', async () => {
    const { showing } = await createShowing();
    const server = app.getHttpServer();
    const booking = await request(server)
      .post(`/showings/${showing.id}/bookings`)
      .send({
        seats: [
          { row: 1, seat: 3 },
          { row: 1, seat: 4 },
        ],
      })
      .expect(201);
    expect(booking.body.totalPrice).toBe(25000);

    await request(server)
      .post(`/showings/${showing.id}/bookings`)
      .send({
        seats: [
          { row: 2, seat: 1 },
          { row: 1, seat: 4 },
        ],
      })
      .expect(409);
    const [{ count }] = await dataSource.query(
      'SELECT count(*)::int AS count FROM booking_seats',
    );
    expect(count).toBe(2);

    await request(server)
      .post(`/showings/${showing.id}/bookings`)
      .send({
        seats: [
          { row: 2, seat: 2 },
          { row: 2, seat: 2 },
        ],
      })
      .expect(400);

    await request(server).delete(`/bookings/${booking.body.id}`).expect(204);
    const seats = await request(server)
      .get(`/showings/${showing.id}/seats`)
      .expect(200);
    expect(seats.body.some((s: { isBooked: boolean }) => s.isBooked)).toBe(
      false,
    );
  });

  it('sells a seat only once under concurrent requests', async () => {
    const { showing } = await createShowing();
    const responses = await Promise.all(
      Array.from({ length: 15 }, () =>
        request(app.getHttpServer())
          .post(`/showings/${showing.id}/bookings`)
          .send({ seats: [{ row: 3, seat: 5 }] }),
      ),
    );
    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(14);
  });

  it('returns 409 when deleting a film or hall with showings', async () => {
    const { film, hall } = await createShowing();
    await request(app.getHttpServer()).delete(`/films/${film.id}`).expect(409);
    await request(app.getHttpServer()).delete(`/halls/${hall.id}`).expect(409);
  });

  it('uses one error shape for every error', async () => {
    const res = await request(app.getHttpServer()).get(
      '/films/00000000-0000-4000-8000-000000000000',
    );
    expect(res.status).toBe(404);
    expect(Object.keys(res.body).sort()).toEqual([
      'message',
      'path',
      'statusCode',
      'timestamp',
    ]);
    expect(res.body.path).toBe('/films/00000000-0000-4000-8000-000000000000');
  });
});
