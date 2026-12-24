import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { isDuplicateKeyError } from '../common/mongo-errors.js';
import { SeatDto } from '../common/seat.dto.js';
import { CreateHallDto } from './dto/create-hall.dto.js';
import { HallWithSeatsDto } from './dto/hall-with-seats.dto.js';
import { HallDto } from './dto/hall.dto.js';
import { Hall } from './schemas/hall.schema.js';

type UsageChecker = (hallId: string) => Promise<boolean>;

@Injectable()
export class HallsService {
  // Showings register here to block deleting a hall they reference.
  private readonly usageCheckers: UsageChecker[] = [];

  constructor(@InjectModel(Hall.name) private readonly halls: Model<Hall>) {}

  registerUsageChecker(checker: UsageChecker): void {
    this.usageCheckers.push(checker);
  }

  async create(dto: CreateHallDto): Promise<HallDto> {
    try {
      const hall = await this.halls.create({
        name: dto.name,
        rows: dto.rows,
        seatsPerRow: dto.seatsPerRow,
      });
      return HallDto.from(hall);
    } catch (error) {
      // The unique index on name (case-insensitive) rejects duplicates, even concurrent ones.
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(`Зал з назвою "${dto.name}" вже існує`);
      }
      throw error;
    }
  }

  async findAll(): Promise<HallDto[]> {
    const halls = await this.halls.find().sort({ name: 1, _id: 1 }).exec();
    return halls.map((hall) => HallDto.from(hall));
  }

  async findOne(id: string): Promise<HallDto> {
    const hall = await this.halls.findById(id).exec();
    if (!hall) {
      throw new NotFoundException(`Зал з id ${id} не знайдено`);
    }
    return HallDto.from(hall);
  }

  async findOneWithSeats(id: string): Promise<HallWithSeatsDto> {
    const hall = await this.findOne(id);
    return { ...hall, seats: this.getSeats(hall) };
  }

  /** Returns the hall or null; used by other modules for their own error handling. */
  async findById(id: string): Promise<HallDto | null> {
    const hall = await this.halls.findById(id).exec();
    return hall ? HallDto.from(hall) : null;
  }

  /** All seats of the hall: row 1..rows, seat 1..seatsPerRow. */
  getSeats(hall: Pick<Hall, 'rows' | 'seatsPerRow'>): SeatDto[] {
    const seats: SeatDto[] = [];
    for (let row = 1; row <= hall.rows; row++) {
      for (let seat = 1; seat <= hall.seatsPerRow; seat++) {
        seats.push({ row, seat });
      }
    }
    return seats;
  }

  hasSeat(
    hall: Pick<Hall, 'rows' | 'seatsPerRow'>,
    { row, seat }: SeatDto,
  ): boolean {
    return row <= hall.rows && seat <= hall.seatsPerRow;
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    for (const isUsed of this.usageCheckers) {
      if (await isUsed(id)) {
        throw new ConflictException(
          `Зал з id ${id} не можна видалити: на нього посилаються сеанси`,
        );
      }
    }
    await this.halls.deleteOne({ _id: id }).exec();
  }
}
