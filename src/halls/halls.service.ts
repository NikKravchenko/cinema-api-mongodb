import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SeatDto } from '../common/seat.dto.js';
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgError,
} from '../database/pg-errors.js';
import { CreateHallDto } from './dto/create-hall.dto.js';
import { HallWithSeatsDto } from './dto/hall-with-seats.dto.js';
import { Hall } from './entities/hall.entity.js';

type UsageChecker = (hallId: string) => Promise<boolean>;

@Injectable()
export class HallsService {
  // Showings register here to block deleting a hall they reference.
  private readonly usageCheckers: UsageChecker[] = [];

  constructor(
    @InjectRepository(Hall) private readonly halls: Repository<Hall>,
  ) {}

  registerUsageChecker(checker: UsageChecker): void {
    this.usageCheckers.push(checker);
  }

  async create(dto: CreateHallDto): Promise<Hall> {
    const conflict = new ConflictException(
      `Зал з назвою "${dto.name}" вже існує`,
    );
    const taken = await this.halls
      .createQueryBuilder('hall')
      .where('LOWER(hall.name) = LOWER(:name)', { name: dto.name })
      .getExists();
    if (taken) throw conflict;

    try {
      return await this.halls.save(
        this.halls.create({
          name: dto.name,
          rows: dto.rows,
          seatsPerRow: dto.seatsPerRow,
        }),
      );
    } catch (error) {
      // Concurrent insert with the same name hits the UNIQUE constraint.
      if (pgError(error)?.code === PG_UNIQUE_VIOLATION) throw conflict;
      throw error;
    }
  }

  findAll(): Promise<Hall[]> {
    return this.halls.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Hall> {
    const hall = await this.halls.findOneBy({ id });
    if (!hall) {
      throw new NotFoundException(`Зал з id ${id} не знайдено`);
    }
    return hall;
  }

  async findOneWithSeats(id: string): Promise<HallWithSeatsDto> {
    const hall = await this.findOne(id);
    return { ...hall, seats: this.getSeats(hall) };
  }

  /** Returns the hall or null; used by other modules for their own error handling. */
  findById(id: string): Promise<Hall | null> {
    return this.halls.findOneBy({ id });
  }

  /** All seats of the hall: row 1..rows, seat 1..seatsPerRow. Seats are not stored in the DB. */
  getSeats(hall: Hall): SeatDto[] {
    const seats: SeatDto[] = [];
    for (let row = 1; row <= hall.rows; row++) {
      for (let seat = 1; seat <= hall.seatsPerRow; seat++) {
        seats.push({ row, seat });
      }
    }
    return seats;
  }

  hasSeat(hall: Hall, { row, seat }: SeatDto): boolean {
    return row <= hall.rows && seat <= hall.seatsPerRow;
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    const conflict = new ConflictException(
      `Зал з id ${id} не можна видалити: на нього посилаються сеанси`,
    );
    for (const isUsed of this.usageCheckers) {
      if (await isUsed(id)) throw conflict;
    }
    try {
      await this.halls.delete({ id });
    } catch (error) {
      if (pgError(error)?.code === PG_FOREIGN_KEY_VIOLATION) throw conflict;
      throw error;
    }
  }
}
