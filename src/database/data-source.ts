// DataSource for the TypeORM CLI (migration:run / revert / generate) and for seed.ts.
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { validate } from '../config/env.validation.js';
import { buildTypeOrmOptions } from './typeorm.options.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
const env = validate(process.env);

export const AppDataSource = new DataSource(
  buildTypeOrmOptions({
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  }),
);
