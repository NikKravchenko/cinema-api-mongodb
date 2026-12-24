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
  @IsString({ message: 'name має бути рядком' })
  @IsNotEmpty({ message: 'name не може бути порожнім' })
  @MaxLength(100, { message: 'name не може бути довшим за 100 символів' })
  name: string;

  @ApiProperty({ example: 3, minimum: 1, maximum: 100 })
  @IsInt({ message: 'rows має бути цілим числом' })
  @IsPositive({ message: 'rows має бути додатним числом' })
  @Max(100, { message: 'rows не може бути більшим за 100' })
  rows: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 100 })
  @IsInt({ message: 'seatsPerRow має бути цілим числом' })
  @IsPositive({ message: 'seatsPerRow має бути додатним числом' })
  @Max(100, { message: 'seatsPerRow не може бути більшим за 100' })
  seatsPerRow: number;
}
