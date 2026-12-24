import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export class ListShowingsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Лише сеанси цього фільму',
  })
  @IsOptional()
  @IsUUID('all', { message: 'filmId має бути UUID' })
  filmId?: string;

  @ApiPropertyOptional({
    example: '2027-01-15',
    description: 'Сеанси, що починаються цієї доби (YYYY-MM-DD, за UTC)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date має бути у форматі YYYY-MM-DD',
  })
  @IsISO8601({ strict: true }, { message: 'date має бути існуючою датою' })
  date?: string;

  @ApiPropertyOptional({
    minimum: 1,
    default: 1,
    description: 'Номер сторінки',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page має бути цілим числом' })
  @Min(1, { message: 'page має бути не меншим за 1' })
  page: number = 1;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 20,
    description: 'Розмір сторінки',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit має бути цілим числом' })
  @Min(1, { message: 'limit має бути не меншим за 1' })
  @Max(100, { message: 'limit має бути не більшим за 100' })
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
