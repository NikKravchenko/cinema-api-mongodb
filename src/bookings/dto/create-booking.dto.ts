import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { SeatDto } from '../../common/seat.dto.js';

export class CreateBookingDto {
  @ApiProperty({
    type: [SeatDto],
    example: [
      { row: 1, seat: 3 },
      { row: 1, seat: 4 },
    ],
    description: 'Непорожній масив місць без повторів',
  })
  @IsArray({ message: 'seats має бути масивом' })
  @ArrayMinSize(1, { message: 'seats має містити хоча б одне місце' })
  @ArrayMaxSize(100, { message: 'seats не може містити більше 100 місць' })
  @ArrayUnique(
    (seat: Partial<SeatDto> | null) => `${seat?.row}:${seat?.seat}`,
    {
      message: 'Місця в масиві seats не можуть повторюватися',
    },
  )
  @ValidateNested({
    each: true,
    message: "кожен елемент seats має бути об'єктом з row і seat",
  })
  @Type(() => SeatDto)
  seats: SeatDto[];
}
