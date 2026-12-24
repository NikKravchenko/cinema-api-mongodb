import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsMongoId,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export class ListShowingsQueryDto {
  @ApiPropertyOptional({
    pattern: '^[0-9a-fA-F]{24}$',
    description: 'Лише сеанси цього фільму (ObjectId)',
  })
  @IsOptional()
  @IsMongoId({
    message: 'filmId має бути ObjectId (24 шістнадцяткові символи)',
  })
  filmId?: string;

  @ApiPropertyOptional({
    example: '2027-01-15',
    description: 'Сеанси, що починаються цієї доби (YYYY-MM-DD, за UTC)',
  })
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'date має бути існуючою датою' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date має бути у форматі YYYY-MM-DD',
  })
  date?: string;

  @ApiPropertyOptional({
    minimum: 1,
    default: 1,
    description: 'Номер сторінки',
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'page має бути не меншим за 1' })
  @IsInt({ message: 'page має бути цілим числом' })
  page: number = 1;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 20,
    description: 'Розмір сторінки',
  })
  @IsOptional()
  @Type(() => Number)
  @Max(100, { message: 'limit має бути не більшим за 100' })
  @Min(1, { message: 'limit має бути не меншим за 1' })
  @IsInt({ message: 'limit має бути цілим числом' })
  limit: number = 20;

  @ApiPropertyOptional({
    enum: SORT_DIRECTIONS,
    default: 'asc',
    description: 'Сортування за часом початку',
  })
  @IsOptional()
  @IsIn(SORT_DIRECTIONS, { message: 'sort має бути asc або desc' })
  sort: SortDirection = 'asc';
}
