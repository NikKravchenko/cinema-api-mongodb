import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive } from 'class-validator';

export class SeatDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'Номер ряду' })
  @IsInt({ message: 'row має бути цілим числом' })
  @IsPositive({ message: 'row має бути додатним числом' })
  row: number;

  @ApiProperty({ example: 3, minimum: 1, description: 'Номер місця в ряду' })
  @IsInt({ message: 'seat має бути цілим числом' })
  @IsPositive({ message: 'seat має бути додатним числом' })
  seat: number;
}

export class SeatStatusDto extends SeatDto {
  @ApiProperty({ example: false, description: 'Чи заброньоване місце' })
  isBooked: boolean;
}
