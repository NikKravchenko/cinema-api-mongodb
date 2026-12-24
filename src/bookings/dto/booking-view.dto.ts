import { ApiProperty } from '@nestjs/swagger';
import { SeatDto } from '../../common/seat.dto.js';

export class BookingView {
  @ApiProperty({
    example: '6789abcdef0123456789abd0',
    description: 'ObjectId бронювання',
  })
  id: string;

  @ApiProperty({
    example: '6789abcdef0123456789abcf',
    description: 'ObjectId сеансу',
  })
  showingId: string;

  @ApiProperty({ type: [SeatDto] })
  seats: SeatDto[];

  @ApiProperty({
    example: 25000,
    description: 'Ціна сеансу × кількість місць, у копійках',
  })
  totalPrice: number;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  createdAt: string;
}
