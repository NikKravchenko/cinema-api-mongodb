import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../common/optional-not-null.decorator.js';

export class UpdateFilmDto {
  @ApiPropertyOptional({ example: 'Дюна: Частина друга', maxLength: 200 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptionalNotNull()
  @MaxLength(200, { message: 'title не може бути довшим за 200 символів' })
  @IsNotEmpty({ message: 'title не може бути порожнім' })
  @IsString({ message: 'title має бути рядком' })
  title?: string;

  @ApiPropertyOptional({ example: 166, minimum: 1, maximum: 1000 })
  @IsOptionalNotNull()
  @Max(1000, { message: 'durationMinutes не може бути більшим за 1000' })
  @IsPositive({ message: 'durationMinutes має бути додатним числом' })
  @IsInt({ message: 'durationMinutes має бути цілим числом' })
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 2024, minimum: 1888, maximum: 2100 })
  @IsOptionalNotNull()
  @Max(2100, { message: 'releaseYear не може бути більшим за 2100' })
  @Min(1888, { message: 'releaseYear не може бути меншим за 1888' })
  @IsInt({ message: 'releaseYear має бути цілим числом' })
  releaseYear?: number;
}
