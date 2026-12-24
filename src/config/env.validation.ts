import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsOptional()
  @IsInt({ message: 'PORT має бути цілим числом' })
  @Min(1, { message: 'PORT має бути від 1 до 65535' })
  @Max(65535, { message: 'PORT має бути від 1 до 65535' })
  PORT: number = 3000;

  @IsString({ message: 'MONGODB_URI має бути рядком' })
  @IsNotEmpty({ message: 'MONGODB_URI є обов’язковою змінною' })
  @Matches(/^mongodb(\+srv)?:\/\/.+/, {
    message: 'MONGODB_URI має починатися з mongodb:// або mongodb+srv://',
  })
  MONGODB_URI: string;
}

/** Validates env variables; the app refuses to start if any of them is missing or invalid. */
export function validate(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, {
    skipMissingProperties: false,
    stopAtFirstError: true,
  });
  if (errors.length > 0) {
    const details = errors
      .map((error) => Object.values(error.constraints ?? {}).join('; '))
      .join('\n  ');
    throw new Error(`Некоректна конфігурація оточення (.env):\n  ${details}`);
  }
  return env;
}
