import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @IsOptionalNotNull()
  @IsString({ message: 'title має бути рядком' })
  @IsNotEmpty({ message: 'title не може бути порожнім' })
  @MaxLength(200, { message: 'title не може бути довшим за 200 символів' })
  title?: string;

  @ApiPropertyOptional({ example: 166, minimum: 1 })
  @IsOptionalNotNull()
  @IsInt({ message: 'durationMinutes має бути цілим числом' })
  @IsPositive({ message: 'durationMinutes має бути додатним числом' })
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 2024, minimum: 1888, maximum: 2100 })
  @IsOptionalNotNull()
  @IsInt({ message: 'releaseYear має бути цілим числом' })
  @Min(1888, { message: 'releaseYear не може бути меншим за 1888' })
  @Max(2100, { message: 'releaseYear не може бути більшим за 2100' })
  releaseYear?: number;
}
