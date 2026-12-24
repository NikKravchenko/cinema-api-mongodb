import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import { existsSync } from 'node:fs';
import request from 'supertest';
import { App } from 'supertest/types.js';

// e2e tests use a separate database "<db>_test" so dev data is never touched.
if (existsSync('.env')) process.loadEnvFile('.env');
const uri = new URL(
  process.env.MONGODB_URI ??
    'mongodb://cinema:cinema_password@localhost:27017/cinema?authSource=admin',
);
uri.pathname = `${uri.pathname.replace(/^\//, '') || 'cinema'}_test`;
process.env.MONGODB_URI = uri.toString();

const { AppModule } = await import('../src/app.module.js');
const { BodyValidationPipe } =
  await import('../src/common/body-validation.pipe.js');

describe('Cinema API with MongoDB (e2e)', () => {
  let app: INestApplication<App>;
  let connection: Connection;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BodyValidationPipe());
    await app.init();
    connection = moduleRef.get<Connection>(getConnectionToken());
    await Promise.all(
      Object.values(connection.models).map((model) => model.init()),
    );
  });

  beforeEach(async () => {
    await Promise.all(
      Object.values(connection.collections).map((collection) =>
        collection.deleteMany({}),
      ),
    );
  });

  afterAll(async () => {
    await connection?.dropDatabase();
    await app?.close();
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

  it('returns DTOs with string ids and populated names', async () => {
    const { film, hall, showing } = await createShowing();
    expect(film.id).toMatch(/^[0-9a-f]{24}$/);
    expect(film).not.toHaveProperty('_id');
    const res = await request(app.getHttpServer())
      .get(`/halls/${hall.id}`)
      .expect(200);
    expect(res.body.seats).toHaveLength(15);
    expect(showing).toMatchObject({ filmTitle: 'Dune', hallName: 'Hall 1' });
    expect(showing).not.toHaveProperty('seats');
    expect(showing).not.toHaveProperty('bookings');
  });

  it('rejects malformed ids with 400 before touching the database', async () => {
    await request(app.getHttpServer()).get('/films/abcdefghijkl').expect(400);
    await request(app.getHttpServer()).get('/showings?filmId=123').expect(400);
  });

  it('validates input shape with Ukrainian messages', async () => {
    const { film, hall } = await createShowing();
    const server = app.getHttpServer();
    const noZone = await request(server)
      .post('/showings')
      .send({
        filmId: film.id,
        hallId: hall.id,
        startsAt: '2031-05-01T18:00:00',
        price: 100,
      })
      .expect(400);
    expect(noZone.body.message[0]).toContain('часовий пояс');
    await request(server)
      .post('/showings')
      .send({
        filmId: film.id,
        hallId: hall.id,
        startsAt: '2031-05-01T18:00:00Z',
        price: 1e308,
      })
      .expect(400);
    const arrayBody = await request(server)
      .post('/films')
      .send([1])
      .expect(400);
    expect(arrayBody.body.message).toBe('Тіло запиту має бути JSON-об’єктом');
    const blankTitle = await request(server)
      .post('/films')
      .send({ title: '   ', durationMinutes: 10, releaseYear: 2020 })
      .expect(400);
    expect(blankTitle.body.message).toEqual(['title не може бути порожнім']);
  });

  it('rejects a duplicate hall name (case-insensitive) with 409', async () => {
    await createShowing();
    await request(app.getHttpServer())
      .post('/halls')
      .send({ name: 'hall 1', rows: 1, seatsPerRow: 1 })
      .expect(409);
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
  });

  it('books with one update: 409 changes nothing, cancel frees seats', async () => {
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
    let seats = await request(server)
      .get(`/showings/${showing.id}/seats`)
      .expect(200);
    expect(
      seats.body.filter((s: { isBooked: boolean }) => s.isBooked),
    ).toHaveLength(2);

    await request(server)
      .post(`/showings/${showing.id}/bookings`)
      .send({
        seats: [
          { row: 2, seat: 2 },
          { row: 2, seat: 2 },
        ],
      })
      .expect(400);
    await request(server)
      .post(`/showings/${showing.id}/bookings`)
      .send({ seats: [{ row: 4, seat: 1 }] })
      .expect(400);

    await request(server).delete(`/bookings/${booking.body.id}`).expect(204);
    await request(server).delete(`/bookings/${booking.body.id}`).expect(404);
    seats = await request(server)
      .get(`/showings/${showing.id}/seats`)
      .expect(200);
    expect(seats.body.some((s: { isBooked: boolean }) => s.isBooked)).toBe(
      false,
    );
    const all = await request(server).get('/bookings').expect(200);
    expect(all.body).toHaveLength(0);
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
});
