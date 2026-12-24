import { ValidateIf } from 'class-validator';

/**
 * Skips validation only when the property is absent (undefined).
 * Unlike @IsOptional(), an explicit null is still validated and rejected.
 */
export const IsOptionalNotNull = (): PropertyDecorator =>
  ValidateIf((_object: unknown, value: unknown) => value !== undefined);
