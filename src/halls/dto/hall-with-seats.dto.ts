import { ApiProperty } from '@nestjs/swagger';
import { SeatDto } from '../../common/seat.dto.js';
import { Hall } from '../entities/hall.entity.js';

export class HallWithSeatsDto extends Hall {
  @ApiProperty({
    type: [SeatDto],
    description: 'Усі місця залу (rows × seatsPerRow)',
  })
  seats: SeatDto[];
}
