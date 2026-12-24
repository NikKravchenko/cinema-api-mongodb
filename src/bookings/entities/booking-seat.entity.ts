import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Showing } from '../../showings/entities/showing.entity.js';
import { Booking } from './booking.entity.js';

export const BOOKING_SEAT_UNIQUE_INDEX = 'UQ_booking_seats_showing_row_seat';

// One seat of one showing can be sold only once, even under concurrent requests.
// showing_id is duplicated here on purpose so the index uses columns of one table.
@Entity({ name: 'booking_seats' })
@Index(BOOKING_SEAT_UNIQUE_INDEX, ['showingId', 'row', 'seat'], {
  unique: true,
})
@Check('CHK_booking_seats_row_positive', '"row" > 0')
@Check('CHK_booking_seats_seat_positive', '"seat" > 0')
export class BookingSeat {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_booking_seats',
  })
  id: string;

  @Index('IDX_booking_seats_booking_id')
  @Column({ name: 'booking_id', type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, (booking) => booking.seats, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'booking_id',
    foreignKeyConstraintName: 'FK_booking_seats_booking',
  })
  booking?: Relation<Booking>;

  @Column({ name: 'showing_id', type: 'uuid' })
  showingId: string;

  @ManyToOne(() => Showing, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'showing_id',
    foreignKeyConstraintName: 'FK_booking_seats_showing',
  })
  showing?: Relation<Showing>;

  @Column({ type: 'integer' })
  row: number;

  @Column({ type: 'integer' })
  seat: number;
}
