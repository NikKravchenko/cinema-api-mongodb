export const MONGO_DUPLICATE_KEY = 11000;

/** True when the error is a MongoDB duplicate key error (unique index violation). */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === MONGO_DUPLICATE_KEY
  );
}
