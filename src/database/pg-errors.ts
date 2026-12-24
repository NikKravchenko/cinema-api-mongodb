import { QueryFailedError } from 'typeorm';

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

interface PgDriverError {
  code?: string;
  constraint?: string;
}

/** Returns the Postgres error code/constraint of a failed query, if any. */
export function pgError(error: unknown): PgDriverError | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  return error.driverError as PgDriverError;
}
