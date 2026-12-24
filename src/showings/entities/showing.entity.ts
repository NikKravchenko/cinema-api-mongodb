import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity.js';
import { Film } from '../../films/entities/film.entity.js';
import { Hall } from '../../halls/entities/hall.entity.js';

@Entity({ name: 'showings' })
@Index('IDX_showings_starts_at', ['startsAt'])
@Check('CHK_showings_price_positive', '"price" > 0')
export class Showing {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_showings' })
  id: string;

  @Index('IDX_showings_film_id')
  @Column({ name: 'film_id', type: 'uuid' })
  filmId: string;

  // RESTRICT: a film with showings can't be deleted (the API answers 409).
  @ManyToOne(() => Film, (film) => film.showings, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'film_id', foreignKeyConstraintName: 'FK_showings_film' })
  film?: Relation<Film>;

  @Index('IDX_showings_hall_id')
  @Column({ name: 'hall_id', type: 'uuid' })
  hallId: string;

  @ManyToOne(() => Hall, (hall) => hall.showings, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'hall_id', foreignKeyConstraintName: 'FK_showings_hall' })
  hall?: Relation<Hall>;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  /** Ticket price in kopecks. */
  @Column({ type: 'integer' })
  price: number;

  @OneToMany(() => Booking, (booking) => booking.showing)
  bookings?: Relation<Booking[]>;
}
