import { ApiProperty } from '@nestjs/swagger';
import {
  Check,
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Showing } from '../../showings/entities/showing.entity.js';

@Entity({ name: 'halls' })
@Unique('UQ_halls_name', ['name'])
@Check('CHK_halls_rows_positive', '"rows" > 0')
@Check('CHK_halls_seats_per_row_positive', '"seats_per_row" > 0')
export class Hall {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_halls' })
  id: string;

  @ApiProperty({ example: 'Зал 1' })
  @Column({ type: 'varchar' })
  name: string;

  @ApiProperty({ example: 3, description: 'Кількість рядів' })
  @Column({ type: 'integer' })
  rows: number;

  @ApiProperty({ example: 5, description: 'Кількість місць у кожному ряду' })
  @Column({ name: 'seats_per_row', type: 'integer' })
  seatsPerRow: number;

  @OneToMany(() => Showing, (showing) => showing.hall)
  showings?: Relation<Showing[]>;
}
