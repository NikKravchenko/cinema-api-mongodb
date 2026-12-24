import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsInt, IsPositive, IsUUID } from 'class-validator';

export class CreateShowingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'filmId має бути UUID' })
  filmId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'hallId має бути UUID' })
  hallId: string;

  @ApiProperty({
    example: '2027-01-15T20:30:00+02:00',
    description: 'Початок сеансу у форматі ISO 8601; має бути в майбутньому',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'startsAt має бути датою у форматі ISO 8601' },
  )
  startsAt: string;

  @ApiProperty({
    example: 12500,
    minimum: 1,
    description: 'Ціна квитка в копійках (125 грн = 12500)',
  })
  @IsInt({ message: 'price має бути цілим числом (копійки)' })
  @IsPositive({ message: 'price має бути додатним числом' })
  price: number;
}
