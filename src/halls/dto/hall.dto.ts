import { ApiProperty } from '@nestjs/swagger';
import type { HallDocument } from '../schemas/hall.schema.js';

export class HallDto {
  @ApiProperty({
    example: '6789abcdef0123456789abce',
    description: 'ObjectId залу',
  })
  id: string;

  @ApiProperty({ example: 'Зал 1' })
  name: string;

  @ApiProperty({ example: 3, description: 'Кількість рядів' })
  rows: number;

  @ApiProperty({ example: 5, description: 'Кількість місць у кожному ряду' })
  seatsPerRow: number;

  static from(doc: HallDocument): HallDto {
    return {
      id: doc._id.toString(),
      name: doc.name,
      rows: doc.rows,
      seatsPerRow: doc.seatsPerRow,
    };
  }
}
