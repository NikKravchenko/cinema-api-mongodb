import { ApiProperty } from '@nestjs/swagger';
import {
  Check,
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Showing } from '../../showings/entities/showing.entity.js';

@Entity({ name: 'films' })
@Check('CHK_films_duration_positive', '"duration_minutes" > 0')
export class Film {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_films' })
  id: string;

  @ApiProperty({ example: 'Дюна: Частина друга' })
  @Column({ type: 'varchar' })
  title: string;

  @ApiProperty({ example: 166, description: 'Тривалість у хвилинах' })
  @Column({ name: 'duration_minutes', type: 'integer' })
  durationMinutes: number;

  @ApiProperty({ example: 2024 })
  @Column({ name: 'release_year', type: 'integer' })
  releaseYear: number;

  @OneToMany(() => Showing, (showing) => showing.film)
  showings?: Relation<Showing[]>;
}
