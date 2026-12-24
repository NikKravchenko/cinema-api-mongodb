import { ApiProperty } from '@nestjs/swagger';
import type { FilmDocument } from '../schemas/film.schema.js';

export class FilmDto {
  @ApiProperty({
    example: '6789abcdef0123456789abcd',
    description: 'ObjectId фільму',
  })
  id: string;

  @ApiProperty({ example: 'Дюна: Частина друга' })
  title: string;

  @ApiProperty({ example: 166, description: 'Тривалість у хвилинах' })
  durationMinutes: number;

  @ApiProperty({ example: 2024 })
  releaseYear: number;

  static from(doc: FilmDocument): FilmDto {
    return {
      id: doc._id.toString(),
      title: doc.title,
      durationMinutes: doc.durationMinutes,
      releaseYear: doc.releaseYear,
    };
  }
}
