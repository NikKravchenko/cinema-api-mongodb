import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';

export class CreateHallDto {
  @ApiProperty({
    example: 'Зал 1',
    maxLength: 100,
    description: 'Унікальна назва залу',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @MaxLength(100, { message: 'name не може бути довшим за 100 символів' })
  @IsNotEmpty({ message: 'name не може бути порожнім' })
  @IsString({ message: 'name має бути рядком' })
  name: string;

  @ApiProperty({ example: 3, minimum: 1, maximum: 100 })
  @Max(100, { message: 'rows не може бути більшим за 100' })
  @IsPositive({ message: 'rows має бути додатним числом' })
  @IsInt({ message: 'rows має бути цілим числом' })
  rows: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 100 })
  @Max(100, { message: 'seatsPerRow не може бути більшим за 100' })
  @IsPositive({ message: 'seatsPerRow має бути додатним числом' })
  @IsInt({ message: 'seatsPerRow має бути цілим числом' })
  seatsPerRow: number;
}
