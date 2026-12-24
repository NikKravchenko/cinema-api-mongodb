import { ApiProperty } from '@nestjs/swagger';
import { SeatDto } from '../../common/seat.dto.js';
import { HallDto } from './hall.dto.js';

export class HallWithSeatsDto extends HallDto {
  @ApiProperty({
    type: [SeatDto],
    description: 'Усі місця залу (rows × seatsPerRow)',
  })
  seats: SeatDto[];
}
