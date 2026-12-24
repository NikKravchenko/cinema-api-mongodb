import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DataSourceOptions } from 'typeorm';
import { BookingSeat } from '../bookings/entities/booking-seat.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { Film } from '../films/entities/film.entity.js';
import { Hall } from '../halls/entities/hall.entity.js';
import { Showing } from '../showings/entities/showing.entity.js';

export interface DbSettings {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

export const ENTITIES = [Film, Hall, Showing, Booking, BookingSeat];

// Built app: dist/migrations/*.js. Tests run from sources: src/migrations/*.ts.
const here = fileURLToPath(import.meta.url);
const migrationsGlob = join(
  dirname(here),
  '..',
  'migrations',
  here.endsWith('.ts') ? '*.ts' : '*.js',
);

/** Shared options for the Nest app and the TypeORM CLI DataSource. */
export function buildTypeOrmOptions(db: DbSettings): DataSourceOptions {
  return {
    type: 'postgres',
    ...db,
    uuidExtension: 'pgcrypto',
    entities: ENTITIES,
    migrations: [migrationsGlob],
    migrationsTableName: 'migrations',
    synchronize: false, // schema is created only by migrations
  };
}
