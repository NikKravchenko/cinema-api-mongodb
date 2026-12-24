import { ApiProperty } from '@nestjs/swagger';
import {
  IsISO8601,
  IsInt,
  IsPositive,
  IsMongoId,
  Matches,
  Max,
} from 'class-validator';

export class CreateShowingDto {
  @ApiProperty({
    example: '6789abcdef0123456789abcd',
    pattern: '^[0-9a-fA-F]{24}$',
    description: 'ObjectId фільму',
  })
  @IsMongoId({
    message: 'filmId має бути ObjectId (24 шістнадцяткові символи)',
  })
  filmId: string;

  @ApiProperty({
    example: '6789abcdef0123456789abce',
    pattern: '^[0-9a-fA-F]{24}$',
    description: 'ObjectId залу',
  })
  @IsMongoId({
    message: 'hallId має бути ObjectId (24 шістнадцяткові символи)',
  })
  hallId: string;

  @ApiProperty({
    example: '2027-01-15T20:30:00+02:00',
    description: 'Початок сеансу у форматі ISO 8601; має бути в майбутньому',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'startsAt має бути датою у форматі ISO 8601' },
  )
  // Without an offset the server's local time zone would be used, so it is required.
  @Matches(/(Z|[+-]\d{2}:?\d{2})$/i, {
    message:
      'startsAt має містити часовий пояс: Z або зміщення на кшталт +02:00',
  })
  startsAt: string;

  @ApiProperty({
    example: 12500,
    minimum: 1,
    maximum: 10000000,
    description:
      'Ціна квитка в копійках (125 грн = 12500), не більше 100 000 грн',
  })
  @Max(10_000_000, {
    message: 'price не може бути більшим за 10000000 (100 000 грн)',
  })
  @IsPositive({ message: 'price має бути додатним числом' })
  @IsInt({ message: 'price має бути цілим числом (копійки)' })
  price: number;
}
